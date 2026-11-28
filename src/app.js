// ============================================================================
// Sulyap backend
//
// Fastify + MySQL API for the Sulyap campus dating app. The browser talks to
// it through JSON endpoints under /api, with a cookie-based session.
//
// Sections:
//    1. Imports and setup           (Fastify instance, port)
//    2. Plugins                     (CORS, cookies, sessions)
//    3. Constants                   (allowed interest values)
//    4. Helpers                     (date formatting, boolean parsing, role checks)
//    5. Health check
//    6. Auth                        (sign up, log in, log out, current user)
//    7. Profile                     (view/edit own profile, change password)
//    8. Interests                   (view/edit own interests)
//    9. Matches                     (weighted compatibility search)
//   10. Tickets                     (own tickets, report a user)
//   11. Premium                     (simulated purchase)
//   12. Finances                    (view own finances)
//   13. Admin                       (profiles, interests, finances, tickets)
//   14. Server start
//
// Conventions:
//   - Errors reply with { message: '...' } and a fitting status code
//     (400 bad input, 401 not logged in, 403 not allowed, 404 missing,
//     409 duplicate, 500 server error).
//   - profiles.access is a boolean: false = User, true = Admin.
//   - Multi-table writes run inside a transaction (beginTransaction / commit,
//     rollback on error, release in `finally`).
// ============================================================================


// ============================================================================
// 1. IMPORTS AND SETUP
// ============================================================================

import Fastify from 'fastify';
import dotenv from 'dotenv';
import cors from '@fastify/cors';
import bcrypt from 'bcrypt';
import cookie from '@fastify/cookie';
import session from '@fastify/session';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { fileURLToPath } from 'url';
import { connection } from './db.js'; // import mysql connection

dotenv.config();

const fastify = Fastify({ logger: true });
const appPort = process.env.PORT || 6767;


// ============================================================================
// 2. PLUGINS
// ============================================================================

// Only the local front end may call the API, and it must send cookies
await fastify.register(cors, {
  origin: ['http://localhost:5500', 'http://127.0.0.1:5500'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
});

await fastify.register(cookie);

// Session cookie lasts 24 hours. `secure: false` allows plain http during development.
await fastify.register(session, {
  secret: process.env.SESSION_SECRET,
  cookie: {
    secure: false,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  },
  saveUninitialized: false,
});


// ============================================================================
// 3. CONSTANTS
// ============================================================================

// Allowed values for each interest field. Used to validate sign up and every
// interests update (user and admin).
const INTEREST_OPTIONS = {
  orientation: ['Straight', 'Homosexual', 'Bisexual', 'Pansexual', 'Queer', 'Asexual'],
  prefSchool: [
    'DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA',
    'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS',
  ],
  sport: [
    'Pickleball', 'Basketball', 'Volleyball', 'Badminton', 'Table Tennis', 'Swimming',
    'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others',
  ],
  hobby: [
    'Gaming', 'Cooking', 'Reading', 'Drawing', 'Watching', 'Music',
    'Partying', 'Photography', 'Eating', 'Travelling', 'Shopping', 'Others',
  ],
  family: ['No Children', 'Want Children', 'Undecided', 'Fur Parent'],
  goal: ['Long-term', 'Casual', 'Any'],
};


// ============================================================================
// 4. HELPERS
// ============================================================================

// FORMAT DATE AS YYYY-MM-DD
function formatDateOnly(value) {
  if (!value) return null;

  // MySQL DATE values may be returned as Date objects.
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  // Handle MySQL date strings without timezone conversion.
  return String(value).slice(0, 10);
}

// Helper: safely convert frontend boolean values.
// Returns true, false, or null when the value is not a recognised boolean.
function parseBoolean(value) {
  if (value === true || value === 1 || value === '1' || value === 'true') {
    return true;
  }

  if (value === false || value === 0 || value === '0' || value === 'false') {
    return false;
  }

  return null;
}

// Returns the row for an active, non-admin user, or null otherwise.
// Used to guard routes that only regular users may call.
async function getRegularUser(userId) {
  const [rows] = await connection.query(`
    SELECT user_id, access, account_status
    FROM profiles
    WHERE user_id = ?
  `, [userId]);

  if (rows.length === 0) return null;

  const user = rows[0];

  if (user.account_status !== 'Active' || user.access) {
    return null;
  }

  return user;
}

// Returns the row for an active admin, or null otherwise.
// Used to guard every /api/admin route.
async function getAdminUser(userId) {
  const [rows] = await connection.execute(`
    SELECT user_id, access, account_status
    FROM profiles
    WHERE user_id = ?
  `, [userId]);

  if (rows.length === 0 || !rows[0].access || rows[0].account_status !== 'Active') {
    return null;
  }

  return rows[0];
}


// ============================================================================
// 5. HEALTH CHECK
// ============================================================================

fastify.get('/api/health', async () => {
  return { success: true, message: 'Sulyap backend is running!' };
});

fastify.get('/', async (request, reply) => {
    return reply.sendFile('index.html');
});

// ============================================================================
// 6. AUTH
// ============================================================================

// SIGN UP
// Validates the form, then creates the profile and its interests in one transaction.
fastify.post('/api/signup', async (request, reply) => {
  let db;

  try {
    const { name, email, password, birthYear, gender, school, interests } = request.body || {};

    // Validate required profile fields
    if (!name || !email || !password || !birthYear || !gender || !school) {
      return reply.code(400).send({ message: 'Please complete all required fields.' });
    }

    if (typeof name !== 'string' || name.trim().length > 30) {
      return reply.code(400).send({ message: 'Display name must be between 1 and 30 characters.' });
    }

    // Validate age using the supplied birth year
    const year = Number(birthYear);
    const currentYear = new Date().getFullYear();

    if (!Number.isInteger(year) || year >= currentYear - 18 || year < 1900) {
      return reply.code(400).send({ message: 'You must be at least 18 years old to register.' });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return reply.code(400).send({ message: 'Password must be at least 8 characters.' });
    }

    const validGenders = ['Male', 'Female', 'Non-binary'];

    if (!validGenders.includes(gender)) {
      return reply.code(400).send({ message: 'Invalid gender.' });
    }

    if (!INTEREST_OPTIONS.prefSchool.includes(school)) {
      return reply.code(400).send({ message: 'Invalid school.' });
    }

    // Validate all six interest fields
    if (!interests || typeof interests !== 'object') {
      return reply.code(400).send({ message: 'Please complete your interests.' });
    }

    for (const [field, options] of Object.entries(INTEREST_OPTIONS)) {
      if (!options.includes(interests[field])) {
        return reply.code(400).send({ message: `Please provide a valid ${field}.` });
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Start database transaction
    db = await connection.getConnection();
    await db.beginTransaction();

    const [result] = await db.execute(`
      INSERT INTO profiles
        (display_name, email, password_hash, birthyear, gender, school, account_status, premium_status, access)
      VALUES (?, ?, ?, ?, ?, ?, 'Active', FALSE, FALSE)
    `, [name.trim(), email.trim(), passwordHash, year, gender, school]);

    const userId = result.insertId;

    // Insert the user's interests
    await db.execute(`
      INSERT INTO interests
        (user_id, sexual_orientation, preferred_school, sport, hobby, family_preferences, relationship_goals, date_updated)
      VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
    `, [
      userId,
      interests.orientation,
      interests.prefSchool,
      interests.sport,
      interests.hobby,
      interests.family,
      interests.goal,
    ]);

    await db.commit();

    return reply.code(201).send({ success: true, message: 'Account created successfully.', userId });
  } catch (error) {
    if (db) {
      await db.rollback();
    }

    if (error.code === 'ER_DUP_ENTRY') {
      return reply.code(409).send({ message: 'Email or display name is already registered.' });
    }

    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to create account.' });
  } finally {
    if (db) {
      db.release();
    }
  }
});

// LOGIN
// Checks the password and account status, then stores the user id in the session.
fastify.post('/api/login', async (request, reply) => {
  try {
    const { email, password } = request.body;

    if (!email || !password) {
      return reply.code(400).send({ message: 'Email and password are required.' });
    }

    const [rows] = await connection.execute(`
      SELECT user_id, display_name, email, password_hash,
             birthyear, gender, school, account_status,
             premium_status, access
      FROM profiles
      WHERE email = ?
    `, [email]);

    if (rows.length === 0) {
      return reply.code(401).send({ message: 'Invalid email or password.' });
    }

    const user = rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);

    if (!validPassword) {
      return reply.code(401).send({ message: 'Invalid email or password.' });
    }

    if (user.account_status !== 'Active') {
      return reply.code(403).send({ message: 'This account cannot currently log in.' });
    }

    request.session.userId = user.user_id;

    return reply.send({
      message: 'Login successful.',
      user: {
        id: user.user_id,
        name: user.display_name,
        email: user.email,
        birthYear: user.birthyear,
        gender: user.gender,
        school: user.school,
        accountStatus: user.account_status,
        isPremium: user.premium_status,
        access: user.access ? 'Admin' : 'User',
      },
    });
  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to log in.' });
  }
});

// LOGOUT
fastify.post('/api/logout', async (request, reply) => {
  try {
    await request.session.destroy();

    return reply.send({ message: 'Logout successful.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to log out.' });
  }
});

// CURRENT USER
// Used by the front end on page load to restore the session. Replies with
// { user: null } (not an error) when nobody is logged in.
fastify.get('/api/me', async (request, reply) => {
  const userId = request.session.userId;

  if (!userId) {
    return reply.send({ user: null });
  }

  const [rows] = await connection.query(`
    SELECT user_id, display_name, email, birthyear,
           gender, school, account_status,
           premium_status, access
    FROM profiles
    WHERE user_id = ?
  `, [userId]);

  if (rows.length === 0) {
    await request.session.destroy();
    return reply.send({ user: null });
  }

  const user = rows[0];

  if (user.account_status !== 'Active') {
    await request.session.destroy();
    return reply.send({ user: null });
  }

  return reply.send({
    user: {
      id: user.user_id,
      name: user.display_name,
      email: user.email,
      birthYear: user.birthyear,
      gender: user.gender,
      school: user.school,
      accountStatus: user.account_status,
      isPremium: user.premium_status,
      access: user.access ? 'Admin' : 'User',
    },
  });
});


// ============================================================================
// 7. PROFILE
// ============================================================================

// GET OWN PROFILE
fastify.get('/api/profile', async (request, reply) => {
  const userId = request.session.userId;

  if (!userId) {
    return reply.code(401).send({ message: 'Please log in first.' });
  }

  try {
    const [rows] = await connection.query(`
      SELECT user_id, display_name, email, birthyear,
             gender, school, account_status,
             premium_status, access
      FROM profiles
      WHERE user_id = ?
    `, [userId]);

    if (rows.length === 0) {
      return reply.code(404).send({ message: 'Profile not found.' });
    }

    const user = rows[0];

    return reply.send({
      profile: {
        id: user.user_id,
        name: user.display_name,
        email: user.email,
        birthYear: user.birthyear,
        gender: user.gender,
        school: user.school,
        accountStatus: user.account_status,
        isPremium: user.premium_status,
        access: user.access ? 'Admin' : 'User',
      },
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to retrieve profile.' });
  }
});

// UPDATE OWN PROFILE (name, gender, school)
fastify.put('/api/profile', async (request, reply) => {
  const userId = request.session.userId;

  if (!userId) {
    return reply.code(401).send({ message: 'Please log in first.' });
  }

  const { name, gender, school } = request.body || {};

  const validGenders = ['Male', 'Female', 'Non-binary'];

  const validSchools = [
    'DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM', 'PLM', 'NU', 'ADU', 'MAPUA',
    'CSB', 'UE', 'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS',
  ];

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 30) {
    return reply.code(400).send({ message: 'Display name must be between 1 and 30 characters.' });
  }

  if (!validGenders.includes(gender)) {
    return reply.code(400).send({ message: 'Invalid gender.' });
  }

  if (!validSchools.includes(school)) {
    return reply.code(400).send({ message: 'Invalid school.' });
  }

  try {
    await connection.query(`
      UPDATE profiles
      SET display_name = ?, gender = ?, school = ?
      WHERE user_id = ?
    `, [name.trim(), gender, school, userId]);

    return reply.send({ message: 'Profile updated successfully.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return reply.code(409).send({ message: 'That display name is already taken.' });
    }

    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to update profile.' });
  }
});

// CHANGE PASSWORD
// Requires the current password and a new one that is different and 8+ characters.
fastify.put('/api/password', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const { currentPassword, newPassword } = request.body || {};

    if (!currentPassword || !newPassword) {
      return reply.code(400).send({ message: 'Current and new passwords are required.' });
    }

    if (newPassword.length < 8) {
      return reply.code(400).send({ message: 'New password must contain at least 8 characters.' });
    }

    const [rows] = await connection.execute(`
      SELECT password_hash, account_status
      FROM profiles
      WHERE user_id = ?
    `, [userId]);

    if (rows.length === 0 || rows[0].account_status !== 'Active') {
      return reply.code(403).send({ message: 'This account cannot change its password.' });
    }

    const validPassword = await bcrypt.compare(currentPassword, rows[0].password_hash);

    if (!validPassword) {
      return reply.code(401).send({ message: 'Current password is incorrect.' });
    }

    if (currentPassword === newPassword) {
      return reply.code(400).send({ message: 'New password must be different from your current password.' });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await connection.execute(`
      UPDATE profiles
      SET password_hash = ?
      WHERE user_id = ?
    `, [newPasswordHash, userId]);

    return reply.send({ message: 'Password changed successfully.' });
  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to change password.' });
  }
});


// ============================================================================
// 8. INTERESTS (regular users)
// ============================================================================

// GET OWN INTERESTS
fastify.get('/api/interests', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({ message: 'Access denied.' });
    }

    const [rows] = await connection.query(`
      SELECT *
      FROM interests
      WHERE user_id = ?
    `, [userId]);

    if (rows.length === 0) {
      return reply.send({ interests: null });
    }

    const row = rows[0];

    return reply.send({
      interests: {
        userId: row.user_id,
        orientation: row.sexual_orientation,
        prefSchool: row.preferred_school,
        sport: row.sport,
        hobby: row.hobby,
        family: row.family_preferences,
        goal: row.relationship_goals,
        updatedDate: formatDateOnly(row.date_updated),
      },
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Failed to retrieve interests.' });
  }
});

// UPDATE OWN INTERESTS
// Inserts the row if missing, otherwise updates it, and stamps date_updated.
fastify.put('/api/interests', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({ message: 'Access denied.' });
    }

    const { orientation, prefSchool, sport, hobby, family, goal } = request.body || {};

    const interests = { orientation, prefSchool, sport, hobby, family, goal };

    for (const [field, value] of Object.entries(interests)) {
      if (!INTEREST_OPTIONS[field].includes(value)) {
        return reply.code(400).send({ message: `Invalid value for ${field}.` });
      }
    }

    await connection.query(`
      INSERT INTO interests (
        user_id, sexual_orientation, preferred_school, sport,
        hobby, family_preferences, relationship_goals, date_updated
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())
      ON DUPLICATE KEY UPDATE
        sexual_orientation = VALUES(sexual_orientation),
        preferred_school = VALUES(preferred_school),
        sport = VALUES(sport),
        hobby = VALUES(hobby),
        family_preferences = VALUES(family_preferences),
        relationship_goals = VALUES(relationship_goals),
        date_updated = CURDATE()
    `, [userId, orientation, prefSchool, sport, hobby, family, goal]);

    return reply.send({
      message: 'Interests updated successfully.',
      interests: { userId, ...interests, updatedDate: formatDateOnly(new Date()) },
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Failed to update interests.' });
  }
});


// ============================================================================
// 9. MATCHES
// ============================================================================

// GET AVAILABLE MATCHES WITH WEIGHTED COMPATIBILITY
//
// Eligibility (SQL WHERE): other active, non-admin adults whose orientation
// and gender are mutually compatible with the current user's.
//
// Score (out of 9 points, returned as a percentage):
//   3  preferred schools match both ways
//   3  same relationship goal
//   1  same sport
//   1  same hobby
//   1  same family preference
//
// Optional ?year=YYYY keeps only interests last updated in that year.
fastify.get('/api/matches', async (request, reply) => {
  try {
    const userId = request.session.userId;
    const year = request.query.year ? Number(request.query.year) : null;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    if (year !== null && (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear())) {
      return reply.code(400).send({ message: 'Invalid reporting year.' });
    }

    const [currentUserRows] = await connection.execute(`
      SELECT p.user_id, p.birthyear, p.gender, p.access, p.account_status,
             i.sexual_orientation, i.preferred_school, i.relationship_goals, i.sport, i.hobby, i.family_preferences
      FROM profiles p
      INNER JOIN interests i ON p.user_id = i.user_id
      WHERE p.user_id = ?
    `, [userId]);

    if (currentUserRows.length === 0) {
      return reply.code(403).send({ message: 'Your profile or interest records could not be found.' });
    }

    const currentUser = currentUserRows[0];
    const currentYear = new Date().getFullYear();

    if (currentUser.access || currentUser.account_status !== 'Active' || Number(currentUser.birthyear) >= currentYear - 18) {
      return reply.code(403).send({ message: 'Only eligible active users can access matches.' });
    }

    const yearCondition = year !== null
      ? `AND i.date_updated >= ?
         AND i.date_updated < ?`
      : '';

    // Order must follow the ? placeholders in the query below
    const parameters = [userId, userId, currentYear - 18];

    if (year !== null) {
      parameters.push(`${year}-01-01`, `${year + 1}-01-01`);
    }

    const [rows] = await connection.execute(`
      SELECT
        p.user_id AS id,
        p.display_name AS name,
        p.birthyear AS birthYear,
        p.gender,
        p.school,
        p.premium_status AS isPremium,
        p.account_status AS accountStatus,

        i.sexual_orientation AS orientation,
        i.preferred_school AS prefSchool,
        i.sport,
        i.hobby,
        i.family_preferences AS family,
        i.relationship_goals AS goal,
        i.date_updated AS updatedDate,

        (
          CASE
            WHEN i.preferred_school = current_profile.school
             AND current_interest.preferred_school = p.school
            THEN 3 ELSE 0
          END
          +
          CASE
            WHEN i.relationship_goals = current_interest.relationship_goals
            THEN 3 ELSE 0
          END
          +
          CASE WHEN i.sport = current_interest.sport THEN 1 ELSE 0 END
          +
          CASE WHEN i.hobby = current_interest.hobby THEN 1 ELSE 0 END
          +
          CASE
            WHEN i.family_preferences = current_interest.family_preferences
            THEN 1 ELSE 0
          END
        ) AS compatibilityPoints

      FROM profiles p

      INNER JOIN interests i ON p.user_id = i.user_id
      INNER JOIN profiles current_profile ON current_profile.user_id = ?
      INNER JOIN interests current_interest ON current_interest.user_id = current_profile.user_id

      WHERE p.user_id != ?
        AND p.access = FALSE
        AND p.account_status = 'Active'
        AND p.birthyear < ?

        ${yearCondition}

        -- CURRENT USER MUST BE COMPATIBLE WITH CANDIDATE
        AND (
          current_interest.sexual_orientation IN ('Bisexual', 'Pansexual', 'Queer', 'Asexual')

          OR (
            current_interest.sexual_orientation = 'Straight'
            AND (
              (current_profile.gender = 'Male' AND p.gender = 'Female')
              OR
              (current_profile.gender = 'Female' AND p.gender = 'Male')
            )
          )

          OR (
            current_interest.sexual_orientation = 'Homosexual'
            AND current_profile.gender = p.gender
          )
        )

        -- CANDIDATE MUST ALSO BE COMPATIBLE WITH CURRENT USER
        AND (
          i.sexual_orientation IN ('Bisexual', 'Pansexual', 'Queer', 'Asexual')

          OR (
            i.sexual_orientation = 'Straight'
            AND (
              (p.gender = 'Male' AND current_profile.gender = 'Female')
              OR
              (p.gender = 'Female' AND current_profile.gender = 'Male')
            )
          )

          OR (
            i.sexual_orientation = 'Homosexual'
            AND p.gender = current_profile.gender
          )
        )

      ORDER BY compatibilityPoints DESC, p.user_id ASC
    `, parameters);

    const matches = rows.map((row) => {
        const points = Number(row.compatibilityPoints);

        // Store the characteristics that contributed to this candidate's score.
        const matchedFields = [];

        // Mutual preferred-school compatibility: 3 points
        if (
            row.prefSchool === currentUser.school &&
            currentUser.preferred_school === row.school
        ) {
            matchedFields.push('preferred_school');
        }

        // Matching relationship goals: 3 points
        if (row.goal === currentUser.relationship_goals) {
            matchedFields.push('relationship_goals');
        }

        // Matching sport: 1 point
        if (row.sport === currentUser.sport) {
            matchedFields.push('sport');
        }

        // Matching hobby: 1 point
        if (row.hobby === currentUser.hobby) {
            matchedFields.push('hobby');
        }

        // Matching family preferences: 1 point
        if (row.family === currentUser.family_preferences) {
            matchedFields.push('family_preferences');
        }

        return {
            ...row,
            id: Number(row.id),
            birthYear: Number(row.birthYear),
            isPremium: Boolean(row.isPremium),
            compatibilityPoints: points,
            compatibilityScore: Number(((points / 9) * 100).toFixed(2)),
            updatedDate: formatDateOnly(row.updatedDate),
            matched_fields: matchedFields
        };
    });

    return reply.send({ matches, reportingYear: year });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to generate compatibility matches.' });
  }
});


// ============================================================================
// 10. TICKETS (regular users)
// ============================================================================

// GET CURRENT USER'S TICKETS
// Only tickets the user filed as the reporter.
fastify.get('/api/tickets', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({ message: 'Access denied.' });
    }

    const [rows] = await connection.execute(`
      SELECT
        t.ticket_id AS id,
        t.reporter_id AS reporterId,
        t.reported_id AS reportedId,
        reported.display_name AS reportedName,
        t.category,
        t.reason,
        t.ticket_status AS status,
        t.date_issued AS date,
        t.date_resolved AS resolvedDate,
        t.action_taken AS action
      FROM tickets t
      LEFT JOIN profiles reported ON t.reported_id = reported.user_id
      WHERE t.reporter_id = ?
      ORDER BY t.ticket_id DESC
    `, [userId]);

    const userTickets = rows.map((ticket) => ({
      ...ticket,
      id: Number(ticket.id),
      reporterId: Number(ticket.reporterId),
      reportedId: Number(ticket.reportedId),
      date: formatDateOnly(ticket.date),
      resolvedDate: formatDateOnly(ticket.resolvedDate),
    }));

    return reply.send({ tickets: userTickets });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to load your tickets.' });
  }
});

// SUBMIT REPORT / CREATE TICKET
// New tickets always start as 'Open'.
fastify.post('/api/tickets', async (request, reply) => {
  try {
    const reporterId = request.session.userId;

    if (!reporterId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const { reportedId, category, reason } = request.body || {};
    const targetId = Number(reportedId);

    const validCategories = [
      'Abuse/Harrasment',
      'Sexual Harassment',
      'Inappropriate Name',
      'Racism/Sexism',
      'Other',
    ];

    if (
      !Number.isInteger(targetId)
      || targetId <= 0
      || typeof category !== 'string'
      || !validCategories.includes(category)
      || typeof reason !== 'string'
      || !reason.trim()
    ) {
      return reply.code(400).send({ message: 'Please provide a valid reported user, category, and reason.' });
    }

    if (targetId === Number(reporterId)) {
      return reply.code(400).send({ message: 'You cannot report your own account.' });
    }

    const reporter = await getRegularUser(reporterId);

    if (!reporter) {
      return reply.code(403).send({ message: 'Your account cannot submit reports.' });
    }

    const [reportedRows] = await connection.execute(`
      SELECT user_id
      FROM profiles
      WHERE user_id = ?
    `, [targetId]);

    if (reportedRows.length === 0) {
      return reply.code(404).send({ message: 'Reported account not found.' });
    }

    const [result] = await connection.execute(`
      INSERT INTO tickets (reporter_id, reported_id, category, reason, ticket_status, date_issued)
      VALUES (?, ?, ?, ?, 'Open', NOW())
    `, [reporterId, targetId, category, reason.trim()]);

    return reply.code(201).send({
      success: true,
      message: 'Report submitted successfully.',
      ticketId: result.insertId,
    });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to submit report.' });
  }
});


// ============================================================================
// 11. PREMIUM
// ============================================================================

// SIMULATED PREMIUM PURCHASE
// No real payment happens. It records a paid finance row and flips
// premium_status in a single transaction.
fastify.post('/api/premium/purchase', async (request, reply) => {
  let db;

  try {
    const userId = request.session.userId;
    const { paymentMethod } = request.body || {};

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({ message: 'Access denied.' });
    }

    const validMethods = ['Credit Card', 'Debit Card', 'E-Wallet', 'Online'];

    if (!validMethods.includes(paymentMethod)) {
      return reply.code(400).send({ message: 'Invalid payment method.' });
    }

    const [users] = await connection.execute(`
      SELECT birthyear, premium_status
      FROM profiles
      WHERE user_id = ?
    `, [userId]);

    const currentYear = new Date().getFullYear();

    if (users.length === 0 || Number(users[0].birthyear) >= currentYear - 18) {
      return reply.code(403).send({ message: 'This feature is only available to eligible adult accounts.' });
    }

    if (users[0].premium_status) {
      return reply.code(409).send({ message: 'This account already has premium.' });
    }

    db = await connection.getConnection();
    await db.beginTransaction();

    const premiumPrice = 299.00;

    const [payment] = await db.execute(`
      INSERT INTO finances (user_id, amount, payment_status, payment_method, date_paid, purpose)
      VALUES (?, ?, TRUE, ?, NOW(), TRUE)
    `, [userId, premiumPrice, paymentMethod]);

    await db.execute(`
      UPDATE profiles
      SET premium_status = TRUE
      WHERE user_id = ?
    `, [userId]);

    await db.commit();

    return reply.code(201).send({
      success: true,
      message: 'Simulated premium purchase successful.',
      payment: {
        id: payment.insertId,
        userId,
        amount: premiumPrice,
        status: 'Paid',
        method: paymentMethod,
        purpose: true,
      },
    });
  } catch (error) {
    if (db) {
      await db.rollback();
    }

    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to complete simulated premium purchase.' });
  } finally {
    if (db) {
      db.release();
    }
  }
});

// ============================================================================
// 12. FINANCES
// ============================================================================

// GET CURRENT USER'S FINANCIAL RECORDS
fastify.get('/api/finances', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({ message: 'Access denied.' });
    }

    // Check adult eligibility.
    const [users] = await connection.execute(`
      SELECT birthyear
      FROM profiles
      WHERE user_id = ?
    `, [userId]);

    const currentYear = new Date().getFullYear();

    if (
      users.length === 0 ||
      Number(users[0].birthyear) >= currentYear - 18
    ) {
      return reply.code(403).send({
        message: 'This feature is only available to eligible adult accounts.'
      });
    }

    const [rows] = await connection.execute(`
      SELECT
        payment_id AS id,
        user_id AS userId,
        amount,
        payment_status AS status,
        payment_method AS method,
        date_paid AS date,
        purpose
      FROM finances
      WHERE user_id = ?
      ORDER BY date_paid DESC, payment_id DESC
    `, [userId]);

    const finances = rows.map((payment) => ({
      ...payment,
      id: Number(payment.id),
      userId: Number(payment.userId),
      amount: Number(payment.amount),
      status: payment.status,
      purpose: Boolean(payment.purpose),
    }));

    return reply.send({ finances });

  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      message: 'Unable to load your financial records.'
    });
  }
});


// ============================================================================
// 13. ADMIN
// Every route here requires an active admin (getAdminUser).
// ============================================================================

// ---------- Admin: profiles ----------

// ADMIN: GET ALL PROFILES
fastify.get('/api/admin/profiles', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const [rows] = await connection.execute(`
      SELECT
        user_id AS id,
        display_name AS name,
        email,
        birthyear AS birthYear,
        gender,
        school,
        account_status AS accountStatus,
        premium_status AS isPremium,
        access
      FROM profiles
      ORDER BY user_id
    `);

    return reply.send({ profiles: rows });
  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to load profiles.' });
  }
});

// ADMIN: UPDATE PROFILE
fastify.put('/api/admin/profiles/:id', async (request, reply) => {
  try {
    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const id = Number(request.params.id);
    const { name, accountStatus, access, isPremium } = request.body || {};

    const validStatuses = ['Active', 'Inactive', 'On-hold', 'Banned'];
    const adminAccess =
      access === 1 || access === '1' || access === 'Admin' || access === true
        ? 1
        : access === 0 || access === '0' || access === 'User' || access === false
          ? 0
          : null;

    const premiumStatus =
      isPremium === true || isPremium === 1 || isPremium === '1' ||
      isPremium === 'true' || isPremium === 'Premium'
        ? 1
        : isPremium === false || isPremium === 0 || isPremium === '0' ||
          isPremium === 'false' || isPremium === 'Basic'
          ? 0
          : null;

    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ message: 'Invalid profile ID.' });
    }

    if (typeof name !== 'string' || !name.trim() || name.trim().length > 30) {
      return reply.code(400).send({ message: 'Display name must be between 1 and 30 characters.' });
    }

    if (!validStatuses.includes(accountStatus)) {
      return reply.code(400).send({ message: 'Invalid account status.' });
    }

    if (adminAccess === null || premiumStatus === null) {
      return reply.code(400).send({ message: 'Invalid access or premium status.' });
    }

    const [result] = await connection.execute(`
      UPDATE profiles
      SET display_name = ?,
          account_status = ?,
          access = ?,
          premium_status = ?
      WHERE user_id = ?
    `, [name.trim(), accountStatus, adminAccess, premiumStatus, id]);

    // affectedRows is 0 both when the row is missing and when nothing changed
    if (result.affectedRows === 0) {
      const [existing] = await connection.execute('SELECT user_id FROM profiles WHERE user_id = ?', [id]);

      if (existing.length === 0) {
        return reply.code(404).send({ message: 'Profile not found.' });
      }
    }

    return reply.send({ message: 'Profile updated successfully.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return reply.code(409).send({ message: 'That display name is already taken.' });
    }

    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to update profile.' });
  }
});

// ADMIN: DELETE PROFILE
// Permanently removes the profile and everything tied to it, in one transaction.
// An admin cannot delete their own account.
fastify.delete('/api/admin/profiles/:id', async (request, reply) => {
  const admin = await getAdminUser(request.session.userId);

  if (!admin) {
    return reply.code(403).send({ success: false, message: 'Admin access required.' });
  }

  const userId = Number.parseInt(request.params.id, 10);

  if (!Number.isInteger(userId) || userId <= 0) {
    return reply.code(400).send({ success: false, message: 'Invalid profile ID.' });
  }

  if (Number(userId) === Number(request.session.userId)) {
    return reply.code(400).send({ success: false, message: 'You cannot delete your own admin account.' });
  }

  let db;

  try {
    db = await connection.getConnection();
    await db.beginTransaction();

    // Check whether the profile exists.
    const [profiles] = await db.execute('SELECT user_id FROM profiles WHERE user_id = ?', [userId]);

    if (profiles.length === 0) {
      await db.rollback();

      return reply.code(404).send({ success: false, message: 'Profile not found.' });
    }

    // Delete tickets involving this user.
    await db.execute('DELETE FROM tickets WHERE reporter_id = ? OR reported_id = ?', [userId, userId]);

    // Delete financial records.
    await db.execute('DELETE FROM finances WHERE user_id = ?', [userId]);

    // Delete interests.
    await db.execute('DELETE FROM interests WHERE user_id = ?', [userId]);

    // Permanently delete the profile.
    await db.execute('DELETE FROM profiles WHERE user_id = ?', [userId]);

    await db.commit();

    return { success: true, message: 'Profile and related records permanently deleted.' };
  } catch (error) {
    if (db) {
      await db.rollback();
    }

    fastify.log.error(error);

    return reply.code(500).send({ success: false, message: 'Unable to permanently delete profile.' });
  } finally {
    if (db) {
      db.release();
    }
  }
});

// ---------- Admin: interests ----------

// ADMIN: GET ALL INTERESTS
fastify.get('/api/admin/interests', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const [rows] = await connection.execute(`
      SELECT
        user_id AS id,
        sexual_orientation AS orientation,
        preferred_school AS prefSchool,
        sport,
        hobby,
        family_preferences AS family,
        relationship_goals AS goal,
        date_updated AS updatedDate
      FROM interests
      ORDER BY user_id
    `);

    return reply.send({ interests: rows });
  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to load interests.' });
  }
});

// ADMIN: UPDATE INTERESTS
fastify.put('/api/admin/interests/:id', async (request, reply) => {
  try {
    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const id = Number(request.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ message: 'Invalid user ID.' });
    }

    const { orientation, prefSchool, sport, hobby, family, goal } = request.body || {};

    const values = { orientation, prefSchool, sport, hobby, family, goal };

    for (const [field, value] of Object.entries(values)) {
      if (typeof value !== 'string' || !INTEREST_OPTIONS[field].includes(value)) {
        return reply.code(400).send({ message: `Invalid value for ${field}.` });
      }
    }

    const [result] = await connection.execute(`
      UPDATE interests
      SET sexual_orientation = ?,
          preferred_school = ?,
          sport = ?,
          hobby = ?,
          family_preferences = ?,
          relationship_goals = ?,
          date_updated = CURDATE()
      WHERE user_id = ?
    `, [orientation, prefSchool, sport, hobby, family, goal, id]);

    if (result.affectedRows === 0) {
      const [existing] = await connection.execute('SELECT user_id FROM interests WHERE user_id = ?', [id]);

      if (existing.length === 0) {
        return reply.code(404).send({ message: 'Interest record not found.' });
      }
    }

    return reply.send({ message: 'Interest record updated successfully.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to update interest record.' });
  }
});

// ADMIN: DELETE INTERESTS
fastify.delete('/api/admin/interests/:id', async (request, reply) => {
  try {
    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const id = Number(request.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ message: 'Invalid user ID.' });
    }

    const [result] = await connection.execute('DELETE FROM interests WHERE user_id = ?', [id]);

    if (result.affectedRows === 0) {
      return reply.code(404).send({ message: 'Interest record not found.' });
    }

    return reply.send({ message: 'Interest record deleted successfully.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to delete interest record.' });
  }
});

// ---------- Admin: finances ----------

// ADMIN: GET ALL FINANCES
fastify.get('/api/admin/finances', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const [rows] = await connection.execute(`
      SELECT
        f.payment_id AS id,
        f.user_id AS userId,
        p.display_name AS username,
        p.email,
        f.amount,
        f.payment_status AS status,
        f.payment_method AS method,
        f.date_paid AS date,
        f.purpose
      FROM finances f
      LEFT JOIN profiles p ON f.user_id = p.user_id
      ORDER BY f.payment_id
    `);

    return reply.send({ finances: rows });
  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to load financial records.' });
  }
});

// ADMIN: UPDATE FINANCE
fastify.put('/api/admin/finances/:id', async (request, reply) => {
  try {
    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const id = Number(request.params.id);
    const { amount, status, method } = request.body || {};

    const validStatuses = ['Paid', 'Pending', 'Failed', 'Refunded'];
    const paymentStatus = validStatuses.includes(status) ? status : null;
    const validMethods = ['Credit Card', 'Debit Card', 'E-Wallet', 'Online'];
    const paymentMethod = validMethods.includes(method) ? method : null;

    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ message: 'Invalid payment ID.' });
    }

    if (amount === undefined || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      return reply.code(400).send({ message: 'Amount must be greater than zero.' });
    }

    if (paymentStatus === null || paymentMethod === null) {
      return reply.code(400).send({ message: 'Invalid payment status or method.' });
    }

    const [result] = await connection.execute(`
      UPDATE finances
      SET amount = ?,
          payment_status = ?,
          payment_method = ?
      WHERE payment_id = ?
    `, [Number(amount), paymentStatus, method, id]);

    if (result.affectedRows === 0) {
      const [existing] = await connection.execute('SELECT payment_id FROM finances WHERE payment_id = ?', [id]);

      if (existing.length === 0) {
        return reply.code(404).send({ message: 'Payment record not found.' });
      }
    }

    return reply.send({ message: 'Payment record updated successfully.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to update payment record.' });
  }
});

// ADMIN: DELETE FINANCE
fastify.delete('/api/admin/finances/:id', async (request, reply) => {
  try {
    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const id = Number(request.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return reply.code(400).send({ message: 'Invalid payment ID.' });
    }

    const [result] = await connection.execute('DELETE FROM finances WHERE payment_id = ?', [id]);

    if (result.affectedRows === 0) {
      return reply.code(404).send({ message: 'Payment record not found.' });
    }

    return reply.send({ message: 'Payment record deleted successfully.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to delete payment record.' });
  }
});

// ---------- Admin: tickets ----------

// ADMIN: GET ALL TICKETS
fastify.get('/api/admin/tickets', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const admin = await getAdminUser(userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const [rows] = await connection.execute(`
      SELECT
        t.ticket_id AS id,
        t.reporter_id AS reporterId,
        reporter.display_name AS reporterName,
        t.reported_id AS reportedId,
        reported.display_name AS reportedName,
        t.category,
        t.reason,
        t.ticket_status AS status,
        t.date_issued AS date,
        t.date_resolved AS resolvedDate,
        t.action_taken AS action
      FROM tickets t
      LEFT JOIN profiles reporter ON t.reporter_id = reporter.user_id
      LEFT JOIN profiles reported ON t.reported_id = reported.user_id
      ORDER BY t.ticket_id DESC
    `);

    const tickets = rows.map((ticket) => ({
      ...ticket,
      id: Number(ticket.id),
      reporterId: Number(ticket.reporterId),
      reportedId: Number(ticket.reportedId),
      date: formatDateOnly(ticket.date),
      resolvedDate: formatDateOnly(ticket.resolvedDate),
    }));

    return reply.send({ tickets });
  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({ message: 'Unable to load ticket records.' });
  }
});

// ADMIN: UPDATE TICKET
// Setting the status to 'Resolved' stamps date_resolved once; any other status clears it.
fastify.put('/api/admin/tickets/:id', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const admin = await getAdminUser(userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const ticketId = Number(request.params.id);
    const { status, action, reason } = request.body || {};

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return reply.code(400).send({ message: 'Invalid ticket ID.' });
    }

    const validStatuses = ['Open', 'Pending', 'Resolved'];

    if (!validStatuses.includes(status)) {
      return reply.code(400).send({ message: 'Invalid ticket status.' });
    }

    if (typeof reason !== 'string' || !reason.trim()) {
      return reply.code(400).send({ message: 'Ticket reason cannot be empty.' });
    }

    const [existing] = await connection.execute(`
      SELECT ticket_id
      FROM tickets
      WHERE ticket_id = ?
    `, [ticketId]);

    if (existing.length === 0) {
      return reply.code(404).send({ message: 'Ticket not found.' });
    }

    await connection.execute(`
      UPDATE tickets
      SET ticket_status = ?,
          action_taken = ?,
          reason = ?,
          date_resolved = CASE
            WHEN ? = 'Resolved' THEN COALESCE(date_resolved, CURDATE())
            ELSE NULL
          END
      WHERE ticket_id = ?
    `, [status, action || null, reason.trim(), status, ticketId]);

    return reply.send({ message: 'Ticket updated successfully.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to update ticket.' });
  }
});

// ADMIN: DELETE TICKET
fastify.delete('/api/admin/tickets/:id', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({ message: 'Please log in first.' });
    }

    const admin = await getAdminUser(userId);

    if (!admin) {
      return reply.code(403).send({ message: 'Admin access required.' });
    }

    const ticketId = Number(request.params.id);

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return reply.code(400).send({ message: 'Invalid ticket ID.' });
    }

    const [result] = await connection.execute(`
      DELETE FROM tickets
      WHERE ticket_id = ?
    `, [ticketId]);

    if (result.affectedRows === 0) {
      return reply.code(404).send({ message: 'Ticket not found.' });
    }

    return reply.send({ message: 'Ticket deleted successfully.' });
  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({ message: 'Unable to delete ticket.' });
  }
});


// ============================================================================
// 14. SERVER START
// ============================================================================

// Checks the database connection first, then starts listening
const start = async () => {
  try {
    await connection.query('SELECT 1');

    console.log('MySQL database connected successfully.');

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    await fastify.register(fastifyStatic, {
        root: path.join(__dirname, '../public'),
        prefix: '/'
    });

    await fastify.listen({
        port: 6767,
        host: '0.0.0.0'
    });

    console.log(`Sulyap backend running on port ${appPort}.`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
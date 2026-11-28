import Fastify from 'fastify';
import dotenv from 'dotenv';
import cors from '@fastify/cors';
import bcrypt from 'bcrypt';
import cookie from '@fastify/cookie';
import session from '@fastify/session';
import { connection } from './db.js'; // import mysql connection
import { selectQuery } from './queries.js';

dotenv.config();

const fastify = Fastify({ logger: true });
const appPort = process.env.PORT || 6767;

await fastify.register(cors, {
  origin: [
    'http://localhost:5500',
    'http://127.0.0.1:5500'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
});

await fastify.register(cookie);

await fastify.register(session, {
  secret: process.env.SESSION_SECRET,
  cookie: {
    secure: false,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000
  },
  saveUninitialized: false
});

fastify.get('/api/health', async () => {
  return {
    success: true,
    message: 'Sulyap backend is running!'
  };
});

fastify.get('/', async (request, reply) => {
  return { message: 'Sulyap backend is running!' };
});

const start = async () => {
  try {
    await connection.query('SELECT 1');

    console.log('MySQL database connected successfully.');

    await fastify.listen({
      port: Number(appPort),
      host: '0.0.0.0'
    });

    console.log(`Sulyap backend running on port ${appPort}.`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

const INTEREST_OPTIONS = {
  orientation: [
    'Straight', 'Homosexual', 'Bisexual',
    'Pansexual', 'Queer', 'Asexual'
  ],
  prefSchool: [
    'DLSU', 'ADMU', 'UPD', 'UST', 'FEU', 'UPM',
    'PLM', 'NU', 'ADU', 'MAPUA', 'CSB', 'UE',
    'CEU', 'LPU', 'JRU', 'SBU', 'AU', 'LETRAN',
    'EAC', 'OTHERS'
  ],
  sport: [
    'Pickleball', 'Basketball', 'Volleyball',
    'Badminton', 'Table Tennis', 'Swimming',
    'Tennis', 'Golf', 'Martial Arts', 'Dance', 'Others'
  ],
  hobby: [
    'Gaming', 'Cooking', 'Reading', 'Drawing',
    'Watching', 'Music', 'Partying', 'Photography',
    'Eating', 'Travelling', 'Shopping', 'Others'
  ],
  family: [
    'No Children', 'Want Children', 'Undecided', 'Fur Parent'
  ],
  goal: ['Long-term', 'Casual', 'Any']
};

// SIGN UP
fastify.post('/api/signup', async (request, reply) => {
  let db;

  try {
    const {
      name,
      email,
      password,
      birthYear,
      gender,
      school,
      interests
    } = request.body || {};

    // Validate required profile fields
    if (!name || !email || !password || !birthYear || !gender || !school) {
      return reply.code(400).send({
        message: 'Please complete all required fields.'
      });
    }

    if (typeof name !== 'string' || name.trim().length > 30) {
      return reply.code(400).send({
        message: 'Display name must be between 1 and 30 characters.'
      });
    }

    // Validate age using the supplied birth year
    const year = Number(birthYear);
    const currentYear = new Date().getFullYear();

    if (
      !Number.isInteger(year) ||
      year > currentYear - 18 ||
      year < 1900
    ) {
      return reply.code(400).send({
        message: 'You must be at least 18 years old to register.'
      });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return reply.code(400).send({
        message: 'Password must be at least 8 characters.'
      });
    }

    const validGenders = ['Male', 'Female', 'Non-binary'];

    if (!validGenders.includes(gender)) {
      return reply.code(400).send({
        message: 'Invalid gender.'
      });
    }

    if (!INTEREST_OPTIONS.prefSchool.includes(school)) {
      return reply.code(400).send({
        message: 'Invalid school.'
      });
    }

    // Validate all six interest fields
    if (!interests || typeof interests !== 'object') {
      return reply.code(400).send({
        message: 'Please complete your interests.'
      });
    }

    for (const [field, options] of Object.entries(INTEREST_OPTIONS)) {
      if (!options.includes(interests[field])) {
        return reply.code(400).send({
          message: `Please provide a valid ${field}.`
        });
      }
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Start database transaction
    db = await connection.getConnection();
    await db.beginTransaction();

    const [result] = await db.execute(
      `INSERT INTO profiles
      (
        display_name,
        email,
        password_hash,
        birthyear,
        gender,
        school,
        account_status,
        premium_status,
        access
      )
      VALUES (?, ?, ?, ?, ?, ?, 'Active', FALSE, FALSE)`,
      [
        name.trim(),
        email.trim(),
        passwordHash,
        year,
        gender,
        school
      ]
    );

    const userId = result.insertId;

    // Insert the user's interests
    await db.execute(
      `INSERT INTO interests
      (
        user_id,
        sexual_orientation,
        preferred_school,
        sport,
        hobby,
        family_preferences,
        relationship_goals,
        date_updated
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())`,
      [
        userId,
        interests.orientation,
        interests.prefSchool,
        interests.sport,
        interests.hobby,
        interests.family,
        interests.goal
      ]
    );

    await db.commit();

    return reply.code(201).send({
      success: true,
      message: 'Account created successfully.',
      userId
    });

  } catch (error) {
    if (db) {
      await db.rollback();
    }

    if (error.code === 'ER_DUP_ENTRY') {
      return reply.code(409).send({
        message: 'Email or display name is already registered.'
      });
    }

    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to create account.'
    });

  } finally {
    if (db) {
      db.release();
    }
  }
});

// LOGIN
fastify.post('/api/login', async (request, reply) => {
  try {
    const { email, password } = request.body;

    if (!email || !password) {
      return reply.code(400).send({
        message: 'Email and password are required.'
      });
    }

    const [rows] = await connection.execute(
      `SELECT user_id, display_name, email, password_hash,
              birthyear, gender, school, account_status,
              premium_status, access
       FROM profiles
       WHERE email = ?`,
      [email]
    );

    if (rows.length === 0) {
      return reply.code(401).send({
        message: 'Invalid email or password.'
      });
    }

    const user = rows[0];
    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      return reply.code(401).send({
        message: 'Invalid email or password.'
      });
    }

    if (user.account_status !== 'Active') {
      return reply.code(403).send({
        message: 'This account cannot currently log in.'
      });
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
        access: user.access ? 'Admin' : 'User'
      }
    });

  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to log in.'
    });
  }
});


// LOGOUT
fastify.post('/api/logout', async (request, reply) => {
  try {
    await request.session.destroy();

    return reply.send({
      message: 'Logout successful.'
    });

  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      message: 'Unable to log out.'
    });
  }
});

// CURRENT USER
fastify.get('/api/me', async (request, reply) => {
  const userId = request.session.userId;

  if (!userId) {
    return reply.send({ user: null });
  }

  const [rows] = await connection.query(
    `SELECT user_id, display_name, email, birthyear,
            gender, school, account_status,
            premium_status, access
     FROM profiles
     WHERE user_id = ?`,
    [userId]
  );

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
      access: user.access ? 'Admin' : 'User'
    }
  });
});

fastify.get('/api/profile', async (request, reply) => {
  const userId = request.session.userId;

  if (!userId) {
    return reply.code(401).send({
      message: 'Please log in first.'
    });
  }

  try {
    const [rows] = await connection.query(
      `SELECT user_id, display_name, email, birthyear,
              gender, school, account_status,
              premium_status, access
       FROM profiles
       WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return reply.code(404).send({
        message: 'Profile not found.'
      });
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
        access: user.access ? 'Admin' : 'User'
      }
    });

  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      message: 'Unable to retrieve profile.'
    });
  }
});

fastify.put('/api/profile', async (request, reply) => {
  const userId = request.session.userId;

  if (!userId) {
    return reply.code(401).send({
      message: 'Please log in first.'
    });
  }

  const { name, gender, school } = request.body || {};

  const validGenders = [
    'Male',
    'Female',
    'Non-binary'
  ];

  const validSchools = [
    'DLSU', 'ADMU', 'UPD', 'UST', 'FEU',
    'UPM', 'PLM', 'NU', 'ADU', 'MAPUA',
    'CSB', 'UE', 'CEU', 'LPU', 'JRU',
    'SBU', 'AU', 'LETRAN', 'EAC', 'OTHERS'
  ];

  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.trim().length > 30
  ) {
    return reply.code(400).send({
      message: 'Display name must be between 1 and 30 characters.'
    });
  }

  if (!validGenders.includes(gender)) {
    return reply.code(400).send({
      message: 'Invalid gender.'
    });
  }

  if (!validSchools.includes(school)) {
    return reply.code(400).send({
      message: 'Invalid school.'
    });
  }

  try {
    await connection.query(
      `UPDATE profiles
       SET display_name = ?, gender = ?, school = ?
       WHERE user_id = ?`,
      [name.trim(), gender, school, userId]
    );

    return reply.send({
      message: 'Profile updated successfully.'
    });

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return reply.code(409).send({
        message: 'That display name is already taken.'
      });
    }

    request.log.error(error);

    return reply.code(500).send({
      message: 'Unable to update profile.'
    });
  }
});

// ADMIN: GET ALL PROFILES
fastify.get('/api/admin/profiles', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({
        message: 'Admin access required.'
      });
    }

    const [rows] = await connection.execute(
      `SELECT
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
       ORDER BY user_id`
    );

    return reply.send({ profiles: rows });

  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to load profiles.'
    });
  }
});

// ADMIN: GET ALL INTERESTS
fastify.get('/api/admin/interests', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({
        message: 'Admin access required.'
      });
    }

    const [rows] = await connection.execute(
      `SELECT
        user_id AS id,
        sexual_orientation AS orientation,
        preferred_school AS prefSchool,
        sport,
        hobby,
        family_preferences AS family,
        relationship_goals AS goal,
        date_updated AS updatedDate
       FROM interests
       ORDER BY user_id`
    );

    return reply.send({ interests: rows });

  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to load interests.'
    });
  }
});

async function getRegularUser(userId) {
  const [rows] = await connection.query(
    `SELECT user_id, access, account_status
     FROM profiles
     WHERE user_id = ?`,
    [userId]
  );

  if (rows.length === 0) return null;

  const user = rows[0];

  if (user.account_status !== 'Active' || user.access) {
    return null;
  }

  return user;
}

async function getAdminUser(userId) {
  const [rows] = await connection.execute(
    `SELECT user_id, access, account_status
     FROM profiles
     WHERE user_id = ?`,
    [userId]
  );

  if (
    rows.length === 0 ||
    !rows[0].access ||
    rows[0].account_status !== 'Active'
  ) {
    return null;
  }

  return rows[0];
}

fastify.get('/api/interests', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({
        message: 'Access denied.'
      });
    }

    const [rows] = await connection.query(
      `SELECT *
       FROM interests
       WHERE user_id = ?`,
      [userId]
    );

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
        updatedDate: row.date_updated
          ? new Date(row.date_updated).toISOString().slice(0, 10)
          : null
      }
    });

  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      message: 'Failed to retrieve interests.'
    });
  }
});

// ADMIN: GET ALL FINANCES
fastify.get('/api/admin/finances', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({
        message: 'Admin access required.'
      });
    }

    const [rows] = await connection.execute(
      `SELECT
        f.payment_id AS id,
        f.user_id AS userId,
        p.display_name AS username,
        p.email,
        f.amount,
        f.payment_status AS paymentStatus,
        f.payment_method AS paymentMethod,
        f.date_paid AS datePaid,
        f.purpose
       FROM finances f
       LEFT JOIN profiles p ON f.user_id = p.user_id
       ORDER BY f.payment_id`
    );

    return reply.send({ finances: rows });

  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to load financial records.'
    });
  }
});

// ADMIN: GET ALL TICKETS
fastify.get('/api/admin/tickets', async (request, reply) => {
  try {
    if (!request.session.userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const admin = await getAdminUser(request.session.userId);

    if (!admin) {
      return reply.code(403).send({
        message: 'Admin access required.'
      });
    }

    const [rows] = await connection.execute(
      `SELECT
        t.ticket_id AS id,
        t.reporter_id AS reporterId,
        reporter.display_name AS reporterName,
        t.reported_id AS reportedId,
        reported.display_name AS reportedName,
        t.category,
        t.reason,
        t.ticket_status AS ticketStatus,
        t.date_issued AS dateIssued,
        t.date_resolved AS dateResolved,
        t.action_taken AS actionTaken
       FROM tickets t
       LEFT JOIN profiles reporter
         ON t.reporter_id = reporter.user_id
       LEFT JOIN profiles reported
         ON t.reported_id = reported.user_id
       ORDER BY t.ticket_id`

    );

    return reply.send({ tickets: rows });

  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to load ticket records.'
    });
  }
});

fastify.put('/api/interests', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const user = await getRegularUser(userId);

    if (!user) {
      return reply.code(403).send({
        message: 'Access denied.'
      });
    }

    const {
      orientation,
      prefSchool,
      sport,
      hobby,
      family,
      goal
    } = request.body || {};

    const interests = {
      orientation,
      prefSchool,
      sport,
      hobby,
      family,
      goal
    };

    for (const [field, value] of Object.entries(interests)) {
      if (!INTEREST_OPTIONS[field].includes(value)) {
        return reply.code(400).send({
          message: `Invalid value for ${field}.`
        });
      }
    }

    await connection.query(
      `INSERT INTO interests (
        user_id,
        sexual_orientation,
        preferred_school,
        sport,
        hobby,
        family_preferences,
        relationship_goals,
        date_updated
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, CURDATE())
      ON DUPLICATE KEY UPDATE
        sexual_orientation = VALUES(sexual_orientation),
        preferred_school = VALUES(preferred_school),
        sport = VALUES(sport),
        hobby = VALUES(hobby),
        family_preferences = VALUES(family_preferences),
        relationship_goals = VALUES(relationship_goals),
        date_updated = CURDATE()`,
      [
        userId,
        orientation,
        prefSchool,
        sport,
        hobby,
        family,
        goal
      ]
    );

    return reply.send({
      message: 'Interests updated successfully.',
      interests: {
        userId,
        ...interests,
        updatedDate: new Date().toISOString().slice(0, 10)
      }
    });

  } catch (error) {
    request.log.error(error);

    return reply.code(500).send({
      message: 'Failed to update interests.'
    });
  }
});

// CHANGE PASSWORD
fastify.put('/api/password', async (request, reply) => {
  try {
    const userId = request.session.userId;

    if (!userId) {
      return reply.code(401).send({
        message: 'Please log in first.'
      });
    }

    const { currentPassword, newPassword } = request.body || {};

    if (!currentPassword || !newPassword) {
      return reply.code(400).send({
        message: 'Current and new passwords are required.'
      });
    }

    if (newPassword.length < 8) {
      return reply.code(400).send({
        message: 'New password must contain at least 8 characters.'
      });
    }

    const [rows] = await connection.execute(
      `SELECT password_hash, account_status
       FROM profiles
       WHERE user_id = ?`,
      [userId]
    );

    if (rows.length === 0 || rows[0].account_status !== 'Active') {
      return reply.code(403).send({
        message: 'This account cannot change its password.'
      });
    }

    const validPassword = await bcrypt.compare(
      currentPassword,
      rows[0].password_hash
    );

    if (!validPassword) {
      return reply.code(401).send({
        message: 'Current password is incorrect.'
      });
    }

    if (currentPassword === newPassword) {
      return reply.code(400).send({
        message: 'New password must be different from your current password.'
      });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 12);

    await connection.execute(
      `UPDATE profiles
       SET password_hash = ?
       WHERE user_id = ?`,
      [newPasswordHash, userId]
    );

    return reply.send({
      message: 'Password changed successfully.'
    });

  } catch (error) {
    fastify.log.error(error);

    return reply.code(500).send({
      message: 'Unable to change password.'
    });
  }
});

start();
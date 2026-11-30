import bcrypt from 'bcrypt';
import { connection } from '../db.js';
import { INTEREST_OPTIONS } from '../interestOptions.js';

export default async function registerAuthRoutes(fastify) {
    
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

        if (!Number.isInteger(year) || year >= currentYear - 17 || year < 1900) {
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

        if (user.account_status === 'Inactive') {
        return reply.code(403).send({ message: 'This account is currently inactive.' });
        }

        if (user.account_status === 'On-hold') {
        return reply.code(403).send({ message: 'This account was put on-hold.' });
        }

        if (user.account_status === 'Banned') {
        return reply.code(403).send({ message: 'This account has been banned.' });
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
}
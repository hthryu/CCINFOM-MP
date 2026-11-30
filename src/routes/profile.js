import { connection } from '../db.js';

export default async function registerProfileRoutes(fastify) {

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
}
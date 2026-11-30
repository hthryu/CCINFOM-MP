import { connection } from '../db.js';
import { INTEREST_OPTIONS } from '../interestOptions.js';
import { formatDateOnly, getRegularUser } from '../helpers.js';

export default async function registerInterestsRoutes(fastify) {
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
}
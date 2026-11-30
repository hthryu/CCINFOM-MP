import { connection } from '../db.js';
import { formatDateOnly } from '../helpers.js';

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
export default async function registerMatchesRoutes(fastify) {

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
            SELECT p.user_id, p.school, p.birthyear, p.gender, p.access, p.account_status,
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

        if (currentUser.access || currentUser.account_status !== 'Active' || Number(currentUser.birthyear) >= currentYear - 17) {
            return reply.code(403).send({ message: 'Only eligible active users can access matches.' });
        }

        const yearCondition = year !== null
            ? `AND i.date_updated >= ?
                AND i.date_updated < ?`
            : '';

        // Order must follow the ? placeholders in the query below
        const parameters = [userId, userId, currentYear - 17];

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

            // Sexual orientation
            // Candidates have already passed the mutual orientation
            // compatibility conditions in the SQL query.
            matchedFields.push('sexual_orientation');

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
        })
        // Remove candidates with 0% compatibility
        .filter((match) => match.compatibilityPoints > 0);

        return reply.send({ matches, reportingYear: year });
        } catch (error) {
        request.log.error(error);

        return reply.code(500).send({ message: 'Unable to generate compatibility matches.' });
        }
    });
}
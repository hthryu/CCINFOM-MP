import { connection } from '../db.js';
import { INTEREST_OPTIONS } from '../interestOptions.js';
import { getMatchesForUser, MatchError } from '../matchEngine.js';
import {
  formatDateOnly,
  getAdminUser
} from '../helpers.js';

export default async function registerAdminRoutes(fastify) {
    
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

            return reply.send({
                finances: rows.map((row) => ({ ...row, date: formatDateOnly(row.date) }))
            });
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

    // ---------- Admin: match compatibility report ----------

    // ADMIN: MATCHES FOR ANY USER
    // ?year=YYYY keeps interests last updated in that year; add &month=1-12 to narrow further.
    fastify.get('/api/admin/matches/:userId', async (request, reply) => {
        try {
            if (!request.session.userId) {
            return reply.code(401).send({ message: 'Please log in first.' });
            }

            const admin = await getAdminUser(request.session.userId);

            if (!admin) {
            return reply.code(403).send({ message: 'Admin access required.' });
            }

            const targetId = Number(request.params.userId);
            const year = request.query.year ? Number(request.query.year) : null;
            const month = request.query.month ? Number(request.query.month) : null;
            const currentYear = new Date().getFullYear();

            if (!Number.isInteger(targetId) || targetId <= 0) {
            return reply.code(400).send({ message: 'Invalid user ID.' });
            }

            if (year !== null && (!Number.isInteger(year) || year < 1900 || year > currentYear)) {
            return reply.code(400).send({ message: 'Invalid reporting year.' });
            }

            if (month !== null && (year === null || !Number.isInteger(month) || month < 1 || month > 12)) {
            return reply.code(400).send({ message: 'Choose a year together with a valid month.' });
            }

            let range = {};

            if (year !== null && month !== null) {
            const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };
            range = {
                from: `${year}-${String(month).padStart(2, '0')}-01`,
                to: `${next.y}-${String(next.m).padStart(2, '0')}-01`
            };
            } else if (year !== null) {
            range = { from: `${year}-01-01`, to: `${year + 1}-01-01` };
            }

            const { matches } = await getMatchesForUser(targetId, range);

            return reply.send({ matches, userId: targetId, reportingYear: year, reportingMonth: month });
        } catch (error) {
            if (error instanceof MatchError) {
            return reply.code(error.statusCode).send({ message: error.message });
            }

            request.log.error(error);
            return reply.code(500).send({ message: 'Unable to generate match report.' });
        }
    });
}
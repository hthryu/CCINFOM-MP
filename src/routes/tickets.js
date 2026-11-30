import { connection } from '../db.js';
import { formatDateOnly, getRegularUser } from '../helpers.js';

export default async function registerTicketRoutes(fastify) {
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

    // USER: TICKETS FILED AGAINST ME (reporter identity and reason are hidden)
    fastify.get('/api/tickets/against-me', async (request, reply) => {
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
            ticket_id AS id,
            category,
            ticket_status AS status,
            date_issued AS date,
            date_resolved AS resolvedDate,
            action_taken AS action
          FROM tickets
          WHERE reported_id = ?
          ORDER BY ticket_id DESC
        `, [userId]);

        return reply.send({
          tickets: rows.map((t) => ({
            ...t,
            id: Number(t.id),
            date: formatDateOnly(t.date),
            resolvedDate: formatDateOnly(t.resolvedDate),
          }))
        });
      } catch (error) {
        request.log.error(error);
        return reply.code(500).send({ message: 'Unable to load tickets against you.' });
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
}
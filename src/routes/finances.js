import { connection } from '../db.js';
import { getRegularUser } from '../helpers.js';

// GET CURRENT USER'S FINANCIAL RECORDS
export default async function registerFinanceRoutes(fastify) {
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
          Number(users[0].birthyear) >= currentYear - 17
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
}
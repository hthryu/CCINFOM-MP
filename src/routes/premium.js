import { connection } from '../db.js';
import { getRegularUser } from '../helpers.js';

// SIMULATED PREMIUM PURCHASE
// No real payment happens. It records a paid finance row and flips
// premium_status in a single transaction.
export default async function registerPremiumRoutes(fastify) {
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
    
        if (users.length === 0 || Number(users[0].birthyear) >= currentYear - 17) {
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
}
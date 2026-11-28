import Fastify from 'fastify';
import dotenv from 'dotenv';
import { connection } from './db.js'; // import mysql connection
import { selectQuery } from './queries.js';

dotenv.config();

const fastify = Fastify({ logger: true });
const appPort = process.env.PORT || 3000;

fastify.get('/api/profiles', async () => {
  return await selectQuery(
    'profiles',
    'user_id, display_name, birthyear, gender, school'
  );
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

start();
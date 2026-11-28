import Fastify from 'fastify';
import dotenv from 'dotenv';
import { connection } from './db.js'; // import mysql connection
import { sampleQuery } from './queries.js';

dotenv.config();

const fastify = Fastify({ logger: true });
const appPort = process.env.PORT || 3000;

fastify.get('/api/profiles', async () => {
  return await sampleQuery('profiles', 'birthyear');
});

fastify.get('/', async (request, reply) => {
  return { message: 'Sulyap backend is running!' };
});

const start = async () => {
  try {
    await connection.connect();
    await fastify.listen({ port: appPort });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
// ============================================================================
// Sulyap backend
//
// Fastify + MySQL API for the Sulyap campus dating app. The browser talks to
// it through JSON endpoints under /api, with a cookie-based session.
// ============================================================================

import Fastify from 'fastify';
import dotenv from 'dotenv';
import fastifyStatic from '@fastify/static';
import path from 'path';
import { fileURLToPath } from 'url';

import { connection } from './db.js';
import { registerPlugins } from './plugins.js';

// Import route registration functions
import registerHealthRoutes from './routes/health.js';
import registerAuthRoutes from './routes/auth.js';
import registerProfileRoutes from './routes/profile.js';
import registerInterestsRoutes from './routes/interests.js';
import registerMatchesRoutes from './routes/matches.js';
import registerTicketRoutes from './routes/tickets.js';
import registerPremiumRoutes from './routes/premium.js';
import registerFinanceRoutes from './routes/finances.js';
import registerAdminRoutes from './routes/admin.js';

dotenv.config();

const fastify = Fastify({ logger: true });
const appPort = process.env.PORT || 6767;

// Register plugins and routes
await registerPlugins(fastify);
await registerHealthRoutes(fastify);
await registerAuthRoutes(fastify);
await registerProfileRoutes(fastify);
await registerInterestsRoutes(fastify);
await registerMatchesRoutes(fastify);
await registerTicketRoutes(fastify);
await registerPremiumRoutes(fastify);
await registerFinanceRoutes(fastify);
await registerAdminRoutes(fastify);

// SERVER START
const start = async () => {
  try {
    await connection.query('SELECT 1');

    console.log('MySQL database connected successfully.');

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);

    await fastify.register(fastifyStatic, {
      root: path.join(__dirname, '../public'),
      prefix: '/'
    });

    await fastify.listen({
      port: appPort,
      host: '0.0.0.0'
    });

    console.log(`Sulyap backend running on port ${appPort}.`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();
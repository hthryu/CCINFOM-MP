import cors from '@fastify/cors';
import cookie from '@fastify/cookie';
import session from '@fastify/session';

export async function registerPlugins(fastify) {
  await fastify.register(cors, {
    origin: ['http://localhost:5500', 'http://127.0.0.1:5500'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  });

  await fastify.register(cookie);

  await fastify.register(session, {
    secret: process.env.SESSION_SECRET,
    cookie: {
      secure: false,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60 * 1000,
    },
    saveUninitialized: false,
  });
}

export default async function registerHealthRoutes(fastify) {

    // GET /api/health
    fastify.get('/api/health', async () => {
    return {
        success: true,
        message: 'Sulyap backend is running!'
    };
    });

    // GET /
    fastify.get('/', async (request, reply) => {
    return reply.sendFile('index.html');
    });
}

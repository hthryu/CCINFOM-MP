import { getMatchesForUser, MatchError } from '../matchEngine.js';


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

            const range = year !== null
            ? { from: `${year}-01-01`, to: `${year + 1}-01-01` }
            : {};

            const { matches } = await getMatchesForUser(userId, range);

            return reply.send({ matches, reportingYear: year });
        } catch (error) {
            if (error instanceof MatchError) {
            return reply.code(error.statusCode).send({ message: error.message });
            }

            request.log.error(error);
            return reply.code(500).send({ message: 'Unable to generate compatibility matches.' });
        }
    });
}
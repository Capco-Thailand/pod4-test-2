import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import catalog from './catalog.json' with { type: 'json' };
import { rentMovie, returnMovie } from './rental-rules.js';
import { openStore, SaveError } from './store.js';

const defaultStateFile = fileURLToPath(new URL('./data/rentals.json', import.meta.url));

/** @param {{ stateFile?: string, catalog?: import('./store.js').Movie[], logger?: boolean }} [options] */
export async function createServer({ stateFile = defaultStateFile, catalog: movies = catalog, logger = false } = {}) {
  const app = Fastify({ logger, ajv: { customOptions: { coerceTypes: false, removeAdditional: false } } });
  const store = await openStore(stateFile);
  try {
    app.addHook('onClose', () => store.close());
    configureRoutes(app, store, movies);
    await app.ready();
    return app;
  } catch (error) {
    await store.close().catch((cleanupError) => {
      throw new AggregateError([error, cleanupError], 'Failed to initialize and close the rental API.');
    });
    throw error;
  }
}

/**
 * @param {import('fastify').FastifyInstance} app
 * @param {Awaited<ReturnType<typeof openStore>>} store
 * @param {import('./store.js').Movie[]} movies
 */
function configureRoutes(app, store, movies) {
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
  });
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof SaveError) {
      request.log.warn({ err: error }, 'Could not persist rentals');
      return reply.code(503).send({ message: 'Could not save the change.' });
    }
    return reply.send(error);
  });

  app.get('/api/state', async () => ({ movies, rentals: store.read() }));

  /** @type {import('fastify').RouteOptions<import('node:http').Server, import('node:http').IncomingMessage, import('node:http').ServerResponse, {Body: {movieId: string}}>} */
  const rentRoute = {
    method: 'POST',
    url: '/api/rentals',
    schema: {
      body: {
        type: 'object',
        required: ['movieId'],
        additionalProperties: false,
        properties: { movieId: { type: 'string', pattern: '^[a-z0-9-]{1,100}$' } },
      },
    },
    async handler(request, reply) {
      const { movieId } = request.body;
      if (!movies.some((movie) => movie.id === movieId)) {
        return reply.code(404).send({ message: 'Movie not found.' });
      }
      const result = await store.update((current) => rentMovie(current, movieId));
      if ('message' in result) return reply.code(result.status).send({ message: result.message });
      return reply.code(result.status).send({ movies, rentals: result.rentals });
    },
  };
  app.route(rentRoute);

  const uuidRentalId = { type: 'string', format: 'uuid' };

  /** @type {import('fastify').RouteOptions<import('node:http').Server, import('node:http').IncomingMessage, import('node:http').ServerResponse, {Params: {rentalId: string}}>} */
  const returnRoute = {
    method: 'DELETE',
    url: '/api/rentals/:rentalId',
    schema: {
      params: {
        type: 'object',
        required: ['rentalId'],
        properties: {
          rentalId: {
            type: 'string',
            anyOf: [uuidRentalId, { pattern: '^[A-Za-z0-9-]{1,100}$' }],
          },
        },
      },
    },
    async handler(request, reply) {
      const { rentalId } = request.params;
      const isUuid = request.compileValidationSchema(uuidRentalId, 'params')(rentalId);
      const result = await store.update((current) => {
        const returned = returnMovie(current, rentalId);
        if (!isUuid && current.length - returned.rentals.length !== 1) {
          return { status: 400, message: 'Invalid rental ID.' };
        }
        return returned;
      });
      if ('message' in result) return reply.code(result.status).send({ message: result.message });
      return reply.send({ movies, rentals: result.rentals });
    },
  };
  app.route(returnRoute);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const startup = (async () => {
    const app = await createServer({ logger: true });
    try {
      await app.listen({ host: '127.0.0.1', port: Number(process.env.API_PORT ?? 3001) });
      return app;
    } catch (error) {
      await app.close().catch((cleanupError) => {
        throw new AggregateError([error, cleanupError], 'Failed to listen and close the rental API.');
      });
      throw error;
    }
  })();

  let stopping = false;
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    try {
      const app = await startup;
      await app.close();
    } catch (error) {
      console.error(error);
      process.exitCode = 1;
    } finally {
      process.off('SIGINT', shutdown);
      process.off('SIGTERM', shutdown);
    }
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  await startup;
}

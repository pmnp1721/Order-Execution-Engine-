import 'dotenv/config';
import fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import { orderRoutes } from './routes/orders';
import { PostgresDB } from './database/postgres';
import { RedisClient } from './database/redis';
import { OrderQueue } from './queue/order-queue';
import { OrderExecutor } from './services/order-executor';

const server = fastify({
  logger: true,
});

async function main() {
  // Initialize DB and clients
  const db = new PostgresDB();
  await db.initialize();

  const redis = new RedisClient();

  // Initialize services
  const executor = new OrderExecutor(db, redis);
  const queue = new OrderQueue(executor, redis.getClient());

  // Register plugins and routes
  await server.register(fastifyWebsocket);
  await server.register(orderRoutes, { prefix: '/api/orders', executor, queue, db });

  // Health check route
  server.get('/health', async (_request, reply) => {
    return reply.status(200).send({ status: 'ok', uptime: process.uptime() });
  });

  // Queue statistics route
  server.get('/api/queue/stats', async (_request, reply) => {
    try {
      const stats = await queue.getStats();
      return reply.send(stats);
    } catch (error) {
      // Fix: handle unknown type in catch
      const message =
        error instanceof Error ? error.message : JSON.stringify(error);

      server.log.error({ error: message }, 'Error fetching queue stats');
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  // Start server
  const port = Number(process.env.PORT || 3000);

  server.listen({ port, host: '0.0.0.0' }, (err, address) => {
    if (err) {
      server.log.error(err, 'Failed to start Fastify server');
      process.exit(1);
    }
    server.log.info(`Server listening at ${address}`);
  });
}

// Top-level error handling
main().catch((err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('Failed to start server:', message);
  process.exit(1);
});

import Fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import { orderRoutes } from '../../routes/orders';
import { OrderExecutor } from '../../services/order-executor';
import { OrderQueue } from '../../queue/order-queue';
import { PostgresDB } from '../../database/postgres';
import { RedisClient } from '../../database/redis';
import { OrderStatus } from '../../types/order';

describe('Order Flow Integration', () => {
  let app: any;
  let executor: OrderExecutor;
  let queue: OrderQueue;
  let db: PostgresDB;
  let redis: RedisClient;

  beforeAll(async () => {
    // Skip integration tests if databases are not available
    try {
      db = new PostgresDB();
      redis = new RedisClient();
      await db.initialize();
      await redis.getClient().ping();
    } catch (error) {
      console.warn('Skipping integration tests - databases not available');
      return;
    }
  });

  beforeEach(async () => {
    // Skip if databases not available
    if (!db || !redis) {
      return;
    }

    executor = new OrderExecutor(db, redis);
    queue = new OrderQueue(executor, redis.getClient());

    app = Fastify();
    await app.register(fastifyWebsocket);
    await app.register(orderRoutes, { executor, queue, db });
    await app.ready();
  });

  afterEach(async () => {
    if (queue) await queue.close();
    if (app) await app.close();
  });

  afterAll(async () => {
    if (redis) await redis.close();
    if (db) await db.close();
  });

  it('should handle complete order lifecycle', async () => {
    if (!db || !redis) {
      console.log('Skipping test - databases not available');
      return;
    }
    // Submit order
    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      },
    });

    expect(createResponse.statusCode).toBe(200);
    const { orderId } = JSON.parse(createResponse.body);
    expect(orderId).toBeDefined();

    // Wait a bit for order processing
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Check order status
    const statusResponse = await app.inject({
      method: 'GET',
      url: `/api/orders/${orderId}`,
    });

    expect(statusResponse.statusCode).toBe(200);
    const order = JSON.parse(statusResponse.body);
    expect(order.id).toBe(orderId);
    expect([OrderStatus.PENDING, OrderStatus.ROUTING, OrderStatus.BUILDING, OrderStatus.SUBMITTED, OrderStatus.CONFIRMED]).toContain(order.status);
  });

  it('should process multiple orders concurrently', async () => {
    if (!db || !redis) {
      console.log('Skipping test - databases not available');
      return;
    }
    const orders = await Promise.all(
      Array.from({ length: 3 }, (_, i) =>
        app.inject({
          method: 'POST',
          url: '/api/orders/execute',
          payload: {
            userId: `user${i}`,
            tokenIn: 'SOL',
            tokenOut: 'USDC',
            amountIn: 100 + i * 10,
          },
        })
      )
    );

    expect(orders.every((r) => r.statusCode === 200)).toBe(true);

    const orderIds = orders.map((r) => JSON.parse(r.body).orderId);
    expect(new Set(orderIds).size).toBe(3); // All unique
  });
});


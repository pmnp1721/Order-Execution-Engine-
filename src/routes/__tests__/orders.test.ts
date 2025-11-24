import Fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import { orderRoutes } from '../orders';
import { OrderExecutor } from '../../services/order-executor';
import { OrderQueue } from '../../queue/order-queue';
import { PostgresDB } from '../../database/postgres';
import { OrderStatus } from '../../types/order';

describe('Order Routes', () => {
  let app: any;
  let mockExecutor: jest.Mocked<OrderExecutor>;
  let mockQueue: jest.Mocked<OrderQueue>;
  let mockDb: jest.Mocked<PostgresDB>;

  beforeEach(async () => {
    app = Fastify();
    await app.register(fastifyWebsocket);

    mockExecutor = {
      createOrder: jest.fn(),
      registerStatusCallback: jest.fn(),
      removeStatusCallback: jest.fn(),
    } as any;

    mockQueue = {
      addOrder: jest.fn().mockResolvedValue(undefined),
      getStats: jest.fn().mockResolvedValue({
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
      }),
    } as any;

    mockDb = {
      getOrder: jest.fn(),
      getOrdersByUserId: jest.fn().mockResolvedValue([]),
    } as any;

    await app.register(orderRoutes, {
      executor: mockExecutor,
      queue: mockQueue,
      db: mockDb,
    });

    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/orders/execute', () => {
    it('should create order and return orderId', async () => {
      const orderId = 'order-123';
      mockExecutor.createOrder.mockResolvedValue({
        id: orderId,
        userId: 'user1',
        type: 'market',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
        status: OrderStatus.PENDING,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const response = await app.inject({
        method: 'POST',
        url: '/api/orders/execute',
        payload: {
          userId: 'user1',
          tokenIn: 'SOL',
          tokenOut: 'USDC',
          amountIn: 100,
        },
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.orderId).toBe(orderId);
      expect(mockExecutor.createOrder).toHaveBeenCalled();
      expect(mockQueue.addOrder).toHaveBeenCalledWith(orderId, expect.any(Object));
    });

    it('should validate request body', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/orders/execute',
        payload: {
          userId: '',
          tokenIn: 'SOL',
          tokenOut: 'USDC',
          amountIn: -100,
        },
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.body);
      expect(body.error).toBe('Invalid request');
    });

    it('should handle missing fields', async () => {
      const response = await app.inject({
        method: 'POST',
        url: '/api/orders/execute',
        payload: {
          userId: 'user1',
        },
      });

      expect(response.statusCode).toBe(400);
    });
  });

  describe('GET /api/orders/:orderId', () => {
    it('should return order if found', async () => {
      const orderId = 'order-123';
      const order = {
        id: orderId,
        userId: 'user1',
        type: 'market',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
        status: OrderStatus.PENDING,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDb.getOrder.mockResolvedValue(order);

      const response = await app.inject({
        method: 'GET',
        url: `/api/orders/${orderId}`,
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.id).toBe(orderId);
    });

    it('should return 404 if order not found', async () => {
      mockDb.getOrder.mockResolvedValue(null);

      const response = await app.inject({
        method: 'GET',
        url: '/api/orders/non-existent',
      });

      expect(response.statusCode).toBe(404);
    });
  });

  describe('GET /api/orders/user/:userId', () => {
    it('should return user orders', async () => {
      const userId = 'user1';
      const orders = [
        {
          id: 'order-1',
          userId,
          type: 'market',
          tokenIn: 'SOL',
          tokenOut: 'USDC',
          amountIn: 100,
          status: OrderStatus.CONFIRMED,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockDb.getOrdersByUserId.mockResolvedValue(orders);

      const response = await app.inject({
        method: 'GET',
        url: `/api/orders/user/${userId}`,
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body.orders).toHaveLength(1);
      expect(body.orders[0].userId).toBe(userId);
    });
  });

  describe('GET /api/queue/stats', () => {
    it('should return queue statistics', async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/queue/stats',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('waiting');
      expect(body).toHaveProperty('active');
      expect(body).toHaveProperty('completed');
      expect(body).toHaveProperty('failed');
    });
  });
});


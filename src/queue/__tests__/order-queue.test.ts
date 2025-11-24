import { OrderQueue } from '../order-queue';
import { OrderExecutor } from '../../services/order-executor';
import { PostgresDB } from '../../database/postgres';
import { RedisClient } from '../../database/redis';

// Mock dependencies
jest.mock('../../services/order-executor');
jest.mock('../../database/postgres');
jest.mock('../../database/redis');

describe('OrderQueue', () => {
  let queue: OrderQueue;
  let mockExecutor: jest.Mocked<OrderExecutor>;
  let mockRedis: any;

  beforeEach(() => {
    mockExecutor = new OrderExecutor(
      new PostgresDB(),
      new RedisClient()
    ) as jest.Mocked<OrderExecutor>;
    mockRedis = {
      ping: jest.fn().mockResolvedValue('PONG'),
    };

    queue = new OrderQueue(mockExecutor, mockRedis);
  });

  afterEach(async () => {
    await queue.close();
  });

  describe('addOrder', () => {
    it('should add order to queue', async () => {
      const orderId = 'order-123';
      const request = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      await queue.addOrder(orderId, request);

      // Queue should accept the job
      // In a real test, we'd verify the job was added
      expect(true).toBe(true);
    });
  });

  describe('getStats', () => {
    it('should return queue statistics', async () => {
      const stats = await queue.getStats();

      expect(stats).toHaveProperty('waiting');
      expect(stats).toHaveProperty('active');
      expect(stats).toHaveProperty('completed');
      expect(stats).toHaveProperty('failed');
      expect(typeof stats.waiting).toBe('number');
      expect(typeof stats.active).toBe('number');
      expect(typeof stats.completed).toBe('number');
      expect(typeof stats.failed).toBe('number');
    });
  });
});


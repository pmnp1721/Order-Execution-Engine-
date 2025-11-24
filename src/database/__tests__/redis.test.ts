import { RedisClient } from '../redis';
import { OrderStatusUpdate, OrderStatus } from '../../types/order';

// Mock ioredis
jest.mock('ioredis', () => {
  const mockRedis = {
    setex: jest.fn().mockResolvedValue('OK'),
    get: jest.fn().mockResolvedValue(null),
    del: jest.fn().mockResolvedValue(1),
    keys: jest.fn().mockResolvedValue([]),
    quit: jest.fn().mockResolvedValue('OK'),
    ping: jest.fn().mockResolvedValue('PONG'),
    on: jest.fn(),
  };

  return jest.fn(() => mockRedis);
});

describe('RedisClient', () => {
  let redis: RedisClient;
  let mockRedis: any;

  beforeEach(() => {
    const Redis = require('ioredis');
    redis = new RedisClient();
    mockRedis = Redis.mock.results[0].value;
  });

  describe('setActiveOrder', () => {
    it('should store order status with TTL', async () => {
      const orderId = 'order-123';
      const status: OrderStatusUpdate = {
        orderId,
        status: OrderStatus.PENDING,
        timestamp: new Date(),
      };

      await redis.setActiveOrder(orderId, status);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        `active_orders:${orderId}`,
        3600,
        JSON.stringify(status)
      );
    });
  });

  describe('getActiveOrder', () => {
    it('should retrieve order status', async () => {
      const orderId = 'order-123';
      const status: OrderStatusUpdate = {
        orderId,
        status: OrderStatus.ROUTING,
        timestamp: new Date(),
      };

      mockRedis.get.mockResolvedValue(JSON.stringify(status));

      const result = await redis.getActiveOrder(orderId);

      expect(result).toEqual(status);
      expect(mockRedis.get).toHaveBeenCalledWith(`active_orders:${orderId}`);
    });

    it('should return null if order not found', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await redis.getActiveOrder('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('removeActiveOrder', () => {
    it('should delete order from Redis', async () => {
      const orderId = 'order-123';

      await redis.removeActiveOrder(orderId);

      expect(mockRedis.del).toHaveBeenCalledWith(`active_orders:${orderId}`);
    });
  });

  describe('getAllActiveOrderIds', () => {
    it('should return all active order IDs', async () => {
      mockRedis.keys.mockResolvedValue([
        'active_orders:order-1',
        'active_orders:order-2',
      ]);

      const ids = await redis.getAllActiveOrderIds();

      expect(ids).toEqual(['order-1', 'order-2']);
    });
  });
});


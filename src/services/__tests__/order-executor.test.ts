import { OrderExecutor } from '../order-executor';
import { PostgresDB } from '../../database/postgres';
import { RedisClient } from '../../database/redis';
import { OrderRequest, OrderStatus } from '../../types/order';
import { v4 as uuidv4 } from 'uuid';

// Mock dependencies
jest.mock('../../database/postgres');
jest.mock('../../database/redis');

describe('OrderExecutor', () => {
  let executor: OrderExecutor;
  let mockDb: jest.Mocked<PostgresDB>;
  let mockRedis: jest.Mocked<RedisClient>;

  beforeEach(() => {
    mockDb = new PostgresDB() as jest.Mocked<PostgresDB>;
    mockRedis = new RedisClient() as jest.Mocked<RedisClient>;

    // Setup mocks
    mockDb.createOrder = jest.fn().mockResolvedValue(undefined);
    mockDb.updateOrder = jest.fn().mockResolvedValue(undefined);
    mockDb.getOrder = jest.fn().mockResolvedValue(null);
    mockRedis.setActiveOrder = jest.fn().mockResolvedValue(undefined);
    mockRedis.removeActiveOrder = jest.fn().mockResolvedValue(undefined);

    executor = new OrderExecutor(mockDb, mockRedis);
  });

  describe('createOrder', () => {
    it('should create a new order with PENDING status', async () => {
      const request: OrderRequest = {
        userId: 'user1',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      };

      const order = await executor.createOrder(request);

      expect(order.id).toBeDefined();
      expect(order.userId).toBe(request.userId);
      expect(order.type).toBe('market');
      expect(order.status).toBe(OrderStatus.PENDING);
      expect(order.tokenIn).toBe(request.tokenIn);
      expect(order.tokenOut).toBe(request.tokenOut);
      expect(order.amountIn).toBe(request.amountIn);
      expect(mockDb.createOrder).toHaveBeenCalledWith(order);
    });
  });

  describe('status callbacks', () => {
    it('should register and call status callback', async () => {
      const orderId = uuidv4();
      const callback = jest.fn();

      executor.registerStatusCallback(orderId, callback);
      await (executor as any).emitStatusUpdate(orderId, OrderStatus.ROUTING);

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          orderId,
          status: OrderStatus.ROUTING,
        })
      );
    });

    it('should remove status callback', () => {
      const orderId = uuidv4();
      const callback = jest.fn();

      executor.registerStatusCallback(orderId, callback);
      executor.removeStatusCallback(orderId);
      
      // Callback should not be called after removal
      expect(callback).not.toHaveBeenCalled();
    });
  });
});


import { PostgresDB } from '../postgres';
import { Order, OrderStatus, OrderType } from '../../types/order';

// Mock pg module
jest.mock('pg', () => {
  const mockPool = {
    connect: jest.fn(),
    query: jest.fn(),
    end: jest.fn(),
    on: jest.fn(),
  };

  return {
    Pool: jest.fn(() => mockPool),
  };
});

describe('PostgresDB', () => {
  let db: PostgresDB;
  let mockClient: any;

  beforeEach(() => {
    const { Pool } = require('pg');
    db = new PostgresDB();
    mockClient = {
      query: jest.fn().mockResolvedValue({ rows: [] }),
      release: jest.fn(),
    };
    Pool.mock.results[0].value.connect.mockResolvedValue(mockClient);
  });

  describe('initialize', () => {
    it('should create tables and indexes', async () => {
      await db.initialize();

      expect(mockClient.query).toHaveBeenCalled();
      const queryCalls = mockClient.query.mock.calls;
      expect(queryCalls.length).toBeGreaterThan(0);
      expect(mockClient.release).toHaveBeenCalled();
    });
  });

  describe('createOrder', () => {
    it('should insert order into database', async () => {
      const order: Order = {
        id: 'order-123',
        userId: 'user1',
        type: OrderType.MARKET,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
        status: OrderStatus.PENDING,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await db.createOrder(order);

      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO orders'),
        expect.arrayContaining([order.id, order.userId])
      );
    });
  });

  describe('updateOrder', () => {
    it('should update order fields', async () => {
      const orderId = 'order-123';
      const updates = {
        status: OrderStatus.CONFIRMED,
        txHash: '0x123',
      };

      await db.updateOrder(orderId, updates);

      expect(mockClient.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE orders'),
        expect.arrayContaining([OrderStatus.CONFIRMED, '0x123'])
      );
    });
  });

  describe('getOrder', () => {
    it('should return order if found', async () => {
      const orderId = 'order-123';
      const mockOrder = {
        id: orderId,
        user_id: 'user1',
        type: 'market',
        token_in: 'SOL',
        token_out: 'USDC',
        amount_in: '100',
        status: 'pending',
        created_at: new Date(),
        updated_at: new Date(),
      };

      mockClient.query.mockResolvedValue({ rows: [mockOrder] });

      const order = await db.getOrder(orderId);

      expect(order).toBeDefined();
      expect(order?.id).toBe(orderId);
    });

    it('should return null if order not found', async () => {
      mockClient.query.mockResolvedValue({ rows: [] });

      const order = await db.getOrder('non-existent');

      expect(order).toBeNull();
    });
  });
});


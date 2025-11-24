import Redis from 'ioredis';
import { OrderStatusUpdate } from '../types/order';

export class RedisClient {
  private client: Redis;
  private activeOrdersKey = 'active_orders';

  constructor() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || undefined,
      maxRetriesPerRequest: null, // Required by BullMQ for blocking operations
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.client.on('error', (err) => {
      console.error('Redis Client Error', err);
    });
  }

  /**
   * Store active order status
   */
  async setActiveOrder(orderId: string, status: OrderStatusUpdate): Promise<void> {
    await this.client.setex(
      `${this.activeOrdersKey}:${orderId}`,
      3600, // 1 hour TTL
      JSON.stringify(status)
    );
  }

  /**
   * Get active order status
   */
  async getActiveOrder(orderId: string): Promise<OrderStatusUpdate | null> {
    const data = await this.client.get(`${this.activeOrdersKey}:${orderId}`);
    if (!data) {
      return null;
    }
    return JSON.parse(data);
  }

  /**
   * Remove active order
   */
  async removeActiveOrder(orderId: string): Promise<void> {
    await this.client.del(`${this.activeOrdersKey}:${orderId}`);
  }

  /**
   * Get all active order IDs
   */
  async getAllActiveOrderIds(): Promise<string[]> {
    const keys = await this.client.keys(`${this.activeOrdersKey}:*`);
    return keys.map((key) => key.replace(`${this.activeOrdersKey}:`, ''));
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    await this.client.quit();
  }

  /**
   * Get Redis client for BullMQ
   */
  getClient(): Redis {
    return this.client;
  }
}


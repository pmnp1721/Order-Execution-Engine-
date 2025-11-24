import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';
import { Order, OrderStatus, OrderRequest, OrderType, DexProvider, OrderStatusUpdate } from '../types/order';
import { PostgresDB } from '../database/postgres';
import { RedisClient } from '../database/redis';

export interface OrderStatusEvent {
  orderId: string;
  status: OrderStatus;
  dexProvider?: DexProvider | string;
  txHash?: string;
  executedPrice?: number;
  raydiumQuote?: any;
  meteoraQuote?: any;
  error?: string;
  timestamp: Date;
}

export class OrderExecutor extends EventEmitter {
  private db: PostgresDB;
  private redis: RedisClient;
  private statusCallbacks: Map<string, (status: OrderStatusEvent) => void> = new Map();

  constructor(db: PostgresDB, redis: RedisClient) {
    super();
    this.db = db;
    this.redis = redis;
    
    // Set max listeners to prevent memory warnings
    this.setMaxListeners(100);
  }

  /**
   * Register callback for status updates
   */
  registerStatusCallback(orderId: string, callback: (status: OrderStatusEvent) => void): void {
    this.statusCallbacks.set(orderId, callback);
    
    // Also listen to EventEmitter events for this order
    const listener = (event: OrderStatusEvent) => {
      if (event.orderId === orderId) {
        callback(event);
      }
    };
    
    this.on('order-status', listener);
    
    // Store listener reference for cleanup
    (this as any)[`_listener_${orderId}`] = listener;
  }

  /**
   * Remove status callback
   */
  removeStatusCallback(orderId: string): void {
    this.statusCallbacks.delete(orderId);
    
    // Remove EventEmitter listener
    const listener = (this as any)[`_listener_${orderId}`];
    if (listener) {
      this.removeListener('order-status', listener);
      delete (this as any)[`_listener_${orderId}`];
    }
  }

  /**
   * Emit status update - called by worker at each step
   */
  emitStatus(orderId: string, statusData: Partial<OrderStatusEvent>): void {
    const event: OrderStatusEvent = {
      orderId,
      status: statusData.status!,
      timestamp: new Date(),
      ...statusData,
    };

    // Emit via EventEmitter
    this.emit('order-status', event);

    // Also call registered callbacks directly
    const callback = this.statusCallbacks.get(orderId);
    if (callback) {
      try {
        callback(event);
      } catch (error) {
        console.error(`[OrderExecutor] Error in status callback for order ${orderId}:`, error);
      }
    }

    // Store in Redis for active orders
    this.storeStatusInRedis(orderId, event).catch((err) => {
      console.error(`[OrderExecutor] Error storing status in Redis for order ${orderId}:`, err);
    });
  }

  /**
   * Store status in Redis
   */
  private async storeStatusInRedis(orderId: string, event: OrderStatusEvent): Promise<void> {
    const statusUpdate: OrderStatusUpdate = {
      orderId: event.orderId,
      status: event.status,
      dexProvider: typeof event.dexProvider === 'string' 
        ? (event.dexProvider as DexProvider)
        : event.dexProvider,
      txHash: event.txHash,
      executedPrice: event.executedPrice,
      error: event.error,
      timestamp: event.timestamp,
    };

    if (event.status === OrderStatus.CONFIRMED || event.status === OrderStatus.FAILED) {
      await this.redis.removeActiveOrder(orderId);
    } else {
      await this.redis.setActiveOrder(orderId, statusUpdate);
    }
  }

  /**
   * Create new order
   */
  async createOrder(request: OrderRequest): Promise<Order> {
    const order: Order = {
      id: uuidv4(),
      userId: request.userId,
      type: OrderType.MARKET,
      tokenIn: request.tokenIn,
      tokenOut: request.tokenOut,
      amountIn: request.amountIn,
      status: OrderStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await this.db.createOrder(order);
    return order;
  }

  /**
   * Update order in database
   */
  async updateOrder(orderId: string, updates: Partial<Order>): Promise<void> {
    await this.db.updateOrder(orderId, updates);
  }

  /**
   * Get order from database
   */
  async getOrder(orderId: string): Promise<Order | null> {
    return await this.db.getOrder(orderId);
  }
}

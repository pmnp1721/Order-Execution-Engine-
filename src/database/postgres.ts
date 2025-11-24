import { Pool, PoolClient } from 'pg';
import { Order, OrderStatus } from '../types/order';

export class PostgresDB {
  private pool: Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.POSTGRES_HOST || 'localhost',
      port: parseInt(process.env.POSTGRES_PORT || '5432'),
      database: process.env.POSTGRES_DB || 'eternals_orders',
      user: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD || 'postgres',
    });

    this.pool.on('error', (err) => {
      console.error('Unexpected error on idle PostgreSQL client', err);
    });
  }

  /**
   * Initialize database schema
   */
  async initialize(): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id VARCHAR(255) PRIMARY KEY,
          user_id VARCHAR(255) NOT NULL,
          type VARCHAR(50) NOT NULL,
          token_in VARCHAR(255) NOT NULL,
          token_out VARCHAR(255) NOT NULL,
          amount_in DECIMAL(20, 8) NOT NULL,
          amount_out DECIMAL(20, 8),
          status VARCHAR(50) NOT NULL,
          dex_provider VARCHAR(50),
          tx_hash VARCHAR(255),
          executed_price DECIMAL(20, 8),
          error TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
        CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
        CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
      `);
    } finally {
      client.release();
    }
  }

  /**
   * Create a new order
   */
  async createOrder(order: Order): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query(
        `INSERT INTO orders (
          id, user_id, type, token_in, token_out, amount_in, amount_out,
          status, dex_provider, tx_hash, executed_price, error, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          order.id,
          order.userId,
          order.type,
          order.tokenIn,
          order.tokenOut,
          order.amountIn,
          order.amountOut || null,
          order.status,
          order.dexProvider || null,
          order.txHash || null,
          order.executedPrice || null,
          order.error || null,
          order.createdAt,
          order.updatedAt,
        ]
      );
    } finally {
      client.release();
    }
  }

  /**
   * Update order status
   */
  async updateOrder(orderId: string, updates: Partial<Order>): Promise<void> {
    const client = await this.pool.connect();
    try {
      const fields: string[] = [];
      const values: any[] = [];
      let paramCount = 1;

      if (updates.status !== undefined) {
        fields.push(`status = $${paramCount++}`);
        values.push(updates.status);
      }
      if (updates.dexProvider !== undefined) {
        fields.push(`dex_provider = $${paramCount++}`);
        values.push(updates.dexProvider);
      }
      if (updates.txHash !== undefined) {
        fields.push(`tx_hash = $${paramCount++}`);
        values.push(updates.txHash);
      }
      if (updates.executedPrice !== undefined) {
        fields.push(`executed_price = $${paramCount++}`);
        values.push(updates.executedPrice);
      }
      if (updates.amountOut !== undefined) {
        fields.push(`amount_out = $${paramCount++}`);
        values.push(updates.amountOut);
      }
      if (updates.error !== undefined) {
        fields.push(`error = $${paramCount++}`);
        values.push(updates.error);
      }

      fields.push(`updated_at = $${paramCount++}`);
      values.push(new Date());
      values.push(orderId);

      await client.query(
        `UPDATE orders SET ${fields.join(', ')} WHERE id = $${paramCount}`,
        values
      );
    } finally {
      client.release();
    }
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId: string): Promise<Order | null> {
    const client = await this.pool.connect();
    try {
      const result = await client.query('SELECT * FROM orders WHERE id = $1', [orderId]);
      if (result.rows.length === 0) {
        return null;
      }
      return this.mapRowToOrder(result.rows[0]);
    } finally {
      client.release();
    }
  }

  /**
   * Get orders by user ID
   */
  async getOrdersByUserId(userId: string, limit: number = 100): Promise<Order[]> {
    const client = await this.pool.connect();
    try {
      const result = await client.query(
        'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
        [userId, limit]
      );
      return result.rows.map((row) => this.mapRowToOrder(row));
    } finally {
      client.release();
    }
  }

  /**
   * Get order by transaction hash
   */
  async getOrderByTxHash(txHash: string): Promise<Order | null> {
    const client = await this.pool.connect();
    try {
      const result = await client.query('SELECT * FROM orders WHERE tx_hash = $1', [txHash]);
      if (result.rows.length === 0) {
        return null;
      }
      return this.mapRowToOrder(result.rows[0]);
    } finally {
      client.release();
    }
  }

  /**
   * Map database row to Order object
   */
  private mapRowToOrder(row: any): Order {
    return {
      id: row.id,
      userId: row.user_id,
      type: row.type as any,
      tokenIn: row.token_in,
      tokenOut: row.token_out,
      amountIn: parseFloat(row.amount_in),
      amountOut: row.amount_out ? parseFloat(row.amount_out) : undefined,
      status: row.status as OrderStatus,
      dexProvider: row.dex_provider as any,
      txHash: row.tx_hash || undefined,
      executedPrice: row.executed_price ? parseFloat(row.executed_price) : undefined,
      error: row.error || undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    await this.pool.end();
  }
}


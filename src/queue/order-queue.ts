import { Queue, Worker, QueueOptions } from 'bullmq';
import { OrderExecutor } from '../services/order-executor';
import { processOrderJob, OrderJobData } from './order-worker';

export class OrderQueue {
  private queue: Queue<OrderJobData>;
  private worker: Worker<OrderJobData>;
  private executor: OrderExecutor;

  constructor(executor: OrderExecutor, redisClient: any) {
    const queueOptions: QueueOptions = {
      connection: redisClient,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000, // Start with 1 second
        },
        removeOnComplete: {
          age: 3600, // Keep completed jobs for 1 hour
          count: 1000, // Keep last 1000 jobs
        },
        removeOnFail: {
          age: 86400, // Keep failed jobs for 24 hours
        },
      },
    };

    this.queue = new Queue<OrderJobData>('order-execution', queueOptions);
    this.executor = executor;

    // Create worker with concurrency limit
    const concurrency = parseInt(process.env.QUEUE_CONCURRENCY || '10');
    const rateLimit = parseInt(process.env.QUEUE_RATE_LIMIT || '100');

    this.worker = new Worker<OrderJobData>(
      'order-execution',
      async (job) => {
        await processOrderJob(job, this.executor);
      },
      {
        connection: redisClient,
        concurrency,
        limiter: {
          max: rateLimit,
          duration: 60000, // Per minute
        },
      }
    );

    this.worker.on('completed', (job) => {
      console.log(`[Queue] Job ${job.id} completed`);
    });

    this.worker.on('failed', (job, err) => {
      console.error(`[Queue] Job ${job?.id} failed:`, err.message);
    });
  }

  /**
   * Add order to queue
   */
  async addOrder(orderId: string, request: any): Promise<void> {
    await this.queue.add('execute-order', {
      orderId,
      request,
    });
  }

  /**
   * Get queue stats
   */
  async getStats() {
    const [waiting, active, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
    };
  }

  /**
   * Close queue and worker
   */
  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
  }
}

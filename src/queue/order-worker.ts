import { Job } from 'bullmq';
import { OrderExecutor, OrderStatusEvent } from '../services/order-executor';
import { OrderRequest, OrderStatus, DexProvider } from '../types/order';
import { MockDexRouter } from '../services/dex-router';

export interface OrderJobData {
  orderId: string;
  request: OrderRequest;
}

/**
 * Process order execution job
 * This worker emits status updates at every step
 */
export async function processOrderJob(
  job: Job<OrderJobData>,
  executor: OrderExecutor
): Promise<void> {
  const { orderId, request } = job.data;
  let attempt = 0;
  const maxAttempts = 3;

  while (attempt < maxAttempts) {
    try {
      await processOrder(orderId, request, executor);
      return; // Success
    } catch (error: any) {
      attempt++;
      if (attempt >= maxAttempts) {
        // Final failure
        await executor.updateOrder(orderId, {
          status: OrderStatus.FAILED,
          error: `Order failed after ${maxAttempts} attempts: ${error.message}`,
        });
        
        executor.emitStatus(orderId, {
          status: OrderStatus.FAILED,
          error: error.message,
        });
        
        throw error;
      }

      // Exponential backoff: 1s, 2s, 4s
      const backoffDelay = Math.pow(2, attempt - 1) * 1000;
      await new Promise((resolve) => setTimeout(resolve, backoffDelay));
    }
  }
}

/**
 * Process order through all stages
 */
async function processOrder(
  orderId: string,
  request: OrderRequest,
  executor: OrderExecutor
): Promise<void> {
  const dexRouter = new MockDexRouter();

  // Stage 1: PENDING
  executor.emitStatus(orderId, {
    status: OrderStatus.PENDING,
  });
  await executor.updateOrder(orderId, {
    status: OrderStatus.PENDING,
  });

  // Stage 2: ROUTING - Compare DEX prices
  executor.emitStatus(orderId, {
    status: OrderStatus.ROUTING,
  });

  // Fetch quotes from both DEXs
  const [raydiumQuote, meteoraQuote] = await Promise.all([
    dexRouter.getRaydiumQuote(request),
    dexRouter.getMeteoraQuote(request),
  ]);

  // Emit routing status with quotes
  executor.emitStatus(orderId, {
    status: OrderStatus.ROUTING,
    raydiumQuote: {
      provider: raydiumQuote.provider,
      price: raydiumQuote.price,
      amountOut: raydiumQuote.amountOut,
      fee: raydiumQuote.fee,
    },
    meteoraQuote: {
      provider: meteoraQuote.provider,
      price: meteoraQuote.price,
      amountOut: meteoraQuote.amountOut,
      fee: meteoraQuote.fee,
    },
  });

  // Select best quote
  const bestQuote = raydiumQuote.amountOut > meteoraQuote.amountOut 
    ? raydiumQuote 
    : meteoraQuote;

  await executor.updateOrder(orderId, {
    status: OrderStatus.ROUTING,
    dexProvider: bestQuote.provider,
  });

  console.log(`[Order ${orderId}] Routing decision: ${bestQuote.provider} selected`);
  console.log(`[Order ${orderId}] Quote: ${bestQuote.amountOut} ${request.tokenOut} for ${request.amountIn} ${request.tokenIn}`);

  // Stage 3: BUILDING - Create transaction
  executor.emitStatus(orderId, {
    status: OrderStatus.BUILDING,
    dexProvider: bestQuote.provider as DexProvider,
  });
  await executor.updateOrder(orderId, {
    status: OrderStatus.BUILDING,
    dexProvider: bestQuote.provider,
  });

  // Small delay to simulate transaction building
  await new Promise((resolve) => setTimeout(resolve, 500));

  // Stage 4: SUBMITTED - Transaction sent to network
  executor.emitStatus(orderId, {
    status: OrderStatus.SUBMITTED,
    dexProvider: bestQuote.provider as DexProvider,
  });
  await executor.updateOrder(orderId, {
    status: OrderStatus.SUBMITTED,
  });

  // Stage 5: Execute swap
  const swapResult = await dexRouter.executeSwap(
    bestQuote.provider,
    request,
    bestQuote.amountOut
  );

  // Stage 6: CONFIRMED - Transaction successful
  await executor.updateOrder(orderId, {
    status: OrderStatus.CONFIRMED,
    txHash: swapResult.txHash,
    executedPrice: swapResult.executedPrice,
    amountOut: request.amountIn * swapResult.executedPrice * (1 - bestQuote.fee),
  });

  executor.emitStatus(orderId, {
    status: OrderStatus.CONFIRMED,
    dexProvider: bestQuote.provider as DexProvider,
    txHash: swapResult.txHash,
    executedPrice: swapResult.executedPrice,
  });

  console.log(`[Order ${orderId}] Confirmed: ${swapResult.txHash}`);
}


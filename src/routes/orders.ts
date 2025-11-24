import { FastifyInstance, FastifyRequest } from 'fastify';
import { WebSocket } from '@fastify/websocket';
import { z } from 'zod';
import { OrderExecutor } from '../services/order-executor';
import { OrderQueue } from '../queue/order-queue';
import { PostgresDB } from '../database/postgres';
import { OrderRequest } from '../types/order';

const orderRequestSchema = z.object({
  userId: z.string().min(1),
  tokenIn: z.string().min(1),
  tokenOut: z.string().min(1),
  amountIn: z.number().positive(),
});

export async function orderRoutes(
  fastify: FastifyInstance,
  options: { executor: OrderExecutor; queue: OrderQueue; db: PostgresDB }
) {
  const { executor, queue, db } = options;

  /**
   * POST /execute
   * Submit order and upgrade to WebSocket for status updates
   */
  fastify.post('/execute', async (request: FastifyRequest, reply: any) => {
    try {
      // Validate request body
      const body = orderRequestSchema.parse(request.body);
      const orderRequest: OrderRequest = {
        userId: body.userId,
        tokenIn: body.tokenIn,
        tokenOut: body.tokenOut,
        amountIn: body.amountIn,
      };

      // Create order
      const order = await executor.createOrder(orderRequest);

      // Add to queue
      await queue.addOrder(order.id, orderRequest);

      // Check if client wants WebSocket upgrade
      const upgradeHeader = request.headers.upgrade;
      if (upgradeHeader && upgradeHeader.toLowerCase() === 'websocket') {
        // Return orderId in response, client will upgrade connection
        return reply.send({ orderId: order.id, message: 'Order created. Upgrade to WebSocket for status updates.' });
      }

      // Return orderId for HTTP-only requests
      return reply.send({ orderId: order.id });
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Invalid request', details: error.errors });
      }
      console.error('Error creating order:', error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  /**
   * WebSocket endpoint for order status updates
   * GET /:orderId/status
   */
  fastify.get('/:orderId/status', { websocket: true }, (connection: WebSocket, req: FastifyRequest) => {
    console.log('[WebSocket] Entered WebSocket handler');
    const orderId = (req.params as any).orderId;

    if (!orderId) {
      console.log('[WebSocket] Order ID not found, closing connection.');
      connection.close(1008, 'Order ID required');
      return;
    }

    console.log(`[WebSocket] Client connected for order ${orderId}`);

    // Helper function to send message safely
    const sendMessage = (data: any) => {
      try {
        if (connection.readyState === 1) { // WebSocket.OPEN
          connection.send(JSON.stringify(data));
        }
      } catch (error) {
        console.error(`[WebSocket] Error sending message for order ${orderId}:`, error);
      }
    };

    // Register status callback
    executor.registerStatusCallback(orderId, (status) => {
      sendMessage(status);
    });

    // Send initial status if available
    console.log(`[WebSocket] Fetching order ${orderId} from DB`);
    db.getOrder(orderId)
      .then((order) => {
        console.log(`[WebSocket] Order fetched: ${order ? order.status : 'not found'}`);
        if (order) {
          sendMessage({
            orderId: order.id,
            status: order.status,
            dexProvider: order.dexProvider,
            txHash: order.txHash,
            executedPrice: order.executedPrice,
            timestamp: order.updatedAt,
          });
        } else {
          sendMessage({
            orderId,
            status: 'not_found',
            error: 'Order not found',
            timestamp: new Date(),
          });
        }
        console.log(`[WebSocket] Initial status sent for order ${orderId}`);
      })
      .catch((error) => {
        console.error(`[WebSocket] Error fetching order ${orderId} from DB:`, error);
        sendMessage({
          orderId,
          status: 'error',
          error: 'Failed to fetch order',
          timestamp: new Date(),
        });
        console.log(`[WebSocket] Error status sent for order ${orderId}`);
      });


    // Handle incoming messages (ping/pong)
    connection.on('message', (message: Buffer) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          sendMessage({ type: 'pong', timestamp: new Date() });
        }
      } catch (error) {
        // Ignore non-JSON messages
      }
    });

    // Handle connection close
    connection.on('close', () => {
      console.log(`[WebSocket] Client disconnected for order ${orderId}`);
      executor.removeStatusCallback(orderId);
    });

    // Handle errors
    connection.on('error', (error: any) => {
      console.error(`[WebSocket] Error for order ${orderId}:`, error);
      executor.removeStatusCallback(orderId);
    });
  });

  /**
   * GET /:orderId
   * Get order details
   */
  fastify.get('/:orderId', async (request: FastifyRequest, reply: any) => {
    try {
      const orderId = (request.params as any).orderId;
      const order = await db.getOrder(orderId);

      if (!order) {
        return reply.status(404).send({ error: 'Order not found' });
      }

      return reply.send(order);
    } catch (error) {
      console.error('Error fetching order:', error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  /**
   * GET /user/:userId
   * Get all orders for a user
   */
  fastify.get('/user/:userId', async (request: FastifyRequest, reply: any) => {
    try {
      const userId = (request.params as any).userId;
      const orders = await db.getOrdersByUserId(userId);

      return reply.send({ orders });
    } catch (error) {
      console.error('Error fetching user orders:', error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  /**
   * GET /tx/:txHash
   * Get order by transaction hash (helper endpoint)
   */
  fastify.get('/tx/:txHash', async (request: FastifyRequest, reply: any) => {
    try {
      const txHash = (request.params as any).txHash;
      const order = await db.getOrderByTxHash(txHash);
      
      if (!order) {
        return reply.status(404).send({ error: 'Order not found for this transaction hash' });
      }
      
      return reply.send(order);
    } catch (error) {
      console.error('Error fetching order by tx hash:', error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });
}

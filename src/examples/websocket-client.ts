/**
 * Example WebSocket client for receiving order status updates
 * 
 * Usage:
 * 1. First, create an order via POST /api/orders/execute
 * 2. Then connect to this WebSocket endpoint with the orderId
 */

import WebSocket from 'ws';

const BASE_URL = process.env.WS_URL || 'ws://localhost:3000';
const ORDER_ID = process.argv[2] || 'your-order-id-here';

if (!ORDER_ID || ORDER_ID === 'your-order-id-here') {
  console.error('Usage: tsx src/examples/websocket-client.ts <orderId>');
  process.exit(1);
}

const ws = new WebSocket(`${BASE_URL}/api/orders/${ORDER_ID}/status`);

ws.on('open', () => {
  console.log(`✅ Connected to WebSocket for order ${ORDER_ID}`);
  console.log('Waiting for status updates...\n');
});

ws.on('message', (data: WebSocket.Data) => {
  try {
    const update = JSON.parse(data.toString());
    console.log('📊 Status Update:', {
      status: update.status,
      timestamp: update.timestamp,
      ...(update.dexProvider && { dexProvider: update.dexProvider }),
      ...(update.txHash && { txHash: update.txHash }),
      ...(update.executedPrice && { executedPrice: update.executedPrice }),
      ...(update.error && { error: update.error }),
    });

    // Close connection when order is completed or failed
    if (update.status === 'confirmed' || update.status === 'failed') {
      console.log('\n✅ Order processing complete. Closing connection...');
      ws.close();
    }
  } catch (error) {
    console.error('Error parsing message:', error);
  }
});

ws.on('error', (error) => {
  console.error('WebSocket error:', error);
});

ws.on('close', (code, reason) => {
  console.log(`\n🔌 Connection closed (code: ${code}, reason: ${reason.toString()})`);
  process.exit(0);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Closing WebSocket connection...');
  ws.close();
  process.exit(0);
});


/**
 * Example script to submit multiple orders simultaneously
 * Demonstrates concurrent order processing
 */

const BASE_URL = process.env.API_URL || 'http://localhost:3000';

interface OrderRequest {
  userId: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
}

async function submitOrder(request: OrderRequest): Promise<string> {
  const response = await fetch(`${BASE_URL}/api/orders/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error(`Failed to submit order: ${response.statusText}`);
  }

  const data = await response.json() as { orderId: string };
  return data.orderId;
}

async function main() {
  console.log('🚀 Submitting 5 orders simultaneously...\n');

  const orders: OrderRequest[] = [
    { userId: 'user1', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 100 },
    { userId: 'user2', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 200 },
    { userId: 'user3', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 150 },
    { userId: 'user4', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 75 },
    { userId: 'user5', tokenIn: 'SOL', tokenOut: 'USDC', amountIn: 300 },
  ];

  try {
    const orderIds = await Promise.all(
      orders.map((order, index) => {
        console.log(`📝 Submitting order ${index + 1}...`);
        return submitOrder(order);
      })
    );

    console.log('\n✅ All orders submitted successfully!\n');
    console.log('Order IDs:');
    orderIds.forEach((id, index) => {
      console.log(`  Order ${index + 1}: ${id}`);
    });

    console.log('\n💡 Connect to WebSocket to see status updates:');
    console.log(`   ws://localhost:3000/api/orders/${orderIds[0]}/status`);
  } catch (error) {
    console.error('❌ Error submitting orders:', error);
    process.exit(1);
  }
}

main();


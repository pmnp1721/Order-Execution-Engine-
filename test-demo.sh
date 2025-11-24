#!/bin/bash
# Complete test script

echo "1. Health Check..."
curl -s http://localhost:3000/health | jq

echo -e "\n2. Submitting order..."
RESPONSE=$(curl -s -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{"userId":"demo-user","tokenIn":"SOL","tokenOut":"USDC","amountIn":100}')

ORDER_ID=$(echo $RESPONSE | jq -r '.orderId')
echo "Order ID: $ORDER_ID"

echo -e "\n3. Waiting 5 seconds for processing..."
sleep 5

echo -e "\n4. Checking order status..."
curl -s http://localhost:3000/api/orders/$ORDER_ID | jq

echo -e "\n5. Queue stats:"
curl -s http://localhost:3000/api/queue/stats | jq

echo -e "\n✅ Test complete! Connect to WebSocket to see real-time updates:"
echo "wscat -c ws://localhost:3000/api/orders/$ORDER_ID/status"

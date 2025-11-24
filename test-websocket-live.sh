#!/bin/bash

echo "🚀 Submitting order and connecting to WebSocket..."
echo ""

# Submit order
RESPONSE=$(curl -s -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{"userId":"ws-live-test","tokenIn":"SOL","tokenOut":"USDC","amountIn":100}')

ORDER_ID=$(echo $RESPONSE | grep -o '"orderId":"[^"]*"' | cut -d'"' -f4)

if [ -z "$ORDER_ID" ]; then
  echo "❌ Failed to create order"
  echo "Response: $RESPONSE"
  exit 1
fi

echo "✅ Order created: $ORDER_ID"
echo ""
echo "📡 Connecting to WebSocket (you should see status updates)..."
echo "   Status flow: pending → routing → building → submitted → confirmed"
echo ""
echo "Press Ctrl+C to disconnect"
echo ""

# Connect to WebSocket
wscat -c ws://localhost:3000/api/orders/$ORDER_ID/status

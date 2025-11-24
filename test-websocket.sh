#!/bin/bash

echo "🔍 WebSocket Testing Guide"
echo "=========================="
echo ""
echo "⚠️  Important: Use ORDER ID (UUID), not transaction hash!"
echo ""
echo "1. First, submit a NEW order to see real-time updates:"
echo "   curl -X POST http://localhost:3000/api/orders/execute \\"
echo "     -H 'Content-Type: application/json' \\"
echo "     -d '{\"userId\":\"ws-test\",\"tokenIn\":\"SOL\",\"tokenOut\":\"USDC\",\"amountIn\":100}'"
echo ""
echo "2. Copy the orderId from the response"
echo ""
echo "3. Connect to WebSocket:"
echo "   wscat -c ws://localhost:3000/api/orders/<orderId>/status"
echo ""
echo "4. You'll see status updates: pending → routing → building → submitted → confirmed"
echo ""
echo "---"
echo ""
echo "📋 Recent orders (use the ID column, not tx_hash):"
psql -U pm18019 -d eternals_orders -t -c "SELECT id, status, tx_hash FROM orders ORDER BY created_at DESC LIMIT 3;" 2>/dev/null | while read line; do
  if [ ! -z "$line" ]; then
    echo "  $line"
  fi
done
echo ""
echo "💡 Note: Confirmed orders will send final status and disconnect immediately"
echo "   For real-time updates, use a NEW order or one that's still processing"

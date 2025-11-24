#!/bin/bash

# Script to test WebSocket connection for order status updates
# Usage: ./scripts/test-websocket.sh <orderId>

ORDER_ID=$1
BASE_URL=${WS_URL:-"ws://localhost:3000"}

if [ -z "$ORDER_ID" ]; then
  echo "Usage: $0 <orderId>"
  echo "Example: $0 $(uuidgen)"
  exit 1
fi

echo "Connecting to WebSocket: ${BASE_URL}/api/orders/${ORDER_ID}/status"
echo "Press Ctrl+C to disconnect"
echo ""

# Use wscat if available, otherwise use node
if command -v wscat &> /dev/null; then
  wscat -c "${BASE_URL}/api/orders/${ORDER_ID}/status"
elif command -v node &> /dev/null; then
  node -e "
    const WebSocket = require('ws');
    const ws = new WebSocket('${BASE_URL}/api/orders/${ORDER_ID}/status');
    ws.on('open', () => console.log('✅ Connected'));
    ws.on('message', (data) => {
      const update = JSON.parse(data.toString());
      console.log('📊', JSON.stringify(update, null, 2));
      if (update.status === 'confirmed' || update.status === 'failed') {
        console.log('\\n✅ Order complete. Closing...');
        ws.close();
      }
    });
    ws.on('error', (err) => console.error('❌ Error:', err.message));
    ws.on('close', () => process.exit(0));
  "
else
  echo "Error: Neither wscat nor node is available"
  exit 1
fi


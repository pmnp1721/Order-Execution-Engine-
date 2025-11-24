#!/bin/bash

echo "=== System Health ==="
curl -s http://localhost:3000/health 2>/dev/null | jq . || echo "Server not responding"

echo -e "\n=== Queue Stats ==="
curl -s http://localhost:3000/api/queue/stats 2>/dev/null | jq . || echo "Cannot fetch queue stats"

echo -e "\n=== Recent Orders (Last 5) ==="
psql -U pm18019 -d eternals_orders -t -c "SELECT id, status, dex_provider, created_at FROM orders ORDER BY created_at DESC LIMIT 5;" 2>/dev/null || echo "Cannot connect to database"

echo -e "\n=== Active Redis Keys ==="
ACTIVE=$(redis-cli KEYS "active_orders:*" 2>/dev/null | wc -l | tr -d ' ')
echo "Active orders: $ACTIVE"

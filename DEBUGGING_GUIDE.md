# Debugging & Monitoring Guide

## 📊 Current Logging Setup

The application uses:
- **Fastify built-in logger** (JSON format for HTTP requests)
- **Console.log/error** for application events
- **Console output** for DEX routing decisions and order status

## 🔍 How to Check Logs

### 1. Server Console Logs

When running `npm run dev`, you'll see:

**Application Events:**
```
✅ PostgreSQL initialized
✅ Redis connected
🚀 Server listening on http://0.0.0.0:3000
```

**Order Processing:**
```
[Order abc-123] Routing decision: raydium selected
[Order abc-123] Quote: 150.5 USDC for 100 SOL
[Order abc-123] Confirmed: 0x1234...
```

**Queue Events:**
```
[Queue] Job 1 completed
[Queue] Job 2 failed: Error message
```

**WebSocket Events:**
```
[WebSocket] Client connected for order abc-123
[WebSocket] Client disconnected for order abc-123
```

**HTTP Requests (Fastify Logger):**
```json
{"level":30,"time":1763893759193,"req":{"method":"POST","url":"/api/orders/execute"},"msg":"incoming request"}
```

### 2. Filter Logs by Type

**View only order routing decisions:**
```bash
npm run dev | grep "Routing decision"
```

**View only queue events:**
```bash
npm run dev | grep "\[Queue\]"
```

**View only errors:**
```bash
npm run dev | grep -i error
```

**View WebSocket connections:**
```bash
npm run dev | grep "WebSocket"
```

## 🛠️ Enhanced Logging Options

### Option 1: Enable Debug Mode

Add to `.env`:
```env
LOG_LEVEL=debug
```

### Option 2: Use Node.js Debugger

**Start with debugger:**
```bash
node --inspect dist/index.js
```

Then open Chrome DevTools: `chrome://inspect`

**Or use VS Code:**
1. Create `.vscode/launch.json`:
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug Server",
      "runtimeExecutable": "npm",
      "runtimeArgs": ["run", "dev"],
      "skipFiles": ["<node_internals>/**"]
    }
  ]
}
```

2. Press F5 to start debugging

### Option 3: Add Structured Logging

Install a logger:
```bash
npm install pino pino-pretty
```

Update `src/index.ts`:
```typescript
import fastify from 'fastify';

const fastify = Fastify({
  logger: {
    level: process.env.LOG_LEVEL || 'info',
    transport: process.env.NODE_ENV === 'development' 
      ? { target: 'pino-pretty' }
      : undefined
  }
});
```

## 📈 Monitoring Endpoints

### 1. Health Check
```bash
curl http://localhost:3000/health
```
**Response:**
```json
{"status":"ok","timestamp":"2025-11-23T10:30:04.972Z"}
```

### 2. Queue Statistics
```bash
curl http://localhost:3000/api/queue/stats
```
**Response:**
```json
{
  "waiting": 0,
  "active": 1,
  "completed": 5,
  "failed": 0
}
```

### 3. Order Status
```bash
curl http://localhost:3000/api/orders/<orderId>
```

### 4. User Orders
```bash
curl http://localhost:3000/api/orders/user/<userId>
```

## 🔬 Database Inspection

### PostgreSQL

**Check all orders:**
```bash
psql -U pm18019 -d eternals_orders -c "SELECT id, user_id, status, dex_provider, created_at FROM orders ORDER BY created_at DESC LIMIT 10;"
```

**Check failed orders:**
```bash
psql -U pm18019 -d eternals_orders -c "SELECT id, status, error, created_at FROM orders WHERE status = 'failed';"
```

**Check order by ID:**
```bash
psql -U pm18019 -d eternals_orders -c "SELECT * FROM orders WHERE id = 'your-order-id';"
```

**Count orders by status:**
```bash
psql -U pm18019 -d eternals_orders -c "SELECT status, COUNT(*) FROM orders GROUP BY status;"
```

### Redis

**Check active orders:**
```bash
redis-cli KEYS "active_orders:*"
```

**Get specific order status:**
```bash
redis-cli GET "active_orders:your-order-id"
```

**Monitor Redis commands:**
```bash
redis-cli MONITOR
```

**Check queue keys:**
```bash
redis-cli KEYS "bull:order-execution:*"
```

## 🐛 Common Debugging Scenarios

### Order Stuck in "pending"

1. **Check queue stats:**
   ```bash
   curl http://localhost:3000/api/queue/stats
   ```

2. **Check Redis connection:**
   ```bash
   redis-cli ping
   ```

3. **Check server logs** for queue worker errors

4. **Restart the server** if queue worker isn't processing

### Order Stuck in "routing"

1. **Check server logs** for DEX router errors
2. **Verify network connectivity** (if using real DEX APIs)
3. **Check timeout settings** in DEX router

### WebSocket Not Receiving Updates

1. **Check WebSocket connection** in server logs
2. **Verify orderId** is correct
3. **Check if order exists:**
   ```bash
   curl http://localhost:3000/api/orders/<orderId>
   ```

### Database Connection Issues

1. **Test PostgreSQL:**
   ```bash
   psql -U pm18019 -d eternals_orders -c "SELECT 1;"
   ```

2. **Check .env file** has correct credentials

3. **Verify PostgreSQL is running:**
   ```bash
   brew services list | grep postgresql
   ```

## 📝 Log File Output (Optional)

To save logs to a file:

```bash
npm run dev 2>&1 | tee server.log
```

Then view logs:
```bash
tail -f server.log
```

Or filter:
```bash
tail -f server.log | grep "Order"
```

## 🔍 Real-time Monitoring Script

Create `scripts/monitor.sh`:
```bash
#!/bin/bash

echo "=== System Health ==="
curl -s http://localhost:3000/health | jq

echo -e "\n=== Queue Stats ==="
curl -s http://localhost:3000/api/queue/stats | jq

echo -e "\n=== Recent Orders (Last 5) ==="
psql -U pm18019 -d eternals_orders -t -c "SELECT id, status, dex_provider, created_at FROM orders ORDER BY created_at DESC LIMIT 5;" | while read line; do
  echo "$line"
done

echo -e "\n=== Active Redis Keys ==="
redis-cli KEYS "active_orders:*" | wc -l | xargs echo "Active orders:"
```

Make executable:
```bash
chmod +x scripts/monitor.sh
```

Run:
```bash
./scripts/monitor.sh
```

## 🎯 Quick Debug Checklist

- [ ] Server is running (`npm run dev`)
- [ ] PostgreSQL is accessible (`psql -l`)
- [ ] Redis is running (`redis-cli ping`)
- [ ] Health endpoint responds (`curl /health`)
- [ ] Queue stats show activity (`curl /api/queue/stats`)
- [ ] Orders appear in database (`psql -c "SELECT COUNT(*) FROM orders;"`)
- [ ] WebSocket connections appear in logs
- [ ] No errors in server console

## 🚨 Error Patterns to Watch

**Database errors:**
- `role "postgres" does not exist` → Check .env POSTGRES_USER
- `database does not exist` → Run `createdb eternals_orders`
- `connection refused` → Check PostgreSQL is running

**Redis errors:**
- `maxRetriesPerRequest must be null` → Already fixed in code
- `Connection is closed` → Check Redis is running
- `ECONNREFUSED` → Check Redis host/port in .env

**Queue errors:**
- `Job failed` → Check order executor logs
- `Worker not processing` → Check Redis connection

## 📊 Performance Monitoring

**Check order processing time:**
```sql
SELECT 
  id,
  status,
  EXTRACT(EPOCH FROM (updated_at - created_at)) as processing_seconds
FROM orders
WHERE status = 'confirmed'
ORDER BY created_at DESC
LIMIT 10;
```

**Average processing time:**
```sql
SELECT 
  AVG(EXTRACT(EPOCH FROM (updated_at - created_at))) as avg_seconds
FROM orders
WHERE status = 'confirmed';
```

## 🎬 Live Debugging Session

1. **Start server with verbose logging:**
   ```bash
   LOG_LEVEL=debug npm run dev
   ```

2. **In another terminal, submit an order:**
   ```bash
   curl -X POST http://localhost:3000/api/orders/execute \
     -H "Content-Type: application/json" \
     -d '{"userId":"debug-user","tokenIn":"SOL","tokenOut":"USDC","amountIn":100}'
   ```

3. **Watch logs in real-time** for:
   - Order creation
   - Queue job addition
   - DEX routing decision
   - Status updates
   - Final confirmation

4. **Connect WebSocket** to see status updates:
   ```bash
   wscat -c ws://localhost:3000/api/orders/<orderId>/status
   ```

---

**Tip:** Keep the server console open while testing to see all events in real-time!


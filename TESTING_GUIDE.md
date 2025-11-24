# Local Testing Guide

## 🚀 Quick Setup (5 minutes)

### Step 1: Install Prerequisites

**macOS:**
```bash
# Install PostgreSQL and Redis
brew install postgresql redis

# Start services
brew services start postgresql
brew services start redis
```

**Linux (Ubuntu/Debian):**
```bash
sudo apt-get update
sudo apt-get install postgresql redis-server

# Start services
sudo systemctl start postgresql
sudo systemctl start redis
```

**Windows:**
- Download PostgreSQL from https://www.postgresql.org/download/windows/
- Download Redis from https://github.com/microsoftarchive/redis/releases
- Or use WSL2 with Linux commands above

### Step 2: Install Dependencies
```bash
cd /Users/pm18019/Downloads/Eternals/Backend
npm install
```

### Step 3: Create Database
```bash
# Create PostgreSQL database
createdb eternals_orders

# Or if you need to specify user:
psql -U postgres -c "CREATE DATABASE eternals_orders;"
```

### Step 4: Configure Environment
```bash
# Copy example env file
cp .env.example .env

# Edit if needed (defaults should work for local)
# The .env file should have:
# POSTGRES_HOST=localhost
# POSTGRES_PORT=5432
# POSTGRES_DB=eternals_orders
# POSTGRES_USER=postgres
# POSTGRES_PASSWORD=postgres
# REDIS_HOST=localhost
# REDIS_PORT=6379
```

### Step 5: Start the Server
```bash
# Development mode (auto-reload on changes)
npm run dev
```

You should see:
```
✅ PostgreSQL initialized
✅ Redis connected
🚀 Server listening on http://0.0.0.0:3000
```

---

## 🧪 Testing Methods

### Method 1: Using cURL (Terminal)

#### Test 1: Health Check
```bash
curl http://localhost:3000/health
```
**Expected:** `{"status":"ok","timestamp":"..."}`

#### Test 2: Submit an Order
```bash
curl -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user123",
    "tokenIn": "SOL",
    "tokenOut": "USDC",
    "amountIn": 100
  }'
```
**Expected:** `{"orderId":"<uuid>"}` - Copy this orderId!

#### Test 3: Check Order Status
```bash
# Replace <orderId> with the ID from Test 2
curl http://localhost:3000/api/orders/<orderId>
```
**Expected:** Order object with status, dexProvider, txHash, etc.

#### Test 4: Check Queue Stats
```bash
curl http://localhost:3000/api/queue/stats
```
**Expected:** `{"waiting":0,"active":1,"completed":X,"failed":0}`

#### Test 5: Get User Orders
```bash
curl http://localhost:3000/api/orders/user/user123
```
**Expected:** Array of orders for that user

---

### Method 2: Using WebSocket (Real-time Updates)

#### Install wscat (WebSocket client)
```bash
npm install -g wscat
```

#### Test WebSocket Connection
```bash
# 1. First, submit an order and get the orderId
ORDER_ID=$(curl -s -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{"userId":"user123","tokenIn":"SOL","tokenOut":"USDC","amountIn":100}' \
  | grep -o '"orderId":"[^"]*"' | cut -d'"' -f4)

# 2. Connect to WebSocket
wscat -c ws://localhost:3000/api/orders/$ORDER_ID/status
```

**Expected Output:**
```json
{"orderId":"...","status":"pending","timestamp":"..."}
{"orderId":"...","status":"routing","timestamp":"..."}
{"orderId":"...","status":"building","dexProvider":"raydium","timestamp":"..."}
{"orderId":"...","status":"submitted","dexProvider":"raydium","timestamp":"..."}
{"orderId":"...","status":"confirmed","dexProvider":"raydium","txHash":"0x...","executedPrice":1.5,"timestamp":"..."}
```

---

### Method 3: Using Example Scripts

#### Submit Multiple Orders Simultaneously
```bash
tsx src/examples/submit-orders.ts
```
This will submit 5 orders and show their IDs.

#### Connect to WebSocket (Using Example Script)
```bash
# First get an orderId from submitting an order
tsx src/examples/websocket-client.ts <orderId>
```

---

### Method 4: Using Postman/Insomnia

1. **Import Collection:**
   - Open Postman/Insomnia
   - Import `postman_collection.json`
   - Set base_url variable to `http://localhost:3000`

2. **Test Flow:**
   - Execute "Execute Order" request
   - Copy the `orderId` from response
   - Update `orderId` variable in collection
   - Execute "Get Order Status" to see updates
   - Or use "WebSocket Order Status" for real-time updates

---

## 🎯 Complete Test Scenario

### Test Complete Order Flow

**Terminal 1 - Start Server:**
```bash
npm run dev
```

**Terminal 2 - Submit Order:**
```bash
curl -X POST http://localhost:3000/api/orders/execute \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "test-user",
    "tokenIn": "SOL",
    "tokenOut": "USDC",
    "amountIn": 100
  }'
```

**Terminal 3 - Watch WebSocket:**
```bash
# Use the orderId from Terminal 2
wscat -c ws://localhost:3000/api/orders/<orderId>/status
```

**Terminal 4 - Monitor Logs:**
Watch Terminal 1 for:
- `[Order <id>] Routing decision: raydium selected`
- `[Order <id>] Confirmed: 0x...`

---

## 📊 What to Expect

### Order Status Flow
1. **pending** - Order received (immediate)
2. **routing** - Comparing DEX prices (~200ms)
3. **building** - Creating transaction (~500ms)
4. **submitted** - Transaction sent (~500ms)
5. **confirmed** - Transaction successful (~2-3 seconds total)

### Console Output
You should see in server logs:
```
[Order abc-123] Routing decision: raydium selected
[Order abc-123] Quote: 150.5 USDC for 100 SOL
[Order abc-123] Confirmed: 0x1234...
[WebSocket] Client connected for order abc-123
```

### Database Check
```bash
# Connect to PostgreSQL
psql -U postgres -d eternals_orders

# View orders
SELECT id, user_id, status, dex_provider, tx_hash, created_at FROM orders ORDER BY created_at DESC LIMIT 10;
```

---

## 🐛 Troubleshooting

### Error: "Cannot connect to PostgreSQL"
```bash
# Check if PostgreSQL is running
brew services list  # macOS
# or
sudo systemctl status postgresql  # Linux

# Start if not running
brew services start postgresql
```

### Error: "Cannot connect to Redis"
```bash
# Check if Redis is running
redis-cli ping  # Should return PONG

# Start if not running
brew services start redis  # macOS
# or
sudo systemctl start redis  # Linux
```

### Error: "Database does not exist"
```bash
createdb eternals_orders
# Or
psql -U postgres -c "CREATE DATABASE eternals_orders;"
```

### Error: "Port 3000 already in use"
```bash
# Change port in .env file
PORT=3001
```

### WebSocket not connecting
- Make sure server is running
- Check orderId is correct
- Try: `wscat -c ws://localhost:3000/api/orders/<orderId>/status`

### Orders stuck in "pending"
- Check Redis is running: `redis-cli ping`
- Check queue stats: `curl http://localhost:3000/api/queue/stats`
- Restart server

---

## ✅ Verification Checklist

- [ ] Server starts without errors
- [ ] Health check returns `{"status":"ok"}`
- [ ] Can submit order and get orderId
- [ ] Order status progresses through all stages
- [ ] WebSocket receives status updates
- [ ] Order appears in database
- [ ] Queue stats show processing
- [ ] Multiple orders can be submitted simultaneously
- [ ] DEX routing decision appears in logs

---

## 🎬 Demo Script

Run this complete demo:

```bash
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
```

Save as `test-demo.sh`, make executable (`chmod +x test-demo.sh`), and run!

---

## 📝 Next Steps

After testing locally:
1. Run unit tests: `npm test`
2. Check test coverage: `npm run test:coverage`
3. Review logs for DEX routing decisions
4. Test with multiple concurrent orders
5. Verify database persistence

Happy testing! 🚀


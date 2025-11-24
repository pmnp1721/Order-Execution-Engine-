# Quick Start Guide

## Local Development Setup

### 1. Prerequisites
```bash
# Install PostgreSQL and Redis
# macOS
brew install postgresql redis

# Start services
brew services start postgresql
brew services start redis
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment
```bash
cp .env.example .env
# Edit .env with your database credentials
```

### 4. Initialize Database
```bash
createdb eternals_orders
# Or using psql:
psql -U postgres -c "CREATE DATABASE eternals_orders;"
```

### 5. Start Server
```bash
# Development mode (with hot reload)
npm run dev

# Production mode
npm run build
npm start
```

### 6. Test the API

**Submit an order:**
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

**Get order status:**
```bash
curl http://localhost:3000/api/orders/<orderId>
```

**Connect to WebSocket (using wscat):**
```bash
npm install -g wscat
wscat -c ws://localhost:3000/api/orders/<orderId>/status
```

## Docker Setup

### Using Docker Compose
```bash
docker-compose up -d
```

This will start:
- PostgreSQL on port 5432
- Redis on port 6379
- Application on port 3000

### Using Docker Only
```bash
# Build image
docker build -t eternals-order-engine .

# Run with external databases
docker run -p 3000:3000 \
  -e POSTGRES_HOST=host.docker.internal \
  -e REDIS_HOST=host.docker.internal \
  eternals-order-engine
```

## Running Tests

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

## Example Scripts

**Submit multiple orders:**
```bash
tsx src/examples/submit-orders.ts
```

**Connect to WebSocket:**
```bash
tsx src/examples/websocket-client.ts <orderId>
```

## Health Checks

```bash
# Server health
curl http://localhost:3000/health

# Queue statistics
curl http://localhost:3000/api/queue/stats
```


# Eternals Order Execution Engine

A high-performance order execution engine with DEX routing and real-time WebSocket status updates. This system processes market orders by comparing prices across multiple DEXs (Raydium and Meteora) and routes orders to the best execution venue.

## 🎯 Order Type Choice: Market Orders

**Why Market Orders?**
Market orders are the most fundamental and commonly used order type in trading systems. They provide immediate execution at the current market price, making them ideal for demonstrating the core DEX routing and execution flow. Market orders require real-time price comparison and immediate execution, which perfectly showcases the routing engine's ability to find the best price across multiple DEXs.

**Extending to Other Order Types:**
- **Limit Orders**: Add a price check before execution - only execute if the current price meets the limit. The routing logic remains the same, but we'd add a price validation step.
- **Sniper Orders**: Monitor token launches/migrations and execute when conditions are met. This would require adding a monitoring service that watches for new token pairs and triggers execution when detected.

## 🏗️ Architecture

```
┌─────────────┐
│   Client    │
└──────┬──────┘
       │ HTTP POST /api/orders/execute
       ▼
┌─────────────────┐
│  Fastify Server │
└──────┬──────────┘
       │
       ├──► OrderExecutor (creates order)
       │
       └──► OrderQueue (BullMQ)
              │
              ├──► DEX Router
              │     ├──► Raydium Quote
              │     └──► Meteora Quote
              │
              └──► WebSocket Status Updates
                    (pending → routing → building → submitted → confirmed)
```

## 🚀 Features

- **DEX Routing**: Automatically compares prices from Raydium and Meteora
- **Real-time Updates**: WebSocket streaming of order lifecycle
- **Queue Management**: Handles up to 10 concurrent orders, 100 orders/minute
- **Retry Logic**: Exponential backoff with up to 3 attempts
- **Order Persistence**: PostgreSQL for order history, Redis for active orders
- **Mock Implementation**: Simulates realistic DEX behavior with configurable delays

## 📋 Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- Redis 6+
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd Backend
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
PORT=3000
NODE_ENV=development

POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=eternals_orders
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

QUEUE_CONCURRENCY=10
QUEUE_RATE_LIMIT=100
```

4. **Set up PostgreSQL**
```bash
# Create database
createdb eternals_orders

# Or using psql
psql -U postgres -c "CREATE DATABASE eternals_orders;"
```

5. **Start Redis**
```bash
redis-server
```

6. **Build and run**
```bash
# Build TypeScript
npm run build

# Start server
npm start

# Or for development with hot reload
npm run dev
```

The server will start on `http://localhost:3000`

## 📡 API Endpoints

### POST /api/orders/execute
Submit a new order for execution.

**Request Body:**
```json
{
  "userId": "user123",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 100
}
```

**Response:**
```json
{
  "orderId": "uuid-here"
}
```

### GET /api/orders/:orderId
Get order details by ID.

**Response:**
```json
{
  "id": "order-id",
  "userId": "user123",
  "type": "market",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 100,
  "status": "confirmed",
  "dexProvider": "raydium",
  "txHash": "0x...",
  "executedPrice": 1.5,
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-01T00:00:05Z"
}
```

### GET /api/orders/user/:userId
Get all orders for a specific user.

### GET /api/queue/stats
Get queue statistics (waiting, active, completed, failed).

### WebSocket: GET /api/orders/:orderId/status
Connect via WebSocket to receive real-time order status updates.

**Status Flow:**
1. `pending` - Order received and queued
2. `routing` - Comparing DEX prices
3. `building` - Creating transaction
4. `submitted` - Transaction sent to network
5. `confirmed` - Transaction successful (includes txHash)
6. `failed` - If any step fails (includes error)

**WebSocket Message Format:**
```json
{
  "orderId": "uuid-here",
  "status": "routing",
  "dexProvider": "raydium",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

## 🧪 Testing

Run the test suite:
```bash
npm test
```

Run tests with coverage:
```bash
npm run test:coverage
```

The test suite includes:
- Unit tests for DEX router
- Unit tests for order executor
- Unit tests for queue management
- Integration tests for order flow
- Route tests for API endpoints

## 📦 Postman/Insomnia Collection

Import `postman_collection.json` into Postman or Insomnia to test the API endpoints.

## 🔄 Order Execution Flow

1. **Order Submission**: Client sends POST request with order details
2. **Order Creation**: System creates order with `pending` status
3. **Queue Addition**: Order added to BullMQ queue
4. **DEX Routing**: System fetches quotes from both Raydium and Meteora
5. **Best Price Selection**: Compares effective prices (considering fees) and liquidity
6. **Transaction Building**: Creates swap transaction for selected DEX
7. **Execution**: Executes swap on chosen DEX
8. **Confirmation**: Updates order status with transaction hash and execution price

## 🔧 Configuration

### Queue Settings
- **Concurrency**: Number of orders processed simultaneously (default: 10)
- **Rate Limit**: Maximum orders per minute (default: 100)

### Retry Logic
- Maximum attempts: 3
- Backoff strategy: Exponential (1s, 2s, 4s)
- Failed orders are persisted with error message

## 🚢 Deployment

### Using Docker (Recommended)

Create `Dockerfile`:
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
EXPOSE 3000
CMD ["node", "dist/index.js"]
```

### Free Hosting Options

1. **Railway**: Connect GitHub repo, add PostgreSQL and Redis services
2. **Render**: Connect repo, add PostgreSQL and Redis databases
3. **Fly.io**: Deploy with `flyctl launch`

### Environment Variables for Production
Ensure all environment variables are set in your hosting platform's configuration.

## 📊 Monitoring

- Health check: `GET /health`
- Queue stats: `GET /api/queue/stats`
- Order history: Query PostgreSQL `orders` table

## 🐛 Troubleshooting

**Database connection errors:**
- Verify PostgreSQL is running and credentials are correct
- Check database exists: `psql -U postgres -l`

**Redis connection errors:**
- Verify Redis is running: `redis-cli ping`
- Check Redis host and port in `.env`

**Queue not processing:**
- Check Redis connection
- Verify queue worker is running (should start automatically)
- Check queue stats endpoint for errors

## 📝 Logging

The system logs:
- Order creation and status updates
- DEX routing decisions
- Queue job completion/failure
- WebSocket connections

## 🔐 Security Considerations

- Add authentication/authorization middleware
- Validate and sanitize all inputs
- Rate limiting per user/IP
- Encrypt sensitive data
- Use HTTPS in production

## 📚 Tech Stack

- **Runtime**: Node.js + TypeScript
- **Framework**: Fastify (with WebSocket support)
- **Queue**: BullMQ + Redis
- **Database**: PostgreSQL (order history) + Redis (active orders)
- **Testing**: Jest + Supertest

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT

## 🎥 Demo Video

[Link to YouTube video showing:
- Order submission
- WebSocket status updates
- Multiple concurrent orders
- DEX routing decisions in logs]

## 🔗 Links

- **GitHub Repository**: [Your repo URL]
- **API Documentation**: [API docs URL if available]
- **Live Demo**: [Deployed URL]

---

Built with ❤️ for the Eternals Backend Task 2


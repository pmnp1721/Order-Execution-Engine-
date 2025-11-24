# Deployment Guide

## Free Hosting Options

### Option 1: Railway (Recommended)

1. **Sign up** at [railway.app](https://railway.app)
2. **Create new project** from GitHub repo
3. **Add services**:
   - PostgreSQL (automatic setup)
   - Redis (automatic setup)
   - Node.js service (your app)

4. **Configure environment variables**:
   ```
   PORT=3000
   NODE_ENV=production
   POSTGRES_HOST=${{Postgres.PGHOST}}
   POSTGRES_PORT=${{Postgres.PGPORT}}
   POSTGRES_DB=${{Postgres.PGDATABASE}}
   POSTGRES_USER=${{Postgres.PGUSER}}
   POSTGRES_PASSWORD=${{Postgres.PGPASSWORD}}
   REDIS_HOST=${{Redis.REDIS_HOST}}
   REDIS_PORT=${{Redis.REDIS_PORT}}
   REDIS_PASSWORD=${{Redis.REDIS_PASSWORD}}
   QUEUE_CONCURRENCY=10
   QUEUE_RATE_LIMIT=100
   ```

5. **Deploy**: Railway will automatically build and deploy

### Option 2: Render

1. **Sign up** at [render.com](https://render.com)
2. **Create PostgreSQL database**
3. **Create Redis instance**
4. **Create Web Service**:
   - Connect GitHub repo
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
   - Environment: Node

5. **Set environment variables** (from database/Redis settings)

### Option 3: Fly.io

1. **Install flyctl**: `curl -L https://fly.io/install.sh | sh`
2. **Login**: `flyctl auth login`
3. **Create app**: `flyctl launch`
4. **Add PostgreSQL**: `flyctl postgres create`
5. **Add Redis**: `flyctl redis create`
6. **Set secrets**:
   ```bash
   flyctl secrets set POSTGRES_HOST=... POSTGRES_PASSWORD=...
   ```
7. **Deploy**: `flyctl deploy`

## Environment Variables

Required for all platforms:
- `PORT` - Server port (usually auto-set)
- `NODE_ENV=production`
- `POSTGRES_HOST` - Database host
- `POSTGRES_PORT` - Database port
- `POSTGRES_DB` - Database name
- `POSTGRES_USER` - Database user
- `POSTGRES_PASSWORD` - Database password
- `REDIS_HOST` - Redis host
- `REDIS_PORT` - Redis port
- `REDIS_PASSWORD` - Redis password (if required)
- `QUEUE_CONCURRENCY=10`
- `QUEUE_RATE_LIMIT=100`

## Post-Deployment

1. **Verify health**: `curl https://your-app.com/health`
2. **Test API**: Submit a test order
3. **Check logs**: Monitor for errors
4. **Update README**: Add your public URL

## Custom Domain (Optional)

Most platforms support custom domains:
- Railway: Settings → Domains
- Render: Settings → Custom Domain
- Fly.io: `flyctl domains add yourdomain.com`

## Monitoring

- Health endpoint: `/health`
- Queue stats: `/api/queue/stats`
- Platform dashboards for logs and metrics


# Deployment Guide

This document describes how to configure, run, and scale the Distributed Job Scheduler in production.

---

## Environment Variables

Ensure the following variables are configured in your production environment:

### Backend (`backend/.env`)
```ini
# Server Configuration
PORT=4000
NODE_ENV=production

# Database Connection
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/scheduler?schema=public&sslmode=disable"

# Redis Cache Connection
REDIS_URL="redis://localhost:6379"

# Security
JWT_SECRET="generate-a-strong-random-key-64-bytes"
```

### Frontend (`frontend/.env`)
```ini
# Vite API proxy configuration
VITE_API_URL="http://localhost:4000"
```

---

## Infrastructure Setup

### Using Docker Compose
In production, you can deploy PostgreSQL and Redis containers using the provided `docker-compose.yml`:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: scheduler-db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: scheduler
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    container_name: scheduler-cache
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

Start the containers:
```bash
docker-compose up -d
```

---

## Production Builds

### 1. Build and Run the Backend API Server
Build the TypeScript files into the `dist` directory:
```bash
cd backend
npm install
npm run build
```

Start the API server in production mode using a process manager like **PM2**:
```bash
# Install PM2 globally
npm install -g pm2

# Start API server
pm2 start dist/server.js --name "scheduler-api"
```

### 2. Scaling Worker Daemons
You can spin up and scale multiple worker instances to increase task throughput:
```bash
# Start 4 concurrent worker processes
pm2 start dist/worker.js -i 4 --name "scheduler-worker"
```
The database's atomic `SKIP LOCKED` query ensures that these 4 workers can poll the same PostgreSQL queue without duplicate execution or locks.

### 3. Build and Serve the React Frontend
Build the static assets:
```bash
cd ../frontend
npm install
npm run build
```

This generates production assets in the `dist` folder. You can serve them using a reverse proxy like **Nginx**:

```nginx
server {
    listen 80;
    server_name scheduler.yourdomain.com;

    # Static assets directory
    location / {
        root /var/www/scheduler-frontend/dist;
        try_files $uri /index.html;
    }

    # Proxy API requests to backend
    location /api/ {
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

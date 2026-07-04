# Distributed Job Scheduler

A resilient, high-throughput, and production-ready distributed background job scheduling platform. The project is designed with a multi-tenant relational schema and coordinates lock-free queue processing using PostgreSQL row-level locks.

---

## Key Features

- **Relational Multi-Tenancy**: Operations are organized hierarchically: Organizations contain Projects, which host custom queues and background tasks.
- **PostgreSQL-Backed Queue**: Uses atomic queries with `FOR UPDATE SKIP LOCKED` to enable distributed, lock-free parallel execution directly in PostgreSQL without the risk of duplicate job claims.
- **Distributed Worker Daemon**: Independent worker nodes feature active polling, heartbeats, configurable concurrency bounds, and graceful shutdown handlers to re-enqueue interrupted tasks.
- **Comprehensive Lifecycle**: Track task states through `QUEUED`, `SCHEDULED`, `CLAIMED`, `RUNNING`, `COMPLETED`, `FAILED`, and `DEAD_LETTER` transitions.
- **Failures and Retries**: Support for custom backoff configurations (Fixed Delay, Linear Backoff, and Exponential Backoff) with maximum attempt constraints.
- **Reaper and Recovery daemon**: Background sweeper loops detect crashed workers, reclaim orphaned jobs, and route continuously failing tasks to the Dead Letter Queue.
- **Modern React Dashboard**: An administrative portal built with TailwindCSS featuring charts, log streams, worker health stats, and queue controls (pause, resume, and DLQ replay).

---

## Technical Stack

- **Backend**: Node.js, Express, TypeScript, Prisma ORM
- **Database & Cache**: PostgreSQL (Primary queue), Redis (Caching/Sessions)
- **Frontend**: React, Vite, TypeScript, TailwindCSS v4, Recharts, Lucide Icons
- **Testing**: Vitest (Frontend), ts-node-dev (Backend)
- **Containerization**: Docker Compose

---

## Detailed Documentation Directory

For deep dives into specific areas of the system, refer to:
- [ARCHITECTURE.md](file:///d:/Desktop/RA2311003011332_DistributedScheduler/ARCHITECTURE.md): Structural layout and system design.
- [DATABASE_DESIGN.md](file:///d:/Desktop/RA2311003011332_DistributedScheduler/DATABASE_DESIGN.md): Schema blueprints, index patterns, and cascading locks.
- [API.md](file:///d:/Desktop/RA2311003011332_DistributedScheduler/API.md): Consolidated REST endpoints schemas and payloads.
- [DEPLOYMENT.md](file:///d:/Desktop/RA2311003011332_DistributedScheduler/DEPLOYMENT.md): Deployment configurations, production setups, and environment parameters.
- [INTERVIEW_GUIDE.md](file:///d:/Desktop/RA2311003011332_DistributedScheduler/INTERVIEW_GUIDE.md): Structural walkthroughs and engineering Q&A.

---

## Getting Started

### 1. Provision Infrastructure
Start the PostgreSQL and Redis containers using Docker Compose:
```bash
docker-compose up -d
```
*Note: If you do not have Docker installed, you can connect the project to any local or cloud-hosted PostgreSQL and Redis instance by adjusting the connection strings in the `.env` files.*

### 2. Backend Configurations
Navigate to the `backend` directory, set up your environment configurations, and install dependencies:
```bash
cd backend
cp .env.example .env
npm install
```

Generate the Prisma client and execute the database migrations:
```bash
npx prisma generate
npx prisma migrate dev --name init
```

Start the API server in development mode:
```bash
npm run dev
```

In a separate terminal tab, start a background worker instance to process enqueued jobs:
```bash
npm run worker
```

### 3. Frontend Configurations
Navigate to the `frontend` directory, set up your environment variables, and start the development server:
```bash
cd ../frontend
npm install
npm run dev
```

Open your browser to `http://localhost:3000` to interact with the dashboard.

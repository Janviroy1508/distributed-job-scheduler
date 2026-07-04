# System Architecture

This document describes the architectural layout, concurrency models, and worker-scheduler coordination of the Distributed Job Scheduler.

---

## System Overview

The system is built on a decoupled architecture, separating API operations, background scheduling loops, and distributed task workers:

```mermaid
graph TD
    UI[React Dashboard Client] -->|HTTP REST| API[Express API Server]
    API -->|Write/Read| DB[(PostgreSQL Queue)]
    API -->|Cache/Sessions| Cache[(Redis Caching)]
    
    subgraph Execution Engine
        Worker1[Worker Daemon A] -->|Atomic Claim| DB
        Worker2[Worker Daemon B] -->|Atomic Claim| DB
        Scheduler[Scheduler Engine] -->|Reaper/Cron Loops| DB
    end
```

### Components

1. **Express API Server**: Serves REST endpoints for authentication, project settings, queue modifications, and job creation.
2. **PostgreSQL Database**: Acts as the primary transactional state store. Queue ordering, parallel claiming, and concurrency limits are managed at the database level.
3. **Redis Caching**: Used for high-speed cache storage, session handling, and rate-limiting flags.
4. **Distributed Workers**: Detached worker processes that poll PostgreSQL for ready tasks, enforce local concurrency bounds, execute task workloads, and stream progress logs.
5. **Scheduler Engine**: An internal service runner that spawns recurring jobs and runs the Reaper routine to clean up crashed workers.

---

## Layered Directory Layout

```
├── backend/
│   ├── prisma/             # Database schemas and migrations
│   ├── src/
│   │   ├── controllers/    # Express controllers parsing incoming requests
│   │   ├── middleware/     # JWT validation and error handlers
│   │   ├── repositories/   # Raw SQL and Prisma database transactions
│   │   ├── routes/         # Router namespaces mapping REST endpoints
│   │   ├── services/       # Domain business logic and validation routines
│   │   ├── tests/          # Mock-DB unit and integration test suites
│   │   ├── utils/          # Database, logger, and backoff utility configurations
│   │   ├── server.ts       # API Server bootstrapper
│   │   └── worker.ts       # Worker process entry point
├── frontend/
│   ├── src/
│   │   ├── components/     # Skeletons, status badges, and sidebar layouts
│   │   ├── pages/          # Login, overview cards, and control panels
│   │   ├── tests/          # Component mount and authentication flow tests
│   │   ├── utils/          # Axios wrappers and logger configurations
│   │   └── App.tsx         # Root state-based router
```

---

## Concurrency and Atomic Claiming Model

To coordinate parallel processing across multiple worker processes without double-allocating tasks, claiming operations are handled using PostgreSQL row-level locks:

```mermaid
sequenceDiagram
    participant Worker as Worker Daemon
    participant DB as PostgreSQL Queue
    
    rect rgb(240, 240, 245)
        Note over Worker, DB: Job Claim Loop (Atomic Transaction)
        Worker->>DB: UPDATE jobs SET status = CLAIMED ... WHERE id = (SELECT id FROM jobs WHERE ... FOR UPDATE SKIP LOCKED)
        alt Job Available
            DB-->>Worker: Return Job Row (200 OK)
            Note over Worker: Execute simulated workload
        else No Jobs / Queue Paused
            DB-->>Worker: Return NULL (0 rows updated)
            Note over Worker: Sleep for 1000ms
        end
    end
```

### The SKIP LOCKED Query
```sql
UPDATE "jobs"
SET "status" = 'CLAIMED', "claimed_by_worker_id" = $1, "claimed_at" = NOW()
WHERE "id" = (
  SELECT j."id"
  FROM "jobs" j
  JOIN "queues" q ON j."queue_id" = q."id"
  WHERE j."status" IN ('QUEUED', 'SCHEDULED')
    AND (j."run_at" IS NULL OR j."run_at" <= NOW())
    AND q."is_paused" = FALSE
    AND (
      SELECT COUNT(*)
      FROM "jobs" r
      WHERE r."queue_id" = j."queue_id"
        AND r."status" IN ('CLAIMED', 'RUNNING')
    ) < q."concurrency_limit"
  ORDER BY q."priority" DESC, j."priority" DESC, j."created_at" ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED
)
RETURNING *;
```
1. **Filtering**: Ready tasks matching active (non-paused) queues are identified.
2. **Queue Concurrency Check**: Evaluates active jobs against the queue's `concurrencyLimit`.
3. **Ordering**: Prioritizes jobs based on queue priority, job priority, and creation order.
4. **Locking**: Locks the selected job row. Any other worker running the query will skip this row, preventing double-processing.

---

## Heartbeats and Reaper Recovery Flow

To handle unexpected worker crashes (e.g. OOM errors, hardware failures), a heartbeat mechanism coordinates with a Reaper daemon:

1. **Heartbeat Emission**: Workers send heartbeats every 5 seconds, updating their `lastSeenAt` timestamp and logging OS resource metrics (CPU and Memory).
2. **Task Progress Updates**: Workers update `lastHeartbeatAt` for all their active jobs during the heartbeat cycle.
3. **Reaper Sweeper**: Every 10 seconds, the Reaper runs a database sweep:
   - Workers inactive for more than 15 seconds are flagged as `INACTIVE`.
   - Jobs that have missed heartbeats for over 15 seconds are flagged as orphaned.
   - Orphans with remaining retry attempts are returned to the queue (applying the queue's retry backoff).
   - Orphans that have exceeded their maximum attempts are moved to the **Dead Letter Queue (DLQ)**.

# Distributed Worker Service & Execution Engine

This document details the worker daemon registry, atomic task claiming, backoff math, and orphan recovery.

---

## 1. Worker Lifecycle and Configuration

Each worker runs as a detached process and coordinates state changes using the database:
- **Startup Registration**: When bootstrapped, the worker inserts a record into the `workers` table, mapping its UUID, custom name, and concurrency limit.
- **Diagnostics Heartbeat**: Active workers emit heartbeats every 5 seconds, updating `lastSeenAt` and logging system metrics (CPU load, active memory bytes, thread load) inside `worker_heartbeats`.
- **Offline Shutdown**: Receives `SIGTERM`/`SIGINT`, drains running tasks (up to 10 seconds), marks itself `INACTIVE`, and terminates.

### CLI Execution
Start a worker node using:
```bash
# Start with environment parameters
WORKER_NAME=worker-alpha WORKER_CONCURRENCY=10 npm run worker
```

---

## 2. Job Execution & Atomic Claiming

Distributed workers poll the PostgreSQL database to claim jobs. To prevent two workers from claiming the same job, the claiming query uses row-level locking:

### PostgreSQL Claiming Query
```sql
UPDATE "jobs"
SET 
  "status" = 'CLAIMED',
  "claimed_by_worker_id" = $1::uuid,
  "claimed_at" = NOW(),
  "last_heartbeat_at" = NOW(),
  "attempts_count" = "attempts_count" + 1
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
- **`FOR UPDATE`**: Locks the selected job row in the database.
- **`SKIP LOCKED`**: If a row is already locked by Worker A, Worker B skips it immediately instead of waiting, preventing blocking.
- **Concurrency Limit Guard**: The subquery ensures that the currently running jobs in a queue do not exceed the queue's `concurrencyLimit`.

---

## 3. Failures, Retries, and the Dead Letter Queue (DLQ)

If a task fails during execution, the worker routes it based on retry thresholds:

### A. Backoff Delay Calculation
If `attempts_count < max_attempts`, the next run timestamp is computed using the queue's `RetryPolicy`:
- **Fixed Delay**: `baseDelayMs` (constant wait).
- **Linear Backoff**: `baseDelayMs * attempt` (proportional delay).
- **Exponential Backoff**: `baseDelayMs * (factor ^ (attempt - 1))` (compound delay).
- **Delay Ceiling**: Capped at `maxDelayMs` to avoid excessive delays.

### B. DLQ Promotion
If `attempts_count >= max_attempts`, the job status transitions to `FAILED` and an entry is inserted into the `dead_letter_queue` table detailing the error trace, final attempts count, and payload.

---

## 4. Reaper Service (Orphan Recovery)

The API coordinator runs the Reaper process every 10 seconds to recover from worker node crashes (such as OOM errors or connection cuts):
- **Dead Worker Detection**: Checks for workers with `lastSeenAt < NOW() - 15 seconds` and flags them `INACTIVE`.
- **Orphan Reclamation**: Checks for jobs in `CLAIMED`/`RUNNING` states that have missed their heartbeat update threshold (`lastHeartbeatAt < NOW() - 15 seconds`).
- **Rescheduling**: Orphans are re-queued (if attempts remain) or moved to the Dead Letter Queue.

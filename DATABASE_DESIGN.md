# Database Design

This document details the relational database design for the Distributed Job Scheduler using Prisma and PostgreSQL.

---

## 1. Schema Architecture & Design Choices

The scheduler manages multiple tenants, priorities, workers, and history. To support this, we use a normalized relational schema built in **PostgreSQL**.

### Entity-Relationship Summary
- **Multi-Tenancy**: An `Organization` contains multiple `User`s and `Project`s.
- **Queue Layout**: A `Project` can host multiple `Queue`s. Each `Queue` defines execution parameters like `priority`, `concurrencyLimit`, and is linked to a `RetryPolicy`.
- **Execution & Jobs**: A `Queue` processes multiple `Job`s. Each `Job` can trigger a series of `JobExecution` logs, representing individual retry attempts. A `Job` can also optionally belong to a `Batch`.
- **Workers**: `Worker` nodes poll the database, claim jobs, and write execution histories. Workers periodically emit diagnostic heartbeats logged in `WorkerHeartbeat`.
- **Error Tracking (DLQ)**: Once a `Job` exceeds its maximum attempts, it is decoupled from the active polling cycle and marked as a permanent failure inside the `DeadLetterQueue`.

---

## 2. Relational Rules, Constraints, and Keys

### Primary Keys (PKs)
- **Choice**: **UUID v4** (stored as `@db.Uuid` in Prisma / `UUID` in PostgreSQL).
- **Rationale**: Prevents ID enumeration attacks. UUIDs are also a standard for distributed environments where primary keys might be generated on the worker or client side without relying on central database auto-increments.

### Foreign Keys (FKs) & Cascade Rules

| Dependent Table | Column | Referencing Table | Cascade / Delete Behavior | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `User` | `organization_id` | `Organization` | `ON DELETE CASCADE` | Deleting an organization removes all associated users. |
| `Project` | `organization_id` | `Organization` | `ON DELETE CASCADE` | Deleting an organization cleans up all child projects. |
| `Queue` | `project_id` | `Project` | `ON DELETE CASCADE` | Deleting a project cleans up its job queues. |
| `Queue` | `retry_policy_id` | `RetryPolicy` | `ON DELETE RESTRICT` | A retry policy cannot be deleted if active queues depend on it. |
| `Batch` | `project_id` | `Project` | `ON DELETE CASCADE` | Deleting a project cleans up its batch configurations. |
| `Job` | `queue_id` | `Queue` | `ON DELETE CASCADE` | Deleting a queue cleans up all of its jobs. |
| `Job` | `batch_id` | `Batch` | `ON DELETE SET NULL` | If a batch metadata object is deleted, its individual jobs are preserved but detached. |
| `Job` | `claimed_by_worker_id`| `Worker` | `ON DELETE SET NULL` | If a worker process record is deleted, the job is not deleted but rather marked unassigned. |
| `JobExecution` | `job_id` | `Job` | `ON DELETE CASCADE` | Deleting a job deletes its retry attempts history logs. |
| `JobExecution` | `worker_id` | `Worker` | `ON DELETE CASCADE` | Cleanup execution traces if a worker node record is scrubbed. |
| `WorkerHeartbeat` | `worker_id`| `Worker` | `ON DELETE CASCADE` | Heartbeat records are removed if the associated worker is deleted. |
| `JobLog` | `job_execution_id` | `JobExecution` | `ON DELETE CASCADE` | Console logs from a specific run are deleted if that attempt is cleaned up. |
| `ScheduledJob` | `project_id` | `Project` | `ON DELETE CASCADE` | Recurring templates are deleted if the project is deleted. |
| `DeadLetterQueue`| `job_id` | `Job` | `ON DELETE CASCADE` | Cleaning up a job cleans up its DLQ record. |

---

## 3. Indexing & Optimization Strategy

To handle high-throughput polling and fast updates under heavy concurrency, custom indexes are implemented:

1. **Job Claiming Index**:
   ```sql
   CREATE INDEX "jobs_status_run_at_queue_id_priority_idx" ON "jobs"("status", "run_at", "queue_id", "priority");
   ```
   - **Purpose**: Workers query `status = 'QUEUED' AND run_at <= NOW() ORDER BY priority DESC`. This composite index enables PostgreSQL to locate ready-to-run jobs in logarithmic time ($O(\log N)$) instead of performing expensive full-table scans.

2. **Metrics & Queue Monitoring Index**:
   ```sql
   CREATE INDEX "jobs_queue_id_status_idx" ON "jobs"("queue_id", "status");
   ```
   - **Purpose**: Powers the dashboard's queue metrics view (e.g., calculating counts of `QUEUED`, `RUNNING`, or `FAILED` jobs per queue) without scanning the entire job database.

3. **Worker Health Status Index**:
   ```sql
   CREATE INDEX "workers_last_seen_at_status_idx" ON "workers"("last_seen_at", "status");
   ```
   - **Purpose**: The background reaper routine checks for dead workers: `status = 'ACTIVE' AND last_seen_at < NOW() - 15s`. This index prevents the reaper from locking or scanning the entire `workers` table.

4. **Heartbeat Audit Index**:
   ```sql
   CREATE INDEX "worker_heartbeats_worker_id_timestamp_idx" ON "worker_heartbeats"("worker_id", "timestamp");
   ```
   - **Purpose**: Fetches historical cpu/memory load data for a specific worker over time.

---

## 4. Performance & Concurrency Considerations

### Atomic Job Claiming (PostgreSQL SKIP LOCKED)
Traditional job locking uses `SELECT FOR UPDATE` which causes concurrent workers polling the same queue to block each other.
We resolve this by combining `FOR UPDATE` with `SKIP LOCKED`:
- **Locking Style**: Row-level locking.
- **Skipping locks**: When Worker A locks Job 1, Worker B queries the same table and immediately skips Job 1, locking Job 2.
- **Result**: True lock-free queue operations across multiple worker daemons without the overhead of external locking servers (like Redis/Redlock).

### Write-Ahead Log (WAL) mode
PostgreSQL should be configured with WAL mode enabled to allow high-throughput writes (inserting job logs, executing state updates) to run concurrently with read queries from workers.

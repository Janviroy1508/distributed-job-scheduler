# Developer Interview Guide

This guide describes the core engineering decisions, implementation details, and trade-offs of the Distributed Job Scheduler.

---

## 1. Why use PostgreSQL instead of Redis (BullMQ) or RabbitMQ as the primary queue?

### Trade-Offs
- **Redis (BullMQ)**: Fast and in-memory, but lacks ACID transaction compliance. Complex multi-table filters, relational foreign-key schemas, and custom tenant audits require complex scripting or secondary data syncing.
- **RabbitMQ**: Excellent for message routing, but lacks relational integrity and indexing queries. Re-querying, searching payload contents, or updating job states in-flight is difficult.

### Benefits of PostgreSQL
- **ACID Transactions**: Guaranteeing that job creations, state changes, and batch progress increments succeed or fail together.
- **Relational Integrity**: Enforces multi-tenant ownership. A job cannot belong to a deleted project, and a project cannot belong to a foreign organization.
- **Low Operational Overhead**: Simplifies production architecture by using PostgreSQL for both regular application data and queue scheduling.

---

## 2. Explain how `FOR UPDATE SKIP LOCKED` works and why it prevents race conditions.

When multiple workers query the database simultaneously:
- **`FOR UPDATE`**: Instructs PostgreSQL to lock the selected rows, preventing other transactions from writing to or locking them.
- **`SKIP LOCKED`**: If Worker A has already locked Job 1, Worker B skips it immediately instead of waiting for the lock to release.
- **Result**: Workers process separate items in parallel without blocking, enabling true lock-free queues in PostgreSQL.

---

## 3. How do you enforce queue concurrency limits in a distributed environment?

Enforcing queue concurrency limits (e.g., ensuring a queue runs at most 5 jobs simultaneously across all workers) is achieved directly inside the atomic claim SQL query:

```sql
AND (
  SELECT COUNT(*)
  FROM "jobs" r
  WHERE r."queue_id" = j."queue_id"
    AND r."status" IN ('CLAIMED', 'RUNNING')
) < q."concurrency_limit"
```
Before claiming a job, the query checks how many jobs are currently in a `CLAIMED` or `RUNNING` state for that specific queue. If this count is equal to or greater than the queue's `concurrencyLimit`, the query skips all jobs in that queue, ensuring that limits are respected across all worker nodes.

---

## 4. How are crashed workers and lost tasks recovered?

If a worker node crashes (e.g., due to an out-of-memory error or server termination):
- **Worker Heartbeats**: Active workers send heartbeats every 5 seconds, updating their `lastSeenAt` timestamp.
- **Orphan Sweeper (Reaper)**: The API server runs a background sweep every 10 seconds.
- **Worker Recovery**: Workers that have not sent heartbeats for over 15 seconds are flagged as `INACTIVE`.
- **Job Recovery**: Jobs in a `CLAIMED` or `RUNNING` state that have missed their heartbeat for over 15 seconds are considered orphaned. The Reaper resets these jobs back to `QUEUED` (or routes them to the DLQ if their maximum attempts are exceeded).

---

## 5. How are the different retry policies calculated?

Failed jobs are rescheduled based on the queue's `RetryPolicy` configuration using three backoff calculations:
- **Fixed Delay**: Rescheduled at `Date.now() + baseDelayMs`.
- **Linear Backoff**: Delay increases proportionally with each attempt: `baseDelayMs * attempt`.
- **Exponential Backoff**: Delay scales exponentially: `baseDelayMs * (factor ^ (attempt - 1))`.
- **Delay Cap**: Rescheduling delays are capped at `maxDelayMs` to prevent excessively long scheduling windows.

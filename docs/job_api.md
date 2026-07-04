# Job Management API Documentation

This document outlines the REST API endpoints, DTO schemas, and lifecycle operations for Job Management.

---

## 1. Context & Scoping Rules

All job operations are locked to the caller's multi-tenant organization.
- **Queue/Project Ownership**: When enqueuing, listing, updating, or cancelling jobs, the service audits that the referenced `Queue` or `Project` is owned by the user's active `Organization`. Attempting to access cross-tenant jobs returns a `403 Forbidden` response.
- **Header Token**:
```http
Authorization: Bearer <token>
```

---

## 2. Job Endpoints (`/api/jobs`)

### A. Enqueue Standard Job (`POST /api/jobs`)
Enqueue a job for execution. Supports immediate, delayed, and scheduled executions.
- **Request Body (JSON)**:
  - `queueId` (string, UUID, required): Target execution channel.
  - `payload` (JSON object, required): Task arguments (e.g. `{ "taskName": "Email Delivery", "recipient": "user@test.com" }`).
  - `priority` (number, optional, default: 1): Priority override (1-100).
  - `maxAttempts` (number, optional, default: 3): Max execution retry count.
  - `delayMs` (number, optional): Milliseconds to delay execution.
  - `runAt` (string, ISO datetime, optional): Future date/time to execute task.
> **Note**: Only one of `delayMs` or `runAt` can be specified. If neither is provided, the job runs immediately.

- **Response (`201 Created`)**:
```json
{
  "job": {
    "id": "c7a8b9c0-d1e2-3f4a-5b6c-7d8e9f0a1b2c",
    "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "status": "QUEUED",
    "payload": {
      "taskName": "Email Delivery",
      "recipient": "user@test.com"
    },
    "priority": 1,
    "runAt": "2026-07-04T11:47:00.000Z",
    "attemptsCount": 0,
    "maxAttempts": 3,
    "claimedByWorkerId": null,
    "claimedAt": null,
    "lastHeartbeatAt": null,
    "completedAt": null,
    "failedAt": null,
    "createdAt": "2026-07-04T11:47:00.000Z",
    "updatedAt": "2026-07-04T11:47:00.000Z"
  }
}
```

---

### B. Enqueue Transactional Batch (`POST /api/jobs/batch`)
Enqueue multiple jobs inside a single database transaction. All jobs are linked to a single `Batch` coordinator.
- **Request Body (JSON)**:
  - `name` (string, required): Batch name.
  - `projectId` (string, UUID, required): Parent project ID.
  - `jobs` (array, required): Array of job configurations. Each job contains:
    - `queueId`, `payload`, `priority` (optional), `maxAttempts` (optional), `delayMs`/`runAt` (optional).
- **Response (`201 Created`)**:
```json
{
  "batch": {
    "id": "e4f5a6b7-c8d9-0e1f-2a3b-4c5d6e7f8a9b",
    "name": "Weekly Dispatch Batch",
    "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "status": "PENDING",
    "totalJobs": 2,
    "completedJobs": 0,
    "failedJobs": 0,
    "createdAt": "2026-07-04T11:47:00.000Z",
    "updatedAt": "2026-07-04T11:47:00.000Z"
  },
  "jobs": [
    {
      "id": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
      "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
      "status": "QUEUED",
      "payload": { "taskName": "Email Delivery", "recipient": "user-a@test.com" },
      "batchId": "e4f5a6b7-c8d9-0e1f-2a3b-4c5d6e7f8a9b"
    },
    {
      "id": "d6c5b4a3-2f1e-0d9c-8b7a-6f5e4d3c2b1a",
      "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
      "status": "QUEUED",
      "payload": { "taskName": "Email Delivery", "recipient": "user-b@test.com" },
      "batchId": "e4f5a6b7-c8d9-0e1f-2a3b-4c5d6e7f8a9b"
    }
  ]
}
```

---

### C. Create Recurring Cron Job (`POST /api/jobs/recurring`)
Register a recurring cron template to automatically spawn jobs on schedules.
- **Request Body (JSON)**:
  - `name` (string, required): Cron template name.
  - `projectId` (string, UUID, required): Parent project ID.
  - `queueId` (string, UUID, required): Target queue ID.
  - `cronExpression` (string, required): Standard 5-field cron string (e.g. `*/10 * * * *`).
  - `payload` (JSON object, required): Task arguments payload.
  - `maxAttempts` (number, optional, default: 3): Max execution retries.
- **Response (`201 Created`)**:
```json
{
  "scheduledJob": {
    "id": "f5e4d3c2-b1a0-9e8d-7c6b-5a4f3e2d1c0b",
    "name": "Hourly Sync Scheduler",
    "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "cronExpression": "*/10 * * * *",
    "payload": { "taskName": "API Request", "webhookUrl": "https://api.test.com/sync" },
    "maxAttempts": 3,
    "isActive": true,
    "nextRunAt": "2026-07-04T11:50:00.000Z",
    "createdAt": "2026-07-04T11:47:00.000Z",
    "updatedAt": "2026-07-04T11:47:00.000Z"
  }
}
```

---

### D. List & Search Tenant Jobs (`GET /api/jobs`)
Retrieve a paginated list of jobs.
- **Query Parameters**:
  - `projectId` (string, UUID, optional): Filter by project.
  - `queueId` (string, UUID, optional): Filter by queue.
  - `status` (string, optional): Filter by status (`QUEUED`, `SCHEDULED`, `CLAIMED`, `RUNNING`, `COMPLETED`, `FAILED`, `CANCELLED`).
  - `search` (string, optional): Keyword matches on `payload.taskName` or `payload.details` values.
  - `skip` (number, optional, default: 0): Offset index.
  - `limit` (number, optional, default: 10): Page size.
- **Response (`200 OK`)**:
```json
{
  "jobs": [ ... ],
  "count": 1
}
```

---

### E. Get Job Details (`GET /api/jobs/:id`)
Get detailed status, timestamps, attempts, and historical execution attempts.
- **Response (`200 OK`)**:
```json
{
  "job": {
    "id": "c7a8b9c0-d1e2-3f4a-5b6c-7d8e9f0a1b2c",
    "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "status": "QUEUED",
    "payload": { "taskName": "Email Delivery", "recipient": "user@test.com" },
    "priority": 1,
    "attemptsCount": 0,
    "executions": []
  }
}
```

---

### F. Update Job Parameters (`PUT /api/jobs/:id`)
Modify priority or reschedule timing parameters before execution runs.
- **Constraint**: Only jobs in `QUEUED` or `SCHEDULED` status can be modified.
- **Request Body (JSON)**:
  - `priority` (number, optional): Priority (1-100).
  - `payload` (JSON object, optional): Updated payload.
  - `runAt` (string, ISO datetime, optional): Future date/time to reschedule execution.
- **Response (`200 OK`)**:
```json
{
  "job": { ... }
}
```

---

### G. Cancel Job (`POST /api/jobs/:id/cancel`)
Cancel a pending task.
- **Constraint**: Only jobs in `QUEUED` or `SCHEDULED` status can be cancelled.
- **Response (`200 OK`)**:
```json
{
  "job": {
    "id": "c7a8b9c0-d1e2-3f4a-5b6c-7d8e9f0a1b2c",
    "status": "CANCELLED",
    "completedAt": null
  },
  "message": "Job cancelled successfully"
}
```

---

### H. Seed Mock Jobs (`POST /api/jobs/seed`)
Seed 4 mock task types: Email Delivery, API Request, Image Processing, and Report Generation.
- **Query Parameters**:
  - `projectId` (string, UUID, required): Project to seed under.
- **Response (`201 Created`)**:
```json
{
  "message": "Demo jobs seeded successfully",
  "seededCount": 4,
  "jobs": [
    { "id": "uuid-1", "type": "Email Delivery", "status": "QUEUED" },
    { "id": "uuid-2", "type": "API Request", "status": "QUEUED" },
    { "id": "uuid-3", "type": "Image Processing", "status": "QUEUED" },
    { "id": "uuid-4", "type": "Report Generation", "status": "QUEUED" }
  ]
}
```

# Queue Management API Documentation

This document outlines the REST API endpoints, configurations, and payload schemas for Queue Management.

---

## 1. Authentication & Ownership Verification

All queue operations are scoped under organizations and projects:
- **Project Ownership**: When adding or querying queues, the API verifies that the parent `Project` is owned by the user's active `Organization`. Accessing queues outside the caller's tenant boundary yields a `403 Forbidden` response.
- **Header Token**:
```http
Authorization: Bearer <jwt-token>
```

---

## 2. Queue Endpoints (`/api/queues`)

### A. Create Queue (`POST /api/queues`)
Create a new queue inside a project.
- **Request Body (JSON)**:
  - `name` (string, required): Queue name (1-100 characters, unique per project).
  - `projectId` (string, UUID, required): ID of parent project.
  - `priority` (number, optional, default: 1): Global priority (1-100). Higher runs first.
  - `concurrencyLimit` (number, optional, default: 5): Maximum jobs this queue executes in parallel (1-1000).
  - `retryPolicyId` (string, UUID, optional): Links to a custom retry policy. Defaults to the system exponential backoff policy.
- **Response (`201 Created`)**:
```json
{
  "queue": {
    "id": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "name": "Heavy Processing Queue",
    "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "priority": 5,
    "concurrencyLimit": 10,
    "isPaused": false,
    "retryPolicyId": "d5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
    "createdAt": "2026-07-04T11:44:00.000Z",
    "updatedAt": "2026-07-04T11:44:00.000Z"
  }
}
```

---

### B. List Project Queues (`GET /api/queues`)
Retrieve all queues within a project workspace.
- **Query Parameters**:
  - `projectId` (string, UUID, required): Scopes the listing query.
  - `skip` (number, optional, default: 0): Offset index.
  - `limit` (number, optional, default: 10): Page size.
- **Response (`200 OK`)**:
```json
{
  "queues": [
    {
      "id": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
      "name": "Heavy Processing Queue",
      "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
      "priority": 5,
      "concurrencyLimit": 10,
      "isPaused": false,
      "retryPolicyId": "d5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
      "createdAt": "2026-07-04T11:44:00.000Z",
      "updatedAt": "2026-07-04T11:44:00.000Z"
    }
  ],
  "count": 1
}
```

---

### C. Get Queue Details (`GET /api/queues/:id`)
Retrieve configuration and parent project details.
- **Response (`200 OK`)**:
```json
{
  "queue": {
    "id": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "name": "Heavy Processing Queue",
    "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "priority": 5,
    "concurrencyLimit": 10,
    "isPaused": false,
    "retryPolicyId": "d5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
    "createdAt": "2026-07-04T11:44:00.000Z",
    "updatedAt": "2026-07-04T11:44:00.000Z",
    "project": {
      "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
      "name": "Production Cron Jobs",
      "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c"
    }
  }
}
```

---

### D. Update Configuration / Pause / Resume (`PUT /api/queues/:id`)
Modify queue runtime configuration or toggle active polling states.
- **Request Body (JSON)**:
  - `name` (string, optional): New queue name.
  - `priority` (number, optional): Global priority (1-100).
  - `concurrencyLimit` (number, optional): Max parallel running jobs.
  - `retryPolicyId` (string, UUID, optional): Associate another retry policy.
  - `isPaused` (boolean, optional): Toggle execution state (`true` pauses worker polling).
- **Response (`200 OK`)**:
```json
{
  "queue": {
    "id": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "name": "Heavy Processing Queue",
    "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "priority": 5,
    "concurrencyLimit": 10,
    "isPaused": true,
    "retryPolicyId": "d5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b",
    "createdAt": "2026-07-04T11:44:00.000Z",
    "updatedAt": "2026-07-04T11:44:29.000Z"
  }
}
```

---

### E. Delete Queue (`DELETE /api/queues/:id`)
Scrub a queue definition and clear any jobs.
- **Response (`200 OK`)**:
```json
{
  "message": "Queue deleted successfully"
}
```

---

### F. Queue Statistics (`GET /api/queues/:id/stats`)
Aggregate job logs and execution lists to calculate current throughput load.
- **Response (`200 OK`)**:
```json
{
  "statistics": {
    "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "jobStatusCounts": {
      "QUEUED": 10,
      "SCHEDULED": 2,
      "CLAIMED": 0,
      "RUNNING": 5,
      "COMPLETED": 85,
      "FAILED": 3,
      "CANCELLED": 0
    },
    "totalJobs": 105,
    "successRate": 0.8095,
    "failureRate": 0.0285
  }
}
```

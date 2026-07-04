# REST API Reference

This document provides a consolidated reference for all REST API endpoints.

---

## 1. Global Specifications

### Authentication Header
All protected endpoints require a JWT bearer token:
```http
Authorization: Bearer <jwt-token>
```

### Error Responses Envelope
All endpoints use a unified error response schema for validation failures and runtime errors:
```json
{
  "message": "Error details or validation message",
  "details": [
    {
      "message": "Specific field error description",
      "path": ["fieldName"]
    }
  ]
}
```

---

## 2. Endpoints Directory

### Authentication (`/api/auth`)

#### A. User Registration (`POST /api/auth/register`)
Create a new user account. Can optionally create a new organization or join an existing one.
- **Request Body (JSON)**:
  - `email` (string, required)
  - `password` (string, required)
  - `firstName` (string, required)
  - `lastName` (string, required)
  - `organizationName` (string, optional) - Required to create a new organization.
  - `organizationId` (string, UUID, optional) - Required to join an existing organization.
- **Response (`201 Created`)**:
```json
{
  "token": "eyJhbGciOi...",
  "user": {
    "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "email": "user@test.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "ADMIN",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c"
  }
}
```

#### B. User Login (`POST /api/auth/login`)
Authenticate user credentials and issue a JWT token.
- **Request Body (JSON)**:
  - `email` (string, required)
  - `password` (string, required)
- **Response (`200 OK`)**:
```json
{
  "token": "eyJhbGciOi...",
  "user": { ... }
}
```

---

### Organizations (`/api/organizations`)

#### A. List Organizations (`GET /api/organizations`)
Retrieve all organizations in the system (available only to system ADMINs).
- **Response (`200 OK`)**:
```json
{
  "organizations": [
    {
      "id": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
      "name": "Acme Job Runners",
      "createdAt": "2026-07-04T12:00:00.000Z"
    }
  ],
  "count": 1
}
```

#### B. Get Organization (`GET /api/organizations/:id`)
Retrieve profile details for a specific organization.
- **Response (`200 OK`)**:
```json
{
  "organization": {
    "id": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "name": "Acme Job Runners"
  }
}
```

#### C. Rename Organization (`PUT /api/organizations/:id`)
Modify organization name (restricted to ADMIN roles).
- **Request Body (JSON)**:
  - `name` (string, required)
- **Response (`200 OK`)**:
```json
{
  "organization": { ... }
}
```

---

### Projects (`/api/projects`)

#### A. Create Project Workspace (`POST /api/projects`)
Create a new project workspace under the user's active organization.
- **Request Body (JSON)**:
  - `name` (string, required): Project name.
- **Response (`201 Created`)**:
```json
{
  "project": {
    "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "name": "Production Cron Jobs",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "createdAt": "2026-07-04T12:00:00.000Z"
  }
}
```

#### B. List Projects (`GET /api/projects`)
List all projects belonging to the user's organization.
- **Response (`200 OK`)**:
```json
{
  "projects": [ ... ],
  "count": 1
}
```

---

### Queues (`/api/queues`)

#### A. Create Queue (`POST /api/queues`)
Provision a new queue under a project workspace.
- **Request Body (JSON)**:
  - `name` (string, required): Queue name (unique per project).
  - `projectId` (string, UUID, required): Parent project ID.
  - `priority` (number, optional, default: 1): Global priority (1-100).
  - `concurrencyLimit` (number, optional, default: 5): Max parallel running jobs.
- **Response (`201 Created`)**:
```json
{
  "queue": {
    "id": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "name": "Heavy Computes",
    "projectId": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "priority": 5,
    "concurrencyLimit": 10,
    "isPaused": false,
    "retryPolicyId": "d5f6a7b8-c9d0-4e1f-2a3b-4c5d6e7f8a9b"
  }
}
```

#### B. Pause/Resume Queue (`PUT /api/queues/:id`)
Modify configuration parameters or toggle the active polling state of a queue.
- **Request Body (JSON)**:
  - `isPaused` (boolean, optional): Toggle execution state.
  - `priority` (number, optional): Adjust queue priority.
  - `concurrencyLimit` (number, optional): Adjust concurrent worker bounds.
- **Response (`200 OK`)**:
```json
{
  "queue": { ... }
}
```

---

### Jobs (`/api/jobs`)

#### A. Enqueue Job (`POST /api/jobs`)
Enqueue a job. Supports immediate, delayed, or scheduled runs.
- **Request Body (JSON)**:
  - `queueId` (string, UUID, required): Target queue.
  - `payload` (JSON object, required): Task payload.
  - `priority` (number, optional, default: 1): Job priority override.
  - `maxAttempts` (number, optional, default: 3): Execution retry limit.
  - `delayMs` (number, optional): Wait time in milliseconds before execution.
  - `runAt` (string, ISO DateTime, optional): Future date/time to execute.
- **Response (`201 Created`)**:
```json
{
  "job": {
    "id": "c7a8b9c0-d1e2-3f4a-5b6c-7d8e9f0a1b2c",
    "queueId": "b3f02e6e-c5d6-4e0d-b8c1-1234567890ab",
    "status": "QUEUED",
    "payload": { "taskName": "Email Delivery", "recipient": "hello@test.com" }
  }
}
```

#### B. Search & Filter Jobs (`GET /api/jobs`)
Retrieve a paginated, filtered list of jobs.
- **Query Parameters**:
  - `projectId`, `queueId`, `status` (optional)
  - `search` (string, optional): Matches payload keywords.
  - `skip` (number, default: 0)
  - `limit` (number, default: 10)
- **Response (`200 OK`)**:
```json
{
  "jobs": [ ... ],
  "count": 1
}
```

---

### Dead Letter Queue (`/api/dlq`)

#### A. List DLQ Items (`GET /api/dlq`)
List all permanently failed jobs in the organization.
- **Response (`200 OK`)**:
```json
{
  "dlqItems": [
    {
      "id": "item-uuid",
      "jobId": "job-uuid",
      "errorMessage": "Network timeout: HTTP 504 Gateway Timeout",
      "attemptsCount": 3,
      "createdAt": "2026-07-04T12:00:00.000Z",
      "queue": { "name": "API Webhooks" }
    }
  ],
  "count": 1
}
```

#### B. Replay DLQ Job (`POST /api/dlq/:id/replay`)
Re-schedule a dead job for execution, resetting its attempt counter back to 0.
- **Response (`200 OK`)**:
```json
{
  "message": "Job replayed and scheduled successfully"
}
```

#### C. Discard DLQ Job (`DELETE /api/dlq/:id`)
Permanently discard a dead job from the DLQ.
- **Response (`200 OK`)**:
```json
{
  "message": "DLQ item deleted successfully"
}
```

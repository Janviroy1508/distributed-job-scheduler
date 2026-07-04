# Organizations & Projects API Documentation

This document outlines the REST API endpoints, authorization checks, and payload schemas for Organizations and Projects.

---

## 1. Authentication & Scoping Context

All endpoints require JWT authorization in the header:
```http
Authorization: Bearer <token>
```
- **Tenant Isolation**: A user belongs to one organization. Requests are strictly scoped. Projects can only be created, listed, updated, or deleted if they belong to the user's active organization. Accessing resources outside the tenant organization returns a `403 Forbidden` response.
- **Admin Constraints**: Only users with the `ADMIN` role can update or delete organizations. `MEMBER` users can only query their own organization details.

---

## 2. Organization Endpoints (`/api/organizations`)

### A. Get Current Organization (`GET /api/organizations/:id`)
Retrieve profile details for the user's home organization.
- **Authorization**: User must belong to the organization.
- **Response (`200 OK`)**:
```json
{
  "organization": {
    "id": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "name": "Acme Job Runners",
    "createdAt": "2026-07-04T11:00:00.000Z",
    "updatedAt": "2026-07-04T11:30:00.000Z"
  }
}
```

### B. Update Organization Name (`PUT /api/organizations/:id`)
Rename the organization.
- **Authorization**: ADMIN only + User must belong to the organization.
- **Request Body (JSON)**:
  - `name` (string, required): New name (1-100 characters).
- **Response (`200 OK`)**:
```json
{
  "organization": {
    "id": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "name": "Acme Global Runners",
    "createdAt": "2026-07-04T11:00:00.000Z",
    "updatedAt": "2026-07-04T11:37:00.000Z"
  }
}
```

### C. Delete Organization (`DELETE /api/organizations/:id`)
Delete the organization and all cascade-related projects and configurations.
- **Authorization**: ADMIN only + User must belong to the organization.
- **Response (`200 OK`)**:
```json
{
  "message": "Organization deleted successfully"
}
```

### D. List Organizations (`GET /api/organizations`)
Retrieve all organizations (System admin directory listing).
- **Authorization**: ADMIN only.
- **Query Parameters**:
  - `skip` (number, optional, default: 0): Offset index.
  - `limit` (number, optional, default: 10): Page size.
- **Response (`200 OK`)**:
```json
{
  "organizations": [
    {
      "id": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
      "name": "Acme Global Runners",
      "createdAt": "2026-07-04T11:00:00.000Z",
      "updatedAt": "2026-07-04T11:37:00.000Z"
    }
  ],
  "count": 1
}
```

---

## 3. Project Endpoints (`/api/projects`)

All project endpoints are locked to the caller's organizational scope.

### A. Create Project (`POST /api/projects`)
Provision a new workspace.
- **Request Body (JSON)**:
  - `name` (string, required): Project name (1-100 characters).
- **Response (`201 Created`)**:
```json
{
  "project": {
    "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "name": "Production Cron Jobs",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "createdAt": "2026-07-04T11:37:00.000Z",
    "updatedAt": "2026-07-04T11:37:00.000Z"
  }
}
```

### B. List Tenant Projects (`GET /api/projects`)
Query project workspaces belonging strictly to the user's organization.
- **Query Parameters**:
  - `skip` (number, optional, default: 0): Offset index.
  - `limit` (number, optional, default: 10): Page size.
  - `search` (string, optional): Case-insensitive match filter on project name.
- **Response (`200 OK`)**:
```json
{
  "projects": [
    {
      "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
      "name": "Production Cron Jobs",
      "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
      "createdAt": "2026-07-04T11:37:00.000Z",
      "updatedAt": "2026-07-04T11:37:00.000Z"
    }
  ],
  "count": 1
}
```

### C. Get Project Details (`GET /api/projects/:id`)
Get project details.
- **Response (`200 OK`)**:
```json
{
  "project": {
    "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "name": "Production Cron Jobs",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "createdAt": "2026-07-04T11:37:00.000Z",
    "updatedAt": "2026-07-04T11:37:00.000Z"
  }
}
```

### D. Update Project Name (`PUT /api/projects/:id`)
Rename the project.
- **Request Body (JSON)**:
  - `name` (string, required): New name (1-100 characters).
- **Response (`200 OK`)**:
```json
{
  "project": {
    "id": "e0b2d711-d14c-4eb2-a9b0-4c1faef5d9d7",
    "name": "Production Background Jobs",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "createdAt": "2026-07-04T11:37:00.000Z",
    "updatedAt": "2026-07-04T11:38:00.000Z"
  }
}
```

### E. Delete Project (`DELETE /api/projects/:id`)
Remove a project workspace.
- **Response (`200 OK`)**:
```json
{
  "message": "Project deleted successfully"
}
```

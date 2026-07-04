# Authentication API Documentation

This document outlines the REST API endpoints and data structures for the Authentication module.

---

## 1. Endpoints Summary

All authentication routes are prefixed with `/api/auth`.

| HTTP Method | Route | Authentication | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | None | Sign up a new user account and provision a tenant organization. |
| `POST` | `/api/auth/login` | None | Verify credentials and return an authorization token. |
| `GET` | `/api/auth/me` | Bearer Token | Return the authenticated claims associated with the request context. |

---

## 2. Request / Response Details

### A. User Registration (`POST /api/auth/register`)

Registers a new user and either links them to an existing organization or creates a new one.

#### Request Body Schema (JSON)
- **`email`** (string, required): Valid email address.
- **`password`** (string, required): Minimum 6 characters.
- **`firstName`** (string, required): User's first name.
- **`lastName`** (string, required): User's last name.
- **`organizationName`** (string, optional): Name of a new organization to create.
- **`organizationId`** (string, optional): UUID of an existing organization.
> **Note**: Exactly one of `organizationName` or `organizationId` must be provided.

#### Example Request
```json
{
  "email": "user@example.com",
  "password": "securePassword123",
  "firstName": "John",
  "lastName": "Doe",
  "organizationName": "Acme Job Runners"
}
```

#### Example Response (`201 Created`)
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "MEMBER",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c"
  }
}
```

---

### B. User Login (`POST /api/auth/login`)

Logs in an existing user and returns a token.

#### Request Body Schema (JSON)
- **`email`** (string, required): Valid email address.
- **`password`** (string, required): Cleartext password.

#### Example Request
```json
{
  "email": "user@example.com",
  "password": "securePassword123"
}
```

#### Example Response (`200 OK`)
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "MEMBER",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c"
  }
}
```

---

### C. Get Current Session (`GET /api/auth/me`)

Validates the header bearer token and exposes active claims.

#### Request Headers
```http
Authorization: Bearer <jwt-token-here>
```

#### Example Response (`200 OK`)
```json
{
  "user": {
    "userId": "a1b2c3d4-e5f6-7a8b-9c0d-e1f2a3b4c5d6",
    "email": "user@example.com",
    "organizationId": "f8e7d6c5-b4a3-2f1e-0d9c-8b7a6f5e4d3c",
    "role": "MEMBER",
    "iat": 1720092288,
    "exp": 1720178688
  }
}
```

---

## 3. Structured Error Response Schemas

### Validation Errors (`400 Bad Request`)
If input parameters violate validation schemas:
```json
{
  "error": "Validation Error",
  "message": "The request body parameters failed validation constraints.",
  "details": [
    {
      "field": "email",
      "message": "Invalid email address"
    }
  ]
}
```

### Authentication Errors (`401 Unauthorized`)
If authentication fails (incorrect credentials or broken token):
```json
{
  "error": "UnauthorizedError",
  "message": "Invalid email or password"
}
```

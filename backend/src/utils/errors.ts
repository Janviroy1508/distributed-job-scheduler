// Standardize operational exceptions for middleware serialization
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details: unknown = null,
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// Reject request payloads that violate logical validation checks
export class BadRequestError extends AppError {
  constructor(message: string, details: unknown = null) {
    super(400, message, details);
  }
}

// Block clients that lack correct verification headers or valid tokens
export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(401, message);
  }
}

// Restrict access when user credentials lack necessary scope permissions
export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(403, message);
  }
}

// Signal resource search failure to prevent subsequent query crashes
export class NotFoundError extends AppError {
  constructor(message: string) {
    super(404, message);
  }
}

// Prevent database constraint violations like duplicates
export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
  }
}

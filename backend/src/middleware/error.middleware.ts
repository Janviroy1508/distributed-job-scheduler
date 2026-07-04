import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

// Catch-all exception interceptor mapping diverse failures to standard API error structures
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  logger.error(`[ErrorHandler] Error caught on path ${req.path}:`, error);

  // Transform schema errors into clear field-specific feedback arrays
  if (error instanceof ZodError) {
    res.status(400).json({
      error: 'Validation Error',
      message: 'The request body parameters failed validation constraints.',
      details: error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
    return;
  }

  // Format custom database or auth business rule violation errors
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: error.name || 'Application Error',
      message: error.message,
      details: error.details,
    });
    return;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  
  // Shield internal stack messages in production to block database exposure vectors
  res.status(500).json({
    error: 'Internal Server Error',
    message: isProduction 
      ? 'An unexpected error occurred on the server.' 
      : error.message,
  });
};

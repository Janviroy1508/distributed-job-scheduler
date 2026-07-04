import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from '../utils/errors';
import { logger } from '../utils/logger';

export interface AuthUser {
  userId: string;
  email: string;
  organizationId: string;
  role: string;
}

// Attach user context property definition directly to Express Request interface namespace
declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

// Verify incoming bearer headers to block anonymous connection requests
export const authenticate = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.warn('[AuthMiddleware] Missing or malformed authorization header');
    throw new UnauthorizedError('Access token is missing or malformed');
  }

  const token = authHeader.split(' ')[1];
  const jwtSecret = process.env.JWT_SECRET || 'fallback-secret-development-key';

  try {
    const decoded = jwt.verify(token, jwtSecret) as AuthUser;
    
    // Inject decoded user claims directly into Request context for subsequent handlers
    req.user = decoded;
    next();
  } catch (error) {
    logger.error('[AuthMiddleware] Token verification failed', error);
    throw new UnauthorizedError('Access token is expired or invalid');
  }
};

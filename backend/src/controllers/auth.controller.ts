import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { registerSchema, loginSchema } from '../validators/auth.validator';
import { logger } from '../utils/logger';

export class AuthController {
  private readonly authService = new AuthService();

  // Validate incoming fields and sign up a new account
  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      logger.debug(`[AuthCtrl] Received registration request for email: ${req.body.email}`);
      
      const validatedInput = registerSchema.parse(req.body);
      const result = await this.authService.register(validatedInput);
      
      logger.info(`[AuthCtrl] Registered user successfully: ${result.user.email}`);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  // Perform email/password validation check and return active JWT bearer key
  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      logger.debug(`[AuthCtrl] Received login request for email: ${req.body.email}`);
      
      const validatedInput = loginSchema.parse(req.body);
      const result = await this.authService.login(validatedInput);
      
      logger.info(`[AuthCtrl] User logged in successfully: ${result.user.email}`);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };
}

import { Router, Request, Response } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
const authController = new AuthController();

// Bind registration controller handler for signing up new users
router.post('/register', authController.register);

// Bind login controller handler for verifying credentials and issuing tokens
router.post('/login', authController.login);

// Authenticate profile queries to support immediate client credentials check
router.get('/me', authenticate, (req: Request, res: Response) => {
  res.status(200).json({ user: req.user });
});

export default router;

import { z } from 'zod';

// Ensure signup data fulfills minimum length and formatting demands
export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  organizationName: z.string().min(1, 'Organization name is required').optional(),
  organizationId: z.string().uuid('Invalid organization UUID').optional(),
}).refine(
  (data) => data.organizationName || data.organizationId,
  {
    message: 'Either organizationName or organizationId must be provided',
    path: ['organizationName'],
  }
);

// Require both credentials to complete request processing
export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

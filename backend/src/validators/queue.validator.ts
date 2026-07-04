import { z } from 'zod';

// Validate parameters before inserting new queues to prevent corrupt entries
export const createQueueSchema = z.object({
  name: z.string().min(1, 'Queue name is required').max(100, 'Name must be 100 characters or less'),
  projectId: z.string().uuid('Invalid project UUID format'),
  priority: z.number().min(1, 'Priority must be at least 1').max(100, 'Priority cannot exceed 100').optional(),
  concurrencyLimit: z.number().min(1, 'Concurrency limit must be at least 1').max(1000, 'Concurrency limit cannot exceed 1000').optional(),
  retryPolicyId: z.string().uuid('Invalid retry policy UUID format').optional(),
});

// Enforce types during queue config modifications
export const updateQueueSchema = z.object({
  name: z.string().min(1, 'Queue name is required').max(100, 'Name must be 100 characters or less').optional(),
  priority: z.number().min(1, 'Priority must be at least 1').max(100, 'Priority cannot exceed 100').optional(),
  concurrencyLimit: z.number().min(1, 'Concurrency limit must be at least 1').max(1000, 'Concurrency limit cannot exceed 1000').optional(),
  retryPolicyId: z.string().uuid('Invalid retry policy UUID format').optional(),
  isPaused: z.boolean().optional(),
});

export type CreateQueueInput = z.infer<typeof createQueueSchema>;
export type UpdateQueueInput = z.infer<typeof updateQueueSchema>;

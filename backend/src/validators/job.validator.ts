import { z } from 'zod';
import cronParser from 'cron-parser';

// Ensure scheduled times are set in the future to prevent scheduling anomalies
const futureDateSchema = z.string().datetime().refine(
  (val) => new Date(val) > new Date(),
  { message: 'Scheduled time (runAt) must be in the future' }
);

// Validate cron strings statically using parser configurations
const cronExpressionSchema = z.string().refine(
  (val) => {
    try {
      cronParser.parseExpression(val);
      return true;
    } catch {
      return false;
    }
  },
  { message: 'Invalid cron expression format' }
);

// Verify core attributes before job creation
export const createJobSchema = z.object({
  queueId: z.string().uuid('Invalid queue UUID format'),
  payload: z.record(z.any(), { message: 'Payload must be a valid JSON object' }),
  priority: z.number().min(1).max(100).optional(),
  maxAttempts: z.number().min(1).max(10).optional(),
  delayMs: z.number().min(0).optional(),
  runAt: futureDateSchema.optional(),
}).refine(
  (data) => !(data.delayMs !== undefined && data.runAt !== undefined),
  {
    message: 'Cannot specify both delayMs and runAt parameters',
    path: ['runAt'],
  }
);

// Verify cron job templates
export const createRecurringJobSchema = z.object({
  name: z.string().min(1, 'Template name is required').max(100),
  projectId: z.string().uuid('Invalid project UUID format'),
  queueId: z.string().uuid('Invalid queue UUID format'),
  cronExpression: cronExpressionSchema,
  payload: z.record(z.any(), { message: 'Payload must be a valid JSON object' }),
  maxAttempts: z.number().min(1).max(10).optional(),
});

// Verify batch job containers and child tasks
export const createBatchJobSchema = z.object({
  name: z.string().min(1, 'Batch name is required').max(100),
  projectId: z.string().uuid('Invalid project UUID format'),
  jobs: z.array(
    z.object({
      queueId: z.string().uuid('Invalid queue UUID format'),
      payload: z.record(z.any(), { message: 'Payload must be a valid JSON object' }),
      priority: z.number().min(1).max(100).optional(),
      maxAttempts: z.number().min(1).max(10).optional(),
      delayMs: z.number().min(0).optional(),
      runAt: z.string().datetime().optional(), // Allow past dates in batch seeding if needed, or simple datetime checks
    })
  ).min(1, 'Batch must contain at least one job definition'),
});

// Enforce types during job modifications
export const updateJobSchema = z.object({
  payload: z.record(z.any()).optional(),
  priority: z.number().min(1).max(100).optional(),
  runAt: futureDateSchema.optional(),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type CreateRecurringJobInput = z.infer<typeof createRecurringJobSchema>;
export type CreateBatchJobInput = z.infer<typeof createBatchJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;

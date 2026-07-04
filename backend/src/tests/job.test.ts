import { JobService } from '../services/job.service';
import { JobRepository } from '../repositories/job.repository';
import { QueueRepository } from '../repositories/queue.repository';
import { ProjectRepository } from '../repositories/project.repository';
import { ScheduledJobRepository } from '../repositories/scheduled-job.repository';
import { BatchRepository } from '../repositories/batch.repository';
import { createJobSchema, createRecurringJobSchema, createBatchJobSchema } from '../validators/job.validator';

// Define assertion helpers to prevent pulling in bulky external test runner suites
const assert = {
  equal: (actual: unknown, expected: unknown, message: string) => {
    if (actual !== expected) {
      throw new Error(`Assertion Failed: ${message}\nExpected: ${expected}\nActual: ${actual}`);
    }
  },
  throwsAsync: async (fn: () => Promise<unknown>, expectedErrorName: string, message: string) => {
    try {
      await fn();
      throw new Error(`Assertion Failed: Expected async function to throw, but it succeeded: ${message}`);
    } catch (e: unknown) {
      const err = e as Error;
      if (err.name !== expectedErrorName && err.constructor.name !== expectedErrorName) {
        throw new Error(`Assertion Failed: Expected ${expectedErrorName} but got ${err.name || err.constructor.name}`);
      }
    }
  }
};

// Main test execution harness
async function runTests() {
  console.log('=== Running Job Management Unit Tests (Mocked DB) ===\n');
  let passed = 0;
  let failed = 0;

  const testCases: { name: string; fn: () => void | Promise<void> }[] = [
    {
      name: 'Create Job Schema - Rejects negative delays or past scheduled dates',
      fn: () => {
        // Enforce validations to block incorrect schedules
        const invalidData = { queueId: '33333333-3333-3333-3333-333333333333', payload: {}, delayMs: -5 };
        const result = createJobSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Validation should fail for negative delays');
      }
    },
    {
      name: 'Recurring Job Schema - Validates cron syntax constraints',
      fn: () => {
        // Stop invalid cron registers early
        const invalidData = {
          name: 'Backup',
          projectId: '11111111-1111-1111-1111-111111111111',
          queueId: '22222222-2222-2222-2222-222222222222',
          cronExpression: 'invalid-cron-string',
          payload: {}
        };
        const result = createRecurringJobSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Should fail verification checks for invalid cron strings');
      }
    },
    {
      name: 'JobService - Create Job schedules future tasks correctly',
      fn: async () => {
        // Mock DB repository behaviors locally to run pipeline tests without database connections
        const orgId = 'org-1111';
        const queueId = 'queue-123';

        QueueRepository.prototype.findById = async (id) => ({
          id,
          name: 'Tasks Queue',
          projectId: 'proj-123',
          project: { id: 'proj-123', organizationId: orgId }
        } as any);

        JobRepository.prototype.create = async (data) => ({
          id: 'job-123',
          queueId: data.queueId,
          payload: data.payload,
          runAt: data.runAt,
          status: data.status,
          createdAt: new Date(),
          updatedAt: new Date()
        } as any);

        const service = new JobService();
        // Create a delayed job 1 minute in the future
        const result = await service.createJob(
          { queueId, payload: { taskName: 'API Call' }, delayMs: 60000 },
          orgId
        );

        assert.equal(result.status, 'SCHEDULED', 'Job is marked as scheduled');
        assert.equal(result.runAt > new Date(), true, 'Executes in the future');
      }
    },
    {
      name: 'JobService - Rejects job enqueues bound to foreign queues',
      fn: async () => {
        // block cross-tenant injection
        const orgId = 'org-1111';
        const queueId = 'queue-123';

        QueueRepository.prototype.findById = async (id) => ({
          id,
          name: 'Tasks Queue',
          projectId: 'proj-123',
          project: { id: 'proj-123', organizationId: 'org-9999' }
        } as any);

        const service = new JobService();
        await assert.throwsAsync(
          () => service.createJob({ queueId, payload: {} }, orgId),
          'ForbiddenError',
          'Throws ForbiddenError'
        );
      }
    },
    {
      name: 'JobService - Successful batch enqueues inside database transaction',
      fn: async () => {
        // Link multiple tasks to a single batch record
        const orgId = 'org-1111';
        const projectId = 'proj-123';
        const queueId = 'queue-123';

        ProjectRepository.prototype.findById = async (id) => ({
          id,
          organizationId: orgId
        } as any);

        QueueRepository.prototype.findById = async (id) => ({
          id,
          project: { organizationId: orgId }
        } as any);

        JobRepository.prototype.createBatchJobs = async (batchData, jobs) => ({
          batch: { id: 'batch-123', name: batchData.name, projectId: batchData.projectId, totalJobs: jobs.length },
          jobs: jobs.map((j, i) => ({ id: `job-${i}`, ...j }))
        } as any);

        const service = new JobService();
        const result = await service.createBatch(
          {
            name: 'Report Batch',
            projectId,
            jobs: [
              { queueId, payload: { r: 1 } },
              { queueId, payload: { r: 2 } }
            ]
          },
          orgId
        );

        assert.equal(result.batch.totalJobs, 2, 'Total batch count registers correctly');
        assert.equal(result.jobs.length, 2, 'Sees all queued items');
      }
    },
    {
      name: 'JobService - Successful recurring template calculations',
      fn: async () => {
        // Verify trigger times using cron intervals
        const orgId = 'org-1111';
        const projectId = 'proj-123';
        const queueId = 'queue-123';

        ProjectRepository.prototype.findById = async (id) => ({ id, organizationId: orgId } as any);
        QueueRepository.prototype.findById = async (id) => ({ id, project: { organizationId: orgId } } as any);

        ScheduledJobRepository.prototype.create = async (data) => ({
          id: 'schedule-123',
          ...data
        } as any);

        const service = new JobService();
        // Cron trigger running at every 10 minutes
        const result = await service.createRecurringJob(
          {
            name: 'Database Backup',
            projectId,
            queueId,
            cronExpression: '*/10 * * * *',
            payload: { task: 'db-backup' }
          },
          orgId
        );

        assert.equal(result.cronExpression, '*/10 * * * *', 'Preserves cron definition');
        assert.equal(result.nextRunAt > new Date(), true, 'Sets next run timestamp in the future');
      }
    },
    {
      name: 'JobService - Restricts job config updates to pending tasks only',
      fn: async () => {
        // Prevent modifying running/finished jobs
        const orgId = 'org-1111';
        
        JobRepository.prototype.findById = async (id) => ({
          id,
          status: 'RUNNING',
          queue: { project: { organizationId: orgId } }
        } as any);

        const service = new JobService();
        await assert.throwsAsync(
          () => service.updateJob('job-123', { priority: 10 }, orgId),
          'BadRequestError',
          'Rejects updates to active/completed tasks'
        );
      }
    }
  ];

  for (const tc of testCases) {
    try {
      await tc.fn();
      console.log(`[PASS] ${tc.name}`);
      passed++;
    } catch (e) {
      console.log(`[FAIL] ${tc.name}`);
      console.error(e);
      failed++;
    }
  }

  console.log(`\nTests Run: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((e) => {
  console.error('Fatal crash inside test execution runner:', e);
  process.exit(1);
});

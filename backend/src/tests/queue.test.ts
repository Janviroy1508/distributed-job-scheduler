import { QueueService } from '../services/queue.service';
import { QueueRepository } from '../repositories/queue.repository';
import { ProjectRepository } from '../repositories/project.repository';
import { RetryPolicyRepository } from '../repositories/retry-policy.repository';
import { createQueueSchema, updateQueueSchema } from '../validators/queue.validator';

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
  console.log('=== Running Queue Management Unit Tests (Mocked DB) ===\n');
  let passed = 0;
  let failed = 0;

  const testCases: { name: string; fn: () => void | Promise<void> }[] = [
    {
      name: 'Create Queue Schema - Requires valid UUID format for projectId',
      fn: () => {
        // Enforce validations to block incomplete payloads
        const invalidData = { name: 'Q1', projectId: 'invalid-id' };
        const result = createQueueSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Validation should fail for invalid projectId formats');
      }
    },
    {
      name: 'Update Queue Schema - validates range limits on priorities',
      fn: () => {
        // Stop config edits early if inputs violate boundary limits
        const invalidData = { priority: 101 };
        const result = updateQueueSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Should fail verification checks for priority exceeding 100');
      }
    },
    {
      name: 'QueueService - Create Queue associates fallback retry policy if none specified',
      fn: async () => {
        // Mock DB repository behaviors locally to run pipeline tests without real database connections
        const targetOrgId = 'org-1111';
        const targetProjectId = 'proj-2222';
        const mockPolicyId = 'policy-3333';

        ProjectRepository.prototype.findById = async (id) => ({
          id,
          name: 'Workspace A',
          organizationId: targetOrgId,
          createdAt: new Date(),
          updatedAt: new Date()
        });

        QueueRepository.prototype.findByNameAndProject = async () => null;

        RetryPolicyRepository.prototype.findByName = async () => ({
          id: mockPolicyId,
          name: 'System Default Policy',
          strategy: 'EXPONENTIAL',
          baseDelayMs: 1000,
          maxDelayMs: 60000,
          factor: 2,
          createdAt: new Date(),
          updatedAt: new Date()
        });

        QueueRepository.prototype.create = async (data) => ({
          id: 'queue-123',
          name: data.name,
          projectId: data.projectId,
          priority: data.priority,
          concurrencyLimit: data.concurrencyLimit,
          retryPolicyId: data.retryPolicyId,
          isPaused: false,
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const service = new QueueService();
        const result = await service.createQueue(
          { name: 'Incoming Tasks', projectId: targetProjectId },
          targetOrgId
        );

        assert.equal(result.name, 'Incoming Tasks', 'Creates queue successfully');
        assert.equal(result.retryPolicyId, mockPolicyId, 'Assigns default retry policy ID');
      }
    },
    {
      name: 'QueueService - Rejects creation if project belongs to another organization tenant',
      fn: async () => {
        // Block cross-tenant access at the service layer
        const targetOrgId = 'org-1111';
        const targetProjectId = 'proj-2222';

        ProjectRepository.prototype.findById = async (id) => ({
          id,
          name: 'Foreign Workspace',
          organizationId: 'org-9999',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const service = new QueueService();
        await assert.throwsAsync(
          () => service.createQueue({ name: 'Queue A', projectId: targetProjectId }, targetOrgId),
          'ForbiddenError',
          'Prevents user from appending queues to other organization projects'
        );
      }
    },
    {
      name: 'QueueService - successful queue fetch if parent organization matches',
      fn: async () => {
        // Validate tenant boundaries before exposing configurations
        const targetQueueId = 'queue-123';
        QueueRepository.prototype.findById = async (id) => ({
          id,
          name: 'Queue A',
          projectId: 'proj-123',
          priority: 1,
          concurrencyLimit: 5,
          isPaused: false,
          retryPolicyId: 'policy-123',
          createdAt: new Date(),
          updatedAt: new Date(),
          project: { id: 'proj-123', name: 'Proj A', organizationId: 'org-1111', createdAt: new Date(), updatedAt: new Date() }
        });

        const service = new QueueService();
        const result = await service.getQueue(targetQueueId, 'org-1111');
        assert.equal(result.name, 'Queue A', 'Exposes requested queue definition details');
      }
    },
    {
      name: 'QueueService - Deny details access for queues owned by foreign tenants',
      fn: async () => {
        // Block cross-tenant database reads
        const targetQueueId = 'queue-123';
        QueueRepository.prototype.findById = async (id) => ({
          id,
          name: 'Foreign Queue',
          projectId: 'proj-123',
          priority: 1,
          concurrencyLimit: 5,
          isPaused: false,
          retryPolicyId: 'policy-123',
          createdAt: new Date(),
          updatedAt: new Date(),
          project: { id: 'proj-123', name: 'Proj A', organizationId: 'org-9999', createdAt: new Date(), updatedAt: new Date() }
        });

        const service = new QueueService();
        await assert.throwsAsync(
          () => service.getQueue(targetQueueId, 'org-1111'),
          'ForbiddenError',
          'Throws ForbiddenError'
        );
      }
    },
    {
      name: 'QueueService - successful metrics retrieval maps counts grouped by status',
      fn: async () => {
        // Mock DB aggregation statistics
        QueueRepository.prototype.findById = async (id) => ({
          id,
          name: 'Queue A',
          projectId: 'proj-123',
          project: { id: 'proj-123', organizationId: 'org-1111' }
        } as any);

        QueueRepository.prototype.getQueueStats = async (id) => ({
          queueId: id,
          jobStatusCounts: { QUEUED: 10, RUNNING: 5, COMPLETED: 85, FAILED: 0, SCHEDULED: 0, CLAIMED: 0, CANCELLED: 0 },
          totalJobs: 100,
          successRate: 0.85,
          failureRate: 0
        });

        const service = new QueueService();
        const result = await service.getQueueStats('queue-123', 'org-1111');
        assert.equal(result.totalJobs, 100, 'Aggregates total jobs correctly');
        assert.equal(result.successRate, 0.85, 'Calculates ratio of completed jobs');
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

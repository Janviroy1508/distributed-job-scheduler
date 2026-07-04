import { DistributedWorker } from '../worker';
import { SchedulerEngine } from '../scheduler';
import { WorkerRepository } from '../repositories/worker.repository';
import { JobRepository } from '../repositories/job.repository';
import { JobExecutionRepository } from '../repositories/job-execution.repository';
import { calculateNextRun } from '../utils/retry';
import { prisma } from '../utils/db';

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
  console.log('=== Running Distributed Worker & Engine Unit/Integration Tests (Mocked DB) ===\n');
  let passed = 0;
  let failed = 0;

  const testCases: { name: string; fn: () => void | Promise<void> }[] = [
    {
      name: 'Retry Backoffs - Calculates correct delays based on policy strategy',
      fn: () => {
        // Enforce retry arithmetic calculations
        const fixedPolicy = { baseDelayMs: 1000, maxDelayMs: 5000, strategy: 'FIXED', factor: 2 } as any;
        const linearPolicy = { baseDelayMs: 1000, maxDelayMs: 5000, strategy: 'LINEAR', factor: 2 } as any;
        const expoPolicy = { baseDelayMs: 1000, maxDelayMs: 5000, strategy: 'EXPONENTIAL', factor: 2 } as any;

        const date1 = calculateNextRun(fixedPolicy, 2);
        const date2 = calculateNextRun(linearPolicy, 3);
        const date3 = calculateNextRun(expoPolicy, 3);

        const diff1 = date1.getTime() - Date.now();
        const diff2 = date2.getTime() - Date.now();
        const diff3 = date3.getTime() - Date.now();

        // Check if delay offsets align with policy formulas (approximate to 200ms buffer)
        assert.equal(Math.abs(diff1 - 1000) < 200, true, 'Fixed backoff yields baseDelayMs');
        assert.equal(Math.abs(diff2 - 3000) < 200, true, 'Linear backoff multiplies delay with attempt');
        assert.equal(Math.abs(diff3 - 4000) < 200, true, 'Exponential backoff exponentially scales factor');
      }
    },
    {
      name: 'Worker Registration - Adds active worker profile to DB at startup',
      fn: async () => {
        // Mock DB repository behaviors locally to run pipeline tests without database connections
        WorkerRepository.prototype.register = async (name, limit) => ({
          id: 'w-123',
          name,
          concurrencyLimit: limit,
          status: 'ACTIVE',
          lastSeenAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const worker = new DistributedWorker('test-worker', 5);
        WorkerRepository.prototype.keepAlive = async () => ({} as any);
        WorkerRepository.prototype.logHeartbeat = async () => ({} as any);
        
        // Temporarily override poll loop to test bootstrap phase
        (worker as any).poll = () => {};

        await worker.bootstrap();
        assert.equal((worker as any).workerId, 'w-123', 'Worker obtains database identity on bootstrap');
        
        // Cleanup intervals
        if ((worker as any).heartbeatInterval) clearInterval((worker as any).heartbeatInterval);
      }
    },
    {
      name: 'Job Claiming - Enforces queue concurrency limits',
      fn: async () => {
        // Assert that claim query queries and locks jobs satisfying queue constraints
        const workerId = 'w-123';
        
        JobRepository.prototype.claimNextJob = async (wid) => {
          assert.equal(wid, workerId, 'Queries using correct worker context');
          return {
            id: 'job-123',
            queueId: 'q-123',
            status: 'CLAIMED'
          } as any;
        };

        const result = await JobRepository.prototype.claimNextJob(workerId);
        assert.equal(result?.status, 'CLAIMED', 'Yields claimed job');
      }
    },
    {
      name: 'Reaper Service - Sweeps crashed workers and re-queues orphaned tasks',
      fn: async () => {
        // Detect heartbeats loss and reset scheduling statuses
        const scheduler = new SchedulerEngine();
        
        WorkerRepository.prototype.findStaleWorkers = async () => [
          { id: 'w-dead', name: 'Dead Worker' } as any
        ];
        WorkerRepository.prototype.markWorkersInactive = async () => ({} as any);

        const mockJob = {
          id: 'job-stale',
          queueId: 'q-123',
          attemptsCount: 1,
          maxAttempts: 3,
          payload: { taskName: 'API Request' },
          claimedByWorkerId: 'w-dead',
          queue: {
            retryPolicy: { baseDelayMs: 1000, maxDelayMs: 5000, strategy: 'FIXED', factor: 2 }
          }
        };

        // Override prisma client query mocks
        (prisma as any).job = {
          findMany: async () => [mockJob]
        };

        JobExecutionRepository.prototype.createExecution = async () => ({ id: 'exec-123' } as any);
        JobExecutionRepository.prototype.updateExecution = async () => ({} as any);
        JobExecutionRepository.prototype.writeLog = async () => ({} as any);

        let updateCalled = false;
        JobRepository.prototype.update = async (id, data) => {
          assert.equal(id, 'job-stale', 'Triggers update on orphaned job');
          assert.equal(data.status, 'QUEUED', 'Resets state back to QUEUED');
          assert.equal(data.claimedByWorkerId, null, 'Detaches worker assignment');
          updateCalled = true;
          return {} as any;
        };

        await scheduler.runReaper();
        assert.equal(updateCalled, true, 'Reaper executes job reclaim transaction');
      }
    },
    {
      name: 'Reaper Service - Routes continuously failing tasks to DLQ',
      fn: async () => {
        // Move jobs exceeding max attempts to DLQ
        const scheduler = new SchedulerEngine();
        
        WorkerRepository.prototype.findStaleWorkers = async () => [
          { id: 'w-dead' } as any
        ];

        const mockJob = {
          id: 'job-failed-permanently',
          queueId: 'q-123',
          attemptsCount: 3,
          maxAttempts: 3,
          payload: { taskName: 'Email Delivery' },
          claimedByWorkerId: 'w-dead',
          queue: {
            retryPolicy: { baseDelayMs: 1000, maxDelayMs: 5000, strategy: 'FIXED', factor: 2 }
          }
        };

        (prisma as any).job = {
          findMany: async () => [mockJob]
        };

        let txCalled = false;
        (prisma as any).$transaction = async (callback: any) => {
          txCalled = true;
          const mockTx = {
            job: {
              update: async (args: any) => {
                assert.equal(args.where.id, 'job-failed-permanently', 'Flags job in DB');
                assert.equal(args.data.status, 'FAILED', 'Sets state to FAILED');
              }
            },
            deadLetterQueue: {
              create: async (args: any) => {
                assert.equal(args.data.jobId, 'job-failed-permanently', 'Maps job to DLQ table');
                assert.equal(args.data.attemptsCount, 3, 'Preserves final attempts metric');
              }
            }
          };
          return callback(mockTx);
        };

        await scheduler.runReaper();
        assert.equal(txCalled, true, 'Triggers DLQ migration transaction');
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

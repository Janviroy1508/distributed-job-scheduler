import { WorkerRepository } from './repositories/worker.repository';
import { JobRepository } from './repositories/job.repository';
import { ScheduledJobRepository } from './repositories/scheduled-job.repository';
import { JobExecutionRepository } from './repositories/job-execution.repository';
import { RetryPolicyRepository } from './repositories/retry-policy.repository';
import { BatchRepository } from './repositories/batch.repository';
import { calculateNextRun } from './utils/retry';
import { logger } from './utils/logger';
import { prisma } from './utils/db';
import cronParser from 'cron-parser';

export class SchedulerEngine {
  private readonly workerRepo = new WorkerRepository();
  private readonly jobRepo = new JobRepository();
  private readonly scheduledRepo = new ScheduledJobRepository();
  private readonly executionRepo = new JobExecutionRepository();
  private readonly retryPolicyRepo = new RetryPolicyRepository();
  private readonly batchRepo = new BatchRepository();

  private reaperInterval: NodeJS.Timeout | null = null;
  private cronInterval: NodeJS.Timeout | null = null;

  // Start background processes to maintain system coordination
  start() {
    logger.info('[SchedulerEngine] Starting background scheduler daemons...');
    
    // Trigger reaper process every 10 seconds to recover lost work
    this.reaperInterval = setInterval(() => this.runReaper(), 10000);

    // Trigger cron spawner every 5 seconds to enqueue recurring tasks
    this.cronInterval = setInterval(() => this.spawnCronJobs(), 5000);
  }

  // Release loops to support clean application shutdown
  stop() {
    logger.info('[SchedulerEngine] Stopping background scheduler daemons...');
    if (this.reaperInterval) clearInterval(this.reaperInterval);
    if (this.cronInterval) clearInterval(this.cronInterval);
  }

  // Reclaim tasks locked by failed or crashed worker nodes
  async runReaper() {
    try {
      logger.debug('[Reaper] Sweeping worker heartbeat columns...');
      const threshold = new Date(Date.now() - 15000);

      // Detect worker nodes that missed heartbeat intervals
      const staleWorkers = await this.workerRepo.findStaleWorkers(threshold);
      if (staleWorkers.length > 0) {
        const deadWorkerIds = staleWorkers.map((w) => w.id);
        logger.warn(`[Reaper] Detected ${deadWorkerIds.length} dead workers. Marking inactive:`, deadWorkerIds);
        await this.workerRepo.markWorkersInactive(deadWorkerIds);
      }

      // Reclaim jobs that have lost heartbeats or belong to dead worker processes
      const orphanedJobs = await prisma.job.findMany({
        where: {
          status: { in: ['CLAIMED', 'RUNNING'] },
          OR: [
            { lastHeartbeatAt: { lt: threshold } },
            { claimedByWorkerId: { in: staleWorkers.map((w) => w.id) } },
          ],
        },
        include: {
          queue: {
            include: {
              retryPolicy: true,
            },
          },
        },
      });

      for (const job of orphanedJobs) {
        logger.warn(`[Reaper] Reclaiming orphaned job: ${job.id} (attempts: ${job.attemptsCount}/${job.maxAttempts})`);

        // Record a failure execution log to document the worker loss event
        const execution = await this.executionRepo.createExecution({
          jobId: job.id,
          workerId: job.claimedByWorkerId || '00000000-0000-0000-0000-000000000000',
          attemptNumber: job.attemptsCount,
        });

        await this.executionRepo.updateExecution(
          execution.id,
          'FAILURE',
          1,
          'Job orphaned: worker heartbeat lost or worker terminated abruptly',
        );

        if (job.attemptsCount < job.maxAttempts) {
          // Calculate delay using retry policies configured on parent queue structures
          const nextRun = calculateNextRun(job.queue.retryPolicy, job.attemptsCount);
          logger.info(`[Reaper] Rescheduling job: ${job.id} for run at ${nextRun.toISOString()}`);
          
          await this.jobRepo.update(job.id, {
            status: 'QUEUED',
            runAt: nextRun,
            claimedByWorkerId: null,
            claimedAt: null,
            lastHeartbeatAt: null,
          });
        } else {
          // Send continuously failing tasks to the DLQ table to prevent infinite execution loops
          logger.error(`[Reaper] Job ${job.id} exceeded max retries. Moving to Dead Letter Queue.`);
          
          await prisma.$transaction(async (tx) => {
            await tx.job.update({
              where: { id: job.id },
              data: {
                status: 'FAILED',
                failedAt: new Date(),
              },
            });

            await tx.deadLetterQueue.create({
              data: {
                jobId: job.id,
                queueId: job.queueId,
                errorMessage: 'Max retry attempts exceeded: worker heartbeat lost',
                attemptsCount: job.attemptsCount,
                payload: job.payload as any,
              },
            });

            // Adjust batch metrics if the task belonged to a batch container
            if (job.batchId) {
              await tx.batch.update({
                where: { id: job.batchId },
                data: {
                  failedJobs: { increment: 1 },
                  status: {
                    set: 'FAILED', // Flag batch as failed
                  },
                },
              });
            }
          });
        }
      }
    } catch (error) {
      logger.error('[Reaper] Encountered crash inside sweeper loop:', error);
    }
  }

  // Scan recurring cron definitions and compile new job triggers
  async spawnCronJobs() {
    try {
      const now = new Date();
      
      const templates = await prisma.scheduledJob.findMany({
        where: {
          isActive: true,
          nextRunAt: { lte: now },
        },
      });

      for (const t of templates) {
        logger.info(`[CronSpawner] Spawning job instance from template: ${t.name}`);

        await prisma.$transaction(async (tx) => {
          // Insert a new execution job entry matching template payload configs
          await tx.job.create({
            data: {
              queueId: t.queueId,
              payload: t.payload as any,
              maxAttempts: t.maxAttempts,
              status: 'QUEUED',
              runAt: now,
            },
          });

          // Calculate next cron run timestamp to update scheduling flags
          const interval = cronParser.parseExpression(t.cronExpression);
          const nextRun = interval.next().toDate();

          await tx.scheduledJob.update({
            where: { id: t.id },
            data: {
              lastRunAt: now,
              nextRunAt: nextRun,
            },
          });
        });
      }
    } catch (error) {
      logger.error('[CronSpawner] Encountered crash inside cron scan loop:', error);
    }
  }
}
export const schedulerEngine = new SchedulerEngine();

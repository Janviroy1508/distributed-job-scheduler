import { WorkerRepository } from './repositories/worker.repository';
import { JobRepository } from './repositories/job.repository';
import { JobExecutionRepository } from './repositories/job-execution.repository';
import { calculateNextRun } from './utils/retry';
import { logger } from './utils/logger';
import { prisma } from './utils/db';
import os from 'os';

export class DistributedWorker {
  private readonly workerRepo = new WorkerRepository();
  private readonly jobRepo = new JobRepository();
  private readonly executionRepo = new JobExecutionRepository();

  private workerId: string | null = null;
  private readonly workerName: string;
  private readonly concurrencyLimit: number;
  private isShuttingDown = false;
  private pollingTimeout: NodeJS.Timeout | null = null;
  private heartbeatInterval: NodeJS.Timeout | null = null;

  // Track active running jobs in memory to control concurrency bounds
  private activeJobs = new Map<string, { promise: Promise<void>; jobData: any; executionId: string }>();

  constructor(name?: string, concurrencyLimit?: number) {
    this.workerName = name || process.env.WORKER_NAME || `worker-${Math.random().toString(36).substring(2, 7)}`;
    this.concurrencyLimit = concurrencyLimit || parseInt(process.env.WORKER_CONCURRENCY || '5') || 5;
  }

  // Register worker, trigger polling, and setup heartbeat channels
  async bootstrap() {
    logger.info(`[Worker] Bootstrapping ${this.workerName} with concurrency limit: ${this.concurrencyLimit}`);
    
    const worker = await this.workerRepo.register(this.workerName, this.concurrencyLimit);
    this.workerId = worker.id;

    logger.info(`[Worker] Registered under database UUID: ${this.workerId}`);

    // Trigger immediate polling check
    this.poll();

    // Trigger heartbeat loops every 5 seconds to report load profiles
    this.heartbeatInterval = setInterval(() => this.sendHeartbeat(), 5000);

    // Bind shutdown signal listeners to intercept termination interrupts
    process.on('SIGINT', () => this.shutdown());
    process.on('SIGTERM', () => this.shutdown());
  }

  // Poll database for ready-to-run tasks if capacity remains available
  private async poll() {
    if (this.isShuttingDown) return;

    try {
      const activeCount = this.activeJobs.size;
      const availableCapacity = this.concurrencyLimit - activeCount;

      if (availableCapacity > 0) {
        logger.debug(`[Worker] Checking for jobs. Capacity: ${activeCount}/${this.concurrencyLimit}`);
        
        // Atomically lock and claim the next task in a single SQL operation
        const claimedJob = await this.jobRepo.claimNextJob(this.workerId!);

        if (claimedJob) {
          logger.info(`[Worker] Claimed job ${claimedJob.id} from queue: ${claimedJob.queue_id}`);
          this.executeJob(claimedJob);
          
          // Poll immediately again to consume multiple jobs up to concurrency limits
          setImmediate(() => this.poll());
          return;
        }
      }
    } catch (error) {
      logger.error('[Worker] Polling loop encountered exception:', error);
    }

    // Schedule next polling loop pass
    this.pollingTimeout = setTimeout(() => this.poll(), 1000);
  }

  // Simulate task processing workloads based on job payload configurations
  private async executeJob(job: any) {
    const startTime = Date.now();
    
    // Create execution record in DB to document the attempt
    const execution = await this.executionRepo.createExecution({
      jobId: job.id,
      workerId: this.workerId!,
      attemptNumber: job.attempts_count,
    });

    // Update job to RUNNING status
    await this.jobRepo.update(job.id, { status: 'RUNNING' });

    const jobPromise = (async () => {
      try {
        await this.executionRepo.writeLog(execution.id, 'INFO', `Started execution on worker ${this.workerName}`);
        
        // Execute mock task simulation based on payload type definitions
        const taskType = job.payload?.taskName || 'Unknown Task';
        await this.simulateTaskWorkload(execution.id, taskType, job.payload);

        // Record successful completion
        const duration = Date.now() - startTime;
        await this.executionRepo.updateExecution(execution.id, 'SUCCESS', duration);
        await this.executionRepo.writeLog(execution.id, 'INFO', 'Job completed successfully.');

        await prisma.$transaction(async (tx) => {
          await tx.job.update({
            where: { id: job.id },
            data: {
              status: 'COMPLETED',
              completedAt: new Date(),
            },
          });

          // Increment progress metrics on associated batches
          if (job.batchId) {
            await tx.batch.update({
              where: { id: job.batchId },
              data: {
                completedJobs: { increment: 1 },
              },
            });
            
            // Check if batch is completed
            const batch = await tx.batch.findUnique({ where: { id: job.batchId } });
            if (batch && batch.completedJobs + batch.failedJobs >= batch.totalJobs) {
              await tx.batch.update({
                where: { id: job.batchId },
                data: { status: 'COMPLETED' },
              });
            }
          }
        });

        logger.info(`[Worker] Job ${job.id} completed successfully in ${duration}ms`);
      } catch (error: any) {
        const duration = Date.now() - startTime;
        logger.error(`[Worker] Job ${job.id} failed after ${duration}ms:`, error);
        
        await this.executionRepo.updateExecution(execution.id, 'FAILURE', duration, error.message);
        await this.executionRepo.writeLog(execution.id, 'ERROR', `Execution failed: ${error.message}`);

        await this.handleJobFailure(job, error.message);
      } finally {
        // Free concurrency slot
        this.activeJobs.delete(job.id);
        
        // Resume polling immediately since capacity was released
        setImmediate(() => this.poll());
      }
    })();

    this.activeJobs.set(job.id, {
      promise: jobPromise,
      jobData: job,
      executionId: execution.id,
    });
  }

  // Handle task failures, applying backoffs or routing to the DLQ
  private async handleJobFailure(job: any, errorMessage: string) {
    try {
      const dbJob = await this.jobRepo.findById(job.id);
      if (!dbJob) return;

      if (dbJob.attemptsCount < dbJob.maxAttempts) {
        // Calculate retry delay parameters using retry policies configured on the queue
        const nextRun = calculateNextRun(dbJob.queue.retryPolicy, dbJob.attemptsCount);
        logger.info(`[Worker] Rescheduling job ${job.id} for retry attempt ${dbJob.attemptsCount + 1} at ${nextRun.toISOString()}`);
        
        await this.jobRepo.update(job.id, {
          status: 'QUEUED',
          runAt: nextRun,
          claimedByWorkerId: null,
          claimedAt: null,
          lastHeartbeatAt: null,
        });
      } else {
        // Send continuously failing tasks to the DLQ table to prevent infinite execution loops
        logger.error(`[Worker] Job ${job.id} exceeded max retries. Moving to Dead Letter Queue.`);
        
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
              errorMessage: errorMessage || 'Max retry attempts exceeded',
              attemptsCount: dbJob.attemptsCount,
              payload: job.payload as any,
            },
          });

          // Adjust batch metrics if the task belonged to a batch container
          if (job.batchId) {
            await tx.batch.update({
              where: { id: job.batchId },
              data: {
                failedJobs: { increment: 1 },
              },
            });

            // Check if batch is completed
            const batch = await tx.batch.findUnique({ where: { id: job.batchId } });
            if (batch && batch.completedJobs + batch.failedJobs >= batch.totalJobs) {
              await tx.batch.update({
                where: { id: job.batchId },
                data: { status: 'FAILED' },
              });
            }
          }
        });
      }
    } catch (e) {
      logger.error(`[Worker] Failed to process failure routing for job: ${job.id}`, e);
    }
  }

  // Simulate mock processing steps for the 4 job types
  private async simulateTaskWorkload(executionId: string, type: string, payload: any): Promise<void> {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    if (type === 'Email Delivery') {
      await this.executionRepo.writeLog(executionId, 'INFO', `Resolving SMTP gateway connection...`);
      await sleep(500);
      await this.executionRepo.writeLog(executionId, 'INFO', `Transmitting payload to recipient: ${payload?.recipient || 'unknown'}`);
      await sleep(1000);
    } else if (type === 'API Request') {
      await this.executionRepo.writeLog(executionId, 'INFO', `Triggering HTTP POST webhook to: ${payload?.webhookUrl || 'unknown'}`);
      await sleep(500);
      
      // Simulate random network flakes to demonstrate retry policies
      if (Math.random() < 0.3) {
        throw new Error('Network timeout: gateway connection timed out (504)');
      }
      await this.executionRepo.writeLog(executionId, 'INFO', 'Webhook delivered successfully: HTTP 200 OK');
    } else if (type === 'Image Processing') {
      await this.executionRepo.writeLog(executionId, 'INFO', 'Downloading asset binaries...');
      await sleep(500);
      await this.executionRepo.writeLog(executionId, 'INFO', 'Applying resize compress operations...');
      await sleep(1000);
      await this.executionRepo.writeLog(executionId, 'INFO', 'Saving optimized output to cloud buckets...');
      await sleep(500);
    } else if (type === 'Report Generation') {
      await this.executionRepo.writeLog(executionId, 'INFO', 'Querying database data logs...');
      await sleep(500);
      
      // Emits progress indicators
      for (const pct of [25, 50, 75, 100]) {
        await this.executionRepo.writeLog(executionId, 'INFO', `Compiling PDF structure: ${pct}% complete`);
        await sleep(500);
      }
    } else {
      // Catch-all mock job delay
      await sleep(1000);
    }
  }

  // Periodically send heartbeats and update running job timestamps
  private async sendHeartbeat() {
    if (!this.workerId) return;

    try {
      logger.debug(`[Worker] Sending heartbeat for worker: ${this.workerName}`);
      await this.workerRepo.keepAlive(this.workerId);

      // Report OS resource stats to the database audit tables
      const cpuLoad = os.loadavg()[0];
      const memoryUsage = BigInt(os.totalmem() - os.freemem());

      await this.workerRepo.logHeartbeat({
        workerId: this.workerId,
        cpuUsagePercent: cpuLoad,
        memoryUsageBytes: memoryUsage,
        activeJobsCount: this.activeJobs.size,
      });

      // Update timestamps on currently running jobs to protect them from reaper sweeps
      if (this.activeJobs.size > 0) {
        const runningJobIds = Array.from(this.activeJobs.keys());
        await prisma.job.updateMany({
          where: { id: { in: runningJobIds } },
          data: { lastHeartbeatAt: new Date() },
        });
      }
    } catch (error) {
      logger.error('[Worker] Heartbeat routine encountered exception:', error);
    }
  }

  // Gracefully drain active jobs and mark worker inactive before process exit
  async shutdown() {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    logger.warn('[Worker] Graceful shutdown triggered. Draining active jobs...');

    if (this.pollingTimeout) clearTimeout(this.pollingTimeout);
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);

    // Wait for currently running jobs to complete (with a 10s maximum timeout)
    const activePromises = Array.from(this.activeJobs.values()).map((job) => job.promise);
    const shutdownTimeout = new Promise((resolve) => setTimeout(resolve, 10000));

    await Promise.race([Promise.all(activePromises), shutdownTimeout]);

    // Requeue jobs that did not complete in time
    if (this.activeJobs.size > 0) {
      logger.warn(`[Worker] ${this.activeJobs.size} jobs did not complete in time. Requeuing...`);
      const unfinishedJobIds = Array.from(this.activeJobs.keys());
      
      await prisma.job.updateMany({
        where: { id: { in: unfinishedJobIds } },
        data: {
          status: 'QUEUED',
          claimedByWorkerId: null,
          claimedAt: null,
          lastHeartbeatAt: null,
        },
      });

      // Document the shutdown interruption in execution logs
      for (const [jobId, job] of this.activeJobs.entries()) {
        await this.executionRepo.updateExecution(
          job.executionId,
          'FAILURE',
          1,
          'Worker shutdown gracefully: job re-queued',
        );
      }
    }

    // Set status to INACTIVE in DB
    if (this.workerId) {
      await this.workerRepo.setOffline(this.workerId);
    }

    logger.info('[Worker] Shutdown complete. Exiting process.');
    process.exit(0);
  }
}

// Support starting the worker script directly via CLI command options
if (require.main === module) {
  const worker = new DistributedWorker();
  worker.bootstrap().catch((e) => {
    logger.error('Fatal crash inside worker bootstrap:', e);
    process.exit(1);
  });
}

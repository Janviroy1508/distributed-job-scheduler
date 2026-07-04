import { JobRepository } from '../repositories/job.repository';
import { QueueRepository } from '../repositories/queue.repository';
import { ProjectRepository } from '../repositories/project.repository';
import { ScheduledJobRepository } from '../repositories/scheduled-job.repository';
import { BatchRepository } from '../repositories/batch.repository';
import { ForbiddenError, NotFoundError, BadRequestError } from '../utils/errors';
import cronParser from 'cron-parser';

export class JobService {
  private readonly jobRepo = new JobRepository();
  private readonly queueRepo = new QueueRepository();
  private readonly projectRepo = new ProjectRepository();
  private readonly scheduledRepo = new ScheduledJobRepository();
  private readonly batchRepo = new BatchRepository();

  // Create immediate, delayed, or scheduled task entries
  async createJob(
    data: {
      queueId: string;
      payload: unknown;
      priority?: number;
      maxAttempts?: number;
      delayMs?: number;
      runAt?: string;
    },
    userOrgId: string,
  ) {
    const queue = await this.queueRepo.findById(data.queueId);
    if (!queue) {
      throw new NotFoundError('Target queue not found');
    }
    // Verify project/queue matches user organization to prevent data injection
    if (queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this queue');
    }

    let runAt = new Date();
    if (data.delayMs !== undefined) {
      runAt = new Date(Date.now() + data.delayMs);
    } else if (data.runAt !== undefined) {
      runAt = new Date(data.runAt);
    }

    // Set scheduling status tags to block workers from immediate execution polling
    const status = runAt > new Date() ? 'SCHEDULED' : 'QUEUED';

    return this.jobRepo.create({
      queueId: data.queueId,
      payload: data.payload,
      priority: data.priority,
      maxAttempts: data.maxAttempts,
      runAt,
      status,
    });
  }

  // Create transactional batches linking groups of jobs to prevent partial inserts
  async createBatch(
    data: {
      name: string;
      projectId: string;
      jobs: {
        queueId: string;
        payload: unknown;
        priority?: number;
        maxAttempts?: number;
        delayMs?: number;
        runAt?: string;
      }[];
    },
    userOrgId: string,
  ) {
    const project = await this.projectRepo.findById(data.projectId);
    if (!project) {
      throw new NotFoundError('Parent project not found');
    }
    if (project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this project workspace');
    }

    // Validate that all referenced queues exist and belong to the correct tenant organization
    for (const job of data.jobs) {
      const queue = await this.queueRepo.findById(job.queueId);
      if (!queue) {
        throw new NotFoundError(`Queue ${job.queueId} not found`);
      }
      if (queue.project.organizationId !== userOrgId) {
        throw new ForbiddenError(`You do not have permission to access queue ${job.queueId}`);
      }
    }

    const formattedJobs = data.jobs.map((job) => {
      let runAt = new Date();
      if (job.delayMs !== undefined) {
        runAt = new Date(Date.now() + job.delayMs);
      } else if (job.runAt !== undefined) {
        runAt = new Date(job.runAt);
      }
      return {
        queueId: job.queueId,
        payload: job.payload,
        priority: job.priority,
        maxAttempts: job.maxAttempts,
        runAt,
      };
    });

    return this.jobRepo.createBatchJobs(
      { name: data.name, projectId: data.projectId },
      formattedJobs,
    );
  }

  // Setup cron template settings and pre-calculate immediate execution timestamps
  async createRecurringJob(
    data: {
      name: string;
      projectId: string;
      queueId: string;
      cronExpression: string;
      payload: unknown;
      maxAttempts?: number;
    },
    userOrgId: string,
  ) {
    const project = await this.projectRepo.findById(data.projectId);
    if (!project) {
      throw new NotFoundError('Parent project not found');
    }
    if (project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this project workspace');
    }

    const queue = await this.queueRepo.findById(data.queueId);
    if (!queue) {
      throw new NotFoundError('Target queue not found');
    }
    if (queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this queue');
    }

    // Parse cron expression to calculate the next trigger time
    const interval = cronParser.parseExpression(data.cronExpression);
    const nextRunAt = interval.next().toDate();

    return this.scheduledRepo.create({
      name: data.name,
      projectId: data.projectId,
      queueId: data.queueId,
      cronExpression: data.cronExpression,
      payload: data.payload,
      maxAttempts: data.maxAttempts,
      nextRunAt,
    });
  }

  // Retrieve single job details if within tenant organization scope
  async getJob(id: string, userOrgId: string) {
    const job = await this.jobRepo.findById(id);
    if (!job) {
      throw new NotFoundError('Job not found');
    }
    if (job.queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have permission to view this job');
    }
    return job;
  }

  // Modify job configuration parameters before execution loop starts
  async updateJob(id: string, data: Partial<{ payload: unknown; priority: number; runAt: string }>, userOrgId: string) {
    const job = await this.jobRepo.findById(id);
    if (!job) {
      throw new NotFoundError('Job not found');
    }
    if (job.queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have permission to modify this job');
    }

    // Block changes to running or completed jobs to maintain state stability
    if (job.status !== 'QUEUED' && job.status !== 'SCHEDULED') {
      throw new BadRequestError(`Cannot update a job that is currently ${job.status}`);
    }

    const updateData: any = { ...data };
    if (data.runAt) {
      updateData.runAt = new Date(data.runAt);
      updateData.status = updateData.runAt > new Date() ? 'SCHEDULED' : 'QUEUED';
    }

    return this.jobRepo.update(id, updateData);
  }

  // Cancel pending tasks by flagging status to skip execution passes
  async cancelJob(id: string, userOrgId: string) {
    const job = await this.jobRepo.findById(id);
    if (!job) {
      throw new NotFoundError('Job not found');
    }
    if (job.queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have permission to cancel this job');
    }

    // Block cancellations for jobs that have finished execution
    if (job.status !== 'QUEUED' && job.status !== 'SCHEDULED') {
      throw new BadRequestError(`Cannot cancel a job that is currently ${job.status}`);
    }

    return this.jobRepo.cancel(id);
  }

  // List jobs using pagination and status filters
  async listJobs(
    params: {
      projectId?: string;
      queueId?: string;
      status?: string;
      search?: string;
      skip: number;
      limit: number;
    },
    userOrgId: string,
  ) {
    return this.jobRepo.findMany({
      organizationId: userOrgId,
      projectId: params.projectId,
      queueId: params.queueId,
      status: params.status,
      search: params.search,
      skip: params.skip,
      take: params.limit,
    });
  }

  // Seed default demonstration tasks to verify queue performance
  async seedDemoJobs(projectId: string, userOrgId: string) {
    const project = await this.projectRepo.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this project workspace');
    }

    // Provision fallback demo queues if missing
    let queues = await this.queueRepo.findMany(projectId, 0, 10);
    if (queues.length === 0) {
      let defaultPolicy = await this.retryPolicyRepo.findByName('System Default Policy');
      if (!defaultPolicy) {
        defaultPolicy = await this.retryPolicyRepo.createDefault();
      }
      const demoQueue = await this.queueRepo.create({
        name: 'default-demo-queue',
        projectId,
        priority: 5,
        concurrencyLimit: 5,
        retryPolicyId: defaultPolicy.id,
      });
      queues = [demoQueue];
    }

    const targetQueueId = queues[0].id;

    // Build mock job types representing standard asynchronous business tasks
    const mockJobsList = [
      {
        queueId: targetQueueId,
        payload: {
          taskName: 'Email Delivery',
          details: 'Simulated onboarding email dispatch',
          recipient: 'new-user@example.com',
          templateId: 'onboarding-v1',
        },
        priority: 3,
        maxAttempts: 3,
      },
      {
        queueId: targetQueueId,
        payload: {
          taskName: 'API Request',
          details: 'Simulated API webhook post trigger',
          webhookUrl: 'https://api.example.com/webhooks/receiver',
          method: 'POST',
        },
        priority: 2,
        maxAttempts: 4,
      },
      {
        queueId: targetQueueId,
        payload: {
          taskName: 'Image Processing',
          details: 'Simulated image compression pipeline',
          sourceUrl: 'https://images.example.com/uploads/photo-12.png',
          actions: ['compress', 'crop', 'watermark'],
        },
        priority: 4,
        maxAttempts: 3,
      },
      {
        queueId: targetQueueId,
        payload: {
          taskName: 'Report Generation',
          details: 'Simulated monthly compliance PDF compile',
          reportType: 'monthly-compliance',
          exportFormat: 'PDF',
        },
        priority: 5,
        maxAttempts: 2,
      },
    ];

    const seededJobs = await Promise.all(
      mockJobsList.map((job) =>
        this.jobRepo.create({
          queueId: job.queueId,
          payload: job.payload,
          priority: job.priority,
          maxAttempts: job.maxAttempts,
          status: 'QUEUED',
        }),
      ),
    );

    return {
      message: 'Demo jobs seeded successfully',
      seededCount: seededJobs.length,
      jobs: seededJobs.map((j) => ({ id: j.id, type: (j.payload as any).taskName, status: j.status })),
    };
  }
}

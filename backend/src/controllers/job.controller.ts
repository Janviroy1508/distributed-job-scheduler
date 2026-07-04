import { Request, Response, NextFunction } from 'express';
import { JobService } from '../services/job.service';
import { createJobSchema, createBatchJobSchema, createRecurringJobSchema, updateJobSchema } from '../validators/job.validator';
import { logger } from '../utils/logger';
import { BadRequestError } from '../utils/errors';

export class JobController {
  private readonly jobService = new JobService();

  // Create a new task (immediate, delayed, or scheduled)
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      logger.debug(`[JobCtrl] Create job request for organization: ${orgId}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const validatedInput = createJobSchema.parse(req.body);
      const job = await this.jobService.createJob(validatedInput, orgId);

      res.status(201).json({ job });
    } catch (error) {
      next(error);
    }
  };

  // Create a batch execution containing multiple jobs inside a single transaction
  createBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      logger.debug(`[JobCtrl] Create batch jobs request for organization: ${orgId}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const validatedInput = createBatchJobSchema.parse(req.body);
      const result = await this.jobService.createBatch(validatedInput, orgId);

      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  // Configure a recurring cron template to automatically spawn jobs
  createRecurring = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      logger.debug(`[JobCtrl] Create recurring job request for organization: ${orgId}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const validatedInput = createRecurringJobSchema.parse(req.body);
      const scheduledJob = await this.jobService.createRecurringJob(validatedInput, orgId);

      res.status(201).json({ scheduledJob });
    } catch (error) {
      next(error);
    }
  };

  // Retrieve details for a specific job execution
  get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[JobCtrl] Get job details for ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const job = await this.jobService.getJob(id, orgId);
      res.status(200).json({ job });
    } catch (error) {
      next(error);
    }
  };

  // Modify job configuration parameters (priority, run timing) before processing
  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[JobCtrl] Update job config for ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const validatedInput = updateJobSchema.parse(req.body);
      const updatedJob = await this.jobService.updateJob(id, validatedInput, orgId);

      res.status(200).json({ job: updatedJob });
    } catch (error) {
      next(error);
    }
  };

  // Cancel queued or scheduled tasks to skip processing passes
  cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[JobCtrl] Cancel job ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const cancelledJob = await this.jobService.cancelJob(id, orgId);
      res.status(200).json({ job: cancelledJob, message: 'Job cancelled successfully' });
    } catch (error) {
      next(error);
    }
  };

  // Retrieve a paginated, filtered list of jobs owned by the tenant organization
  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      const projectId = req.query.projectId as string | undefined;
      const queueId = req.query.queueId as string | undefined;
      const status = req.query.status as string | undefined;
      const search = req.query.search as string | undefined;
      const skip = parseInt(req.query.skip as string) || 0;
      const limit = parseInt(req.query.limit as string) || 10;

      logger.debug(`[JobCtrl] List jobs. Skip: ${skip}, Limit: ${limit}, Status: ${status}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const jobs = await this.jobService.listJobs(
        { projectId, queueId, status, search, skip, limit },
        orgId,
      );

      res.status(200).json({ jobs, count: jobs.length });
    } catch (error) {
      next(error);
    }
  };

  // Seed demonstration jobs to verify queue operations and layouts
  seedDemo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      const projectId = req.query.projectId as string;
      logger.debug(`[JobCtrl] Seed demo jobs for project: ${projectId} under org: ${orgId}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }
      if (!projectId) {
        throw new BadRequestError('Query parameter projectId is required to seed demo jobs');
      }

      const result = await this.jobService.seedDemoJobs(projectId, orgId);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };
}

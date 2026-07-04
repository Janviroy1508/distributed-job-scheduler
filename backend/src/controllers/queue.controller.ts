import { Request, Response, NextFunction } from 'express';
import { QueueService } from '../services/queue.service';
import { createQueueSchema, updateQueueSchema } from '../validators/queue.validator';
import { logger } from '../utils/logger';
import { BadRequestError } from '../utils/errors';

export class QueueController {
  private readonly queueService = new QueueService();

  // Create a new queue and associate it with backoff retry parameters
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      logger.debug(`[QueueCtrl] Create queue request by user organization: ${orgId}`);

      if (!orgId) {
        throw new BadRequestError('User session is missing tenant mapping data');
      }

      const validatedInput = createQueueSchema.parse(req.body);
      const queue = await this.queueService.createQueue(validatedInput, orgId);

      res.status(201).json({ queue });
    } catch (error) {
      next(error);
    }
  };

  // Fetch details for a specific queue record
  get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[QueueCtrl] Get queue details for ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User session is missing tenant mapping data');
      }

      const queue = await this.queueService.getQueue(id, orgId);
      res.status(200).json({ queue });
    } catch (error) {
      next(error);
    }
  };

  // Modify queue limits or adjust state flags (pause/resume)
  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[QueueCtrl] Update queue ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User session is missing tenant mapping data');
      }

      const validatedInput = updateQueueSchema.parse(req.body);
      const updatedQueue = await this.queueService.updateQueue(id, validatedInput, orgId);

      res.status(200).json({ queue: updatedQueue });
    } catch (error) {
      next(error);
    }
  };

  // Discard queue specifications and purge associated tables
  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[QueueCtrl] Delete queue ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User session is missing tenant mapping data');
      }

      await this.queueService.deleteQueue(id, orgId);
      res.status(200).json({ message: 'Queue deleted successfully' });
    } catch (error) {
      next(error);
    }
  };

  // Retrieve paginated queues configured inside a project workspace
  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      const projectId = req.query.projectId as string;
      const skip = parseInt(req.query.skip as string) || 0;
      const limit = parseInt(req.query.limit as string) || 10;

      logger.debug(`[QueueCtrl] List queues for project: ${projectId}, skip: ${skip}, limit: ${limit}`);

      if (!orgId) {
        throw new BadRequestError('User session is missing tenant mapping data');
      }
      if (!projectId) {
        throw new BadRequestError('Query parameter projectId is required');
      }

      const queues = await this.queueService.listQueues(projectId, skip, limit, orgId);
      res.status(200).json({ queues, count: queues.length });
    } catch (error) {
      next(error);
    }
  };

  // Gather aggregated statistics describing task states inside this queue
  getStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[QueueCtrl] Get statistics for queue ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User session is missing tenant mapping data');
      }

      const stats = await this.queueService.getQueueStats(id, orgId);
      res.status(200).json({ statistics: stats });
    } catch (error) {
      next(error);
    }
  };
}

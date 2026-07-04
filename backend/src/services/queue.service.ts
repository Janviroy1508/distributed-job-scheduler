import { QueueRepository } from '../repositories/queue.repository';
import { ProjectRepository } from '../repositories/project.repository';
import { RetryPolicyRepository } from '../repositories/retry-policy.repository';
import { ForbiddenError, NotFoundError, ConflictError, BadRequestError } from '../utils/errors';

export class QueueService {
  private readonly queueRepo = new QueueRepository();
  private readonly projectRepo = new ProjectRepository();
  private readonly retryPolicyRepo = new RetryPolicyRepository();

  // Validate double-level ownership to shield databases from cross-tenant operations
  async createQueue(
    data: {
      name: string;
      projectId: string;
      priority?: number;
      concurrencyLimit?: number;
      retryPolicyId?: string;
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

    const existingQueue = await this.queueRepo.findByNameAndProject(data.name, data.projectId);
    if (existingQueue) {
      throw new ConflictError('A queue with this name already exists in this project');
    }

    let retryPolicyId = data.retryPolicyId;

    // Verify or fall back to system default policies during setup
    if (!retryPolicyId) {
      let defaultPolicy = await this.retryPolicyRepo.findByName('System Default Policy');
      if (!defaultPolicy) {
        defaultPolicy = await this.retryPolicyRepo.createDefault();
      }
      retryPolicyId = defaultPolicy.id;
    } else {
      const policy = await this.retryPolicyRepo.findById(retryPolicyId);
      if (!policy) {
        throw new BadRequestError('Provided retryPolicyId does not exist');
      }
    }

    return this.queueRepo.create({
      name: data.name,
      projectId: data.projectId,
      priority: data.priority ?? 1,
      concurrencyLimit: data.concurrencyLimit ?? 5,
      retryPolicyId,
    });
  }

  // Fetch details only if the parent project fits organization bounds
  async getQueue(id: string, userOrgId: string) {
    const queue = await this.queueRepo.findById(id);
    if (!queue) {
      throw new NotFoundError('Queue not found');
    }
    if (queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this queue');
    }
    return queue;
  }

  // Update queue settings after checking organization boundaries
  async updateQueue(
    id: string,
    data: Partial<{
      name: string;
      priority: number;
      concurrencyLimit: number;
      isPaused: boolean;
      retryPolicyId: string;
    }>,
    userOrgId: string,
  ) {
    const queue = await this.queueRepo.findById(id);
    if (!queue) {
      throw new NotFoundError('Queue not found');
    }
    if (queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have permission to modify this queue');
    }

    if (data.retryPolicyId) {
      const policy = await this.retryPolicyRepo.findById(data.retryPolicyId);
      if (!policy) {
        throw new BadRequestError('Provided retryPolicyId does not exist');
      }
    }

    return this.queueRepo.update(id, data);
  }

  // Purge queue configurations if organization boundaries match
  async deleteQueue(id: string, userOrgId: string) {
    const queue = await this.queueRepo.findById(id);
    if (!queue) {
      throw new NotFoundError('Queue not found');
    }
    if (queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have permission to delete this queue');
    }
    return this.queueRepo.delete(id);
  }

  // List all queues mapped strictly to a project if ownership fits
  async listQueues(projectId: string, skip: number, limit: number, userOrgId: string) {
    const project = await this.projectRepo.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this project workspace');
    }
    return this.queueRepo.findMany(projectId, skip, limit);
  }

  // Calculate success rates and load factors for real-time monitoring
  async getQueueStats(id: string, userOrgId: string) {
    const queue = await this.queueRepo.findById(id);
    if (!queue) {
      throw new NotFoundError('Queue not found');
    }
    if (queue.project.organizationId !== userOrgId) {
      throw new ForbiddenError('You do not have access to this queue statistics');
    }
    return this.queueRepo.getQueueStats(id);
  }
}

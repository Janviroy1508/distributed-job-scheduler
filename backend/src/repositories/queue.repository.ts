import { prisma } from '../utils/db';

export class QueueRepository {
  // Pull queue settings and join parent project mappings for ownership verification
  async findById(id: string) {
    return prisma.queue.findUnique({
      where: { id },
      include: { project: true },
    });
  }

  // Check if a queue name is already taken inside the project namespace boundary
  async findByNameAndProject(name: string, projectId: string) {
    return prisma.queue.findUnique({
      where: {
        projectId_name: {
          projectId,
          name,
        },
      },
    });
  }

  // Provision new queues bound to projects and retry policies
  async create(data: {
    name: string;
    projectId: string;
    priority: number;
    concurrencyLimit: number;
    retryPolicyId: string;
  }) {
    return prisma.queue.create({
      data,
      include: { retryPolicy: true },
    });
  }

  // Apply configuration updates to queues (priority, concurrency, pause state)
  async update(
    id: string,
    data: Partial<{
      name: string;
      priority: number;
      concurrencyLimit: number;
      isPaused: boolean;
      retryPolicyId: string;
    }>,
  ) {
    return prisma.queue.update({
      where: { id },
      data,
      include: { retryPolicy: true },
    });
  }

  // Remove queue and cascade delete all child tasks
  async delete(id: string) {
    return prisma.queue.delete({
      where: { id },
    });
  }

  // List all queues belonging strictly to a parent project workspace
  async findMany(projectId: string, skip: number, take: number) {
    return prisma.queue.findMany({
      where: { projectId },
      skip,
      take,
      orderBy: { priority: 'desc' },
      include: { retryPolicy: true },
    });
  }

  // Aggregate job counts by status to feed real-time monitoring graphs
  async getQueueStats(queueId: string) {
    const jobCounts = await prisma.job.groupBy({
      by: ['status'],
      where: { queueId },
      _count: true,
    });

    const statsMap: Record<string, number> = {
      QUEUED: 0,
      SCHEDULED: 0,
      CLAIMED: 0,
      RUNNING: 0,
      COMPLETED: 0,
      FAILED: 0,
      CANCELLED: 0,
    };

    jobCounts.forEach((group) => {
      statsMap[group.status] = group._count;
    });

    const total = Object.values(statsMap).reduce((sum, count) => sum + count, 0);

    return {
      queueId,
      jobStatusCounts: statsMap,
      totalJobs: total,
      successRate: total > 0 ? statsMap.COMPLETED / total : 0,
      failureRate: total > 0 ? statsMap.FAILED / total : 0,
    };
  }
}

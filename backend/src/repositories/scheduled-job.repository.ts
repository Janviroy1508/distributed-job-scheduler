import { prisma } from '../utils/db';

export class ScheduledJobRepository {
  // Retrieve cron configurations to schedule next executions
  async findById(id: string) {
    return prisma.scheduledJob.findUnique({
      where: { id },
      include: { project: true },
    });
  }

  // Register recurring job profiles inside project boundaries
  async create(data: {
    name: string;
    projectId: string;
    queueId: string;
    cronExpression: string;
    payload: unknown;
    maxAttempts?: number;
    nextRunAt: Date;
  }) {
    return prisma.scheduledJob.create({
      data: {
        name: data.name,
        projectId: data.projectId,
        queueId: data.queueId,
        cronExpression: data.cronExpression,
        payload: data.payload as any,
        maxAttempts: data.maxAttempts ?? 3,
        nextRunAt: data.nextRunAt,
        isActive: true,
      },
    });
  }

  // Update cron status variables or set next run calculation marks
  async update(
    id: string,
    data: Partial<{
      name: string;
      cronExpression: string;
      payload: unknown;
      maxAttempts: number;
      isActive: boolean;
      nextRunAt: Date | null;
      lastRunAt: Date;
    }>,
  ) {
    return prisma.scheduledJob.update({
      where: { id },
      data: data as any,
    });
  }

  // Remove recurring schedules from the active scan loop
  async delete(id: string) {
    return prisma.scheduledJob.delete({
      where: { id },
    });
  }

  // List all recurring templates mapped to a project boundary
  async findMany(projectId: string, skip: number, take: number) {
    return prisma.scheduledJob.findMany({
      where: { projectId },
      skip,
      take,
      orderBy: { createdAt: 'desc' },
    });
  }
}

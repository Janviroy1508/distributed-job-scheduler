import { prisma } from '../utils/db';

export class BatchRepository {
  // Pull batch metrics and parent project to run ownership verification checks
  async findById(id: string) {
    return prisma.batch.findUnique({
      where: { id },
      include: { project: true },
    });
  }

  // Provision new batch tracking coordinates within project boundaries
  async create(name: string, projectId: string, totalJobs: number) {
    return prisma.batch.create({
      data: {
        name,
        projectId,
        totalJobs,
        status: 'PENDING',
      },
    });
  }

  // Atomically modify completed/failed counts and resolve overall status transitions
  async incrementProgress(id: string, field: 'completedJobs' | 'failedJobs') {
    const batch = await prisma.batch.findUnique({ where: { id } });
    if (!batch) return null;

    const data: Record<string, unknown> = {};
    data[field] = { increment: 1 };

    // Check if updating this metric completes the entire set of jobs
    const currentCompleted = batch.completedJobs + (field === 'completedJobs' ? 1 : 0);
    const currentFailed = batch.failedJobs + (field === 'failedJobs' ? 1 : 0);
    
    if (currentCompleted + currentFailed >= batch.totalJobs) {
      data.status = currentFailed > 0 ? 'FAILED' : 'COMPLETED';
    } else {
      data.status = 'RUNNING';
    }

    return prisma.batch.update({
      where: { id },
      data,
    });
  }
}

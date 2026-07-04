import { prisma } from '../utils/db';

export class WorkerRepository {
  // Register worker node in the database at startup
  async register(name: string, concurrencyLimit: number) {
    return prisma.worker.create({
      data: {
        name,
        status: 'ACTIVE',
        concurrencyLimit,
        lastSeenAt: new Date(),
      },
    });
  }

  // Update worker heartbeat timestamp to prevent reaper from reclaiming tasks
  async keepAlive(id: string) {
    return prisma.worker.update({
      where: { id },
      data: {
        lastSeenAt: new Date(),
        status: 'ACTIVE',
      },
    });
  }

  // Mark worker node offline during graceful shutdown
  async setOffline(id: string) {
    return prisma.worker.update({
      where: { id },
      data: {
        status: 'INACTIVE',
      },
    });
  }

  // Record resource utilization metrics for system load analytics
  async logHeartbeat(data: {
    workerId: string;
    cpuUsagePercent?: number;
    memoryUsageBytes?: bigint;
    activeJobsCount: number;
  }) {
    return prisma.workerHeartbeat.create({
      data: {
        workerId: data.workerId,
        cpuUsagePercent: data.cpuUsagePercent,
        memoryUsageBytes: data.memoryUsageBytes,
        activeJobsCount: data.activeJobsCount,
      },
    });
  }

  // Find workers that have missed heartbeat thresholds to reclaim their jobs
  async findStaleWorkers(thresholdDate: Date) {
    return prisma.worker.findMany({
      where: {
        status: 'ACTIVE',
        lastSeenAt: { lt: thresholdDate },
      },
    });
  }

  // Update statuses for workers that crashed
  async markWorkersInactive(ids: string[]) {
    return prisma.worker.updateMany({
      where: { id: { in: ids } },
      data: { status: 'INACTIVE' },
    });
  }
}

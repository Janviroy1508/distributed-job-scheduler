import { prisma } from '../utils/db';
import { Prisma } from '@prisma/client';

export class JobRepository {
  // Retrieve job details and join parent schemas to audit ownership structures
  async findById(id: string) {
    return prisma.job.findUnique({
      where: { id },
      include: {
        queue: {
          include: {
            project: true,
          },
        },
        executions: {
          orderBy: { startedAt: 'desc' },
        },
      },
    });
  }

  // Create single job entries inside queue channels
  async create(data: {
    queueId: string;
    payload: unknown;
    priority?: number;
    runAt?: Date;
    maxAttempts?: number;
    status?: string;
    batchId?: string;
  }) {
    return prisma.job.create({
      data: {
        queueId: data.queueId,
        payload: data.payload as any,
        priority: data.priority ?? 1,
        runAt: data.runAt ?? new Date(),
        maxAttempts: data.maxAttempts ?? 3,
        status: data.status ?? 'QUEUED',
        batchId: data.batchId,
      },
      include: { queue: true },
    });
  }

  // Bulk create multiple jobs linked to a batch using transactions to prevent partial writes
  async createBatchJobs(
    batchData: { name: string; projectId: string },
    jobs: { queueId: string; payload: unknown; priority?: number; runAt?: Date; maxAttempts?: number }[],
  ) {
    return prisma.$transaction(async (tx) => {
      const batch = await tx.batch.create({
        data: {
          name: batchData.name,
          projectId: batchData.projectId,
          totalJobs: jobs.length,
          status: 'PENDING',
        },
      });

      const createdJobs = await Promise.all(
        jobs.map((job) =>
          tx.job.create({
            data: {
              queueId: job.queueId,
              payload: job.payload as any,
              priority: job.priority ?? 1,
              runAt: job.runAt ?? new Date(),
              maxAttempts: job.maxAttempts ?? 3,
              status: 'QUEUED',
              batchId: batch.id,
            },
          }),
        ),
      );

      return { batch, jobs: createdJobs };
    });
  }

  // Update job properties (status, run timing, attempts counters)
  async update(
    id: string,
    data: Partial<{
      status: string;
      payload: unknown;
      priority: number;
      runAt: Date;
      attemptsCount: number;
      maxAttempts: number;
      claimedByWorkerId: string | null;
      claimedAt: Date | null;
      lastHeartbeatAt: Date | null;
      completedAt: Date | null;
      failedAt: Date | null;
    }>,
  ) {
    return prisma.job.update({
      where: { id },
      data: data as any,
      include: { queue: true },
    });
  }

  // Atomically select and lock the next eligible task using SKIP LOCKED to ensure true lock-free queues
  async claimNextJob(workerId: string) {
    const rawJobs = await prisma.$queryRawUnsafe<any[]>(`
      UPDATE "jobs"
      SET 
        "status" = 'CLAIMED',
        "claimed_by_worker_id" = $1::uuid,
        "claimed_at" = NOW(),
        "last_heartbeat_at" = NOW(),
        "attempts_count" = "attempts_count" + 1
      WHERE "id" = (
        SELECT j."id"
        FROM "jobs" j
        JOIN "queues" q ON j."queue_id" = q."id"
        WHERE j."status" IN ('QUEUED', 'SCHEDULED')
          AND (j."run_at" IS NULL OR j."run_at" <= NOW())
          AND q."is_paused" = FALSE
          AND (
            SELECT COUNT(*)
            FROM "jobs" r
            WHERE r."queue_id" = j."queue_id"
              AND r."status" IN ('CLAIMED', 'RUNNING')
          ) < q."concurrency_limit"
        ORDER BY q."priority" DESC, j."priority" DESC, j."created_at" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      )
      RETURNING *;
    `, workerId);

    return rawJobs.length > 0 ? rawJobs[0] : null;
  }

  // Cancel pending/scheduled jobs by setting state flags
  async cancel(id: string) {
    return prisma.job.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }

  // Remove job entries from configurations
  async delete(id: string) {
    return prisma.job.delete({
      where: { id },
    });
  }

  // Search and filter job records scoped strictly to organization boundaries
  async findMany(params: {
    organizationId: string;
    projectId?: string;
    queueId?: string;
    status?: string;
    search?: string;
    skip: number;
    take: number;
  }) {
    const whereClause: Prisma.JobWhereInput = {
      queue: {
        project: {
          organizationId: params.organizationId,
          id: params.projectId,
        },
        id: params.queueId,
      },
      status: params.status,
    };

    // Filter payload content using json matches if keywords are provided
    if (params.search) {
      whereClause.OR = [
        { id: { contains: params.search, mode: 'insensitive' } as any }, // UUID matching fallback
        {
          payload: {
            path: ['taskName'],
            string_contains: params.search,
          },
        },
        {
          payload: {
            path: ['details'],
            string_contains: params.search,
          },
        },
      ];
    }

    return prisma.job.findMany({
      where: whereClause,
      skip: params.skip,
      take: params.take,
      orderBy: { createdAt: 'desc' },
      include: {
        queue: {
          include: { project: true },
        },
      },
    });
  }
}

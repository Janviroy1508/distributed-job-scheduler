import { prisma } from '../utils/db';

export class JobExecutionRepository {
  // Record the start of a job execution run attempt
  async createExecution(data: { jobId: string; workerId: string; attemptNumber: number }) {
    return prisma.jobExecution.create({
      data: {
        jobId: data.jobId,
        workerId: data.workerId,
        attemptNumber: data.attemptNumber,
        status: 'RUNNING',
      },
    });
  }

  // Record completion metrics (duration, exit status, errors) for an attempt
  async updateExecution(
    id: string,
    status: 'SUCCESS' | 'FAILURE',
    durationMs: number,
    errorMessage?: string,
  ) {
    return prisma.jobExecution.update({
      where: { id },
      data: {
        status,
        durationMs,
        errorMessage,
        finishedAt: new Date(),
      },
    });
  }

  // Log runtime events emitted during job execution
  async writeLog(jobExecutionId: string, level: 'INFO' | 'WARN' | 'ERROR', message: string) {
    return prisma.jobLog.create({
      data: {
        jobExecutionId,
        level,
        message,
      },
    });
  }
}

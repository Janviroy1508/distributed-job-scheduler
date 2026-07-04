import { prisma } from '../utils/db';

export class RetryPolicyRepository {
  // Retrieve policy config details to assign to queues
  async findById(id: string) {
    return prisma.retryPolicy.findUnique({
      where: { id },
    });
  }

  // Fetch or seed a system default backoff policy if none is selected
  async findByName(name: string) {
    return prisma.retryPolicy.findFirst({
      where: { name },
    });
  }

  // Provision fallback backoff parameters to prevent queue creation failure
  async createDefault() {
    return prisma.retryPolicy.create({
      data: {
        name: 'System Default Policy',
        strategy: 'EXPONENTIAL',
        baseDelayMs: 1000,
        maxDelayMs: 60000,
        factor: 2.0,
      },
    });
  }
}

import { Router } from 'express';
import { prisma } from '../utils/db';
import { authenticate } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

const router = Router();

// Protect DLQ management endpoints behind user authorization gates
router.use(authenticate);

// List all Dead Letter Queue entries scoped to user organization
router.get('/', async (req, res, next) => {
  try {
    const orgId = req.user?.organizationId;
    logger.debug(`[DLQRouter] Listing DLQ entries for organization: ${orgId}`);

    const dlqItems = await prisma.deadLetterQueue.findMany({
      where: {
        queue: {
          project: {
            organizationId: orgId,
          },
        },
      },
      include: {
        queue: {
          include: { project: true },
        },
        job: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ dlqItems, count: dlqItems.length });
  } catch (error) {
    next(error);
  }
});

// Replay/Re-enqueue a failed job, resetting attempts count
router.post('/:id/replay', async (req, res, next) => {
  try {
    const { id } = req.params;
    logger.info(`[DLQRouter] Replaying dead letter queue item: ${id}`);

    const item = await prisma.deadLetterQueue.findUnique({
      where: { id },
      include: { job: true },
    });

    if (!item) {
      return res.status(404).json({ message: 'DLQ item not found' });
    }

    await prisma.$transaction(async (tx) => {
      // Reset attempts and queue the job back for workers to claim
      await tx.job.update({
        where: { id: item.jobId },
        data: {
          status: 'QUEUED',
          attemptsCount: 0,
          failedAt: null,
          runAt: new Date(),
        },
      });

      // Clear the DLQ record
      await tx.deadLetterQueue.delete({
        where: { id },
      });
    });

    res.status(200).json({ message: 'Job replayed and scheduled successfully' });
  } catch (error) {
    next(error);
  }
});

// Delete a Dead Letter Queue entry (discarding the job)
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    logger.info(`[DLQRouter] Discarding dead letter queue item: ${id}`);

    await prisma.deadLetterQueue.delete({
      where: { id },
    });

    res.status(200).json({ message: 'DLQ item deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;

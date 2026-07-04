import { Router } from 'express';
import { prisma } from '../utils/db';
import { authenticate } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

const router = Router();

// Protect worker registries behind active user session verifications
router.use(authenticate);

// Return list of active running worker nodes for observability portals
router.get('/', async (req, res, next) => {
  try {
    logger.debug('[WorkerRouter] Listing workers...');
    const workers = await prisma.worker.findMany({
      orderBy: { lastSeenAt: 'desc' },
      include: {
        heartbeats: {
          take: 5,
          orderBy: { timestamp: 'desc' },
        },
      },
    });

    res.status(200).json({ workers, count: workers.length });
  } catch (error) {
    next(error);
  }
});

export default router;

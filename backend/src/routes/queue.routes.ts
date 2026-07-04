import { Router } from 'express';
import { QueueController } from '../controllers/queue.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
const queueController = new QueueController();

// Protect all queue routes behind valid bearer session tokens
router.use(authenticate);

// Bind queue creation queries
router.post('/', queueController.create);

// Bind list searches belonging to parent project boundaries
router.get('/', queueController.list);

// Bind queries for details of specific queues
router.get('/:id', queueController.get);

// Bind updates for adjusting configuration details (priority, concurrency, pause)
router.put('/:id', queueController.update);

// Bind requests for purging queue definitions
router.delete('/:id', queueController.delete);

// Bind monitoring requests for loading throughput success ratios
router.get('/:id/stats', queueController.getStats);

export default router;

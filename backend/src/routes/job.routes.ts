import { Router } from 'express';
import { JobController } from '../controllers/job.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
const jobController = new JobController();

// Protect all job routes behind valid bearer session tokens
router.use(authenticate);

// Bind single task enqueues (immediate, delayed, scheduled)
router.post('/', jobController.create);

// Bind transactional bulk job enqueues (batch)
router.post('/batch', jobController.createBatch);

// Bind recurring cron template creations
router.post('/recurring', jobController.createRecurring);

// Bind demonstration tasks seeding handlers
router.post('/seed', jobController.seedDemo);

// Bind queries for searching and filtering active task logs
router.get('/', jobController.list);

// Bind queries for specific job executions
router.get('/:id', jobController.get);

// Bind updates for adjusting task priority or timing marks before execution runs
router.put('/:id', jobController.update);

// Bind cancellation handlers to skip task execution runs
router.post('/:id/cancel', jobController.cancel);

export default router;

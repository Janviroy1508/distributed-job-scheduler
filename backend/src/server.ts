import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import authRouter from './routes/auth.routes';
import organizationRouter from './routes/organization.routes';
import projectRouter from './routes/project.routes';
import queueRouter from './routes/queue.routes';
import jobRouter from './routes/job.routes';
import workerRouter from './routes/worker.routes';
import dlqRouter from './routes/dlq.routes';
import { errorHandler } from './middleware/error.middleware';
import { schedulerEngine } from './scheduler';

// Load variables from local storage configuration first
dotenv.config();

const app = express();
const port = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

// Partition routing layers to isolate operational boundaries
app.use('/api/auth', authRouter);
app.use('/api/organizations', organizationRouter);
app.use('/api/projects', projectRouter);
app.use('/api/queues', queueRouter);
app.use('/api/jobs', jobRouter);
app.use('/api/workers', workerRouter);
app.use('/api/dlq', dlqRouter);

// Set up server health query point
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'distributed-job-scheduler-backend' });
});

// Capture all unhandled operational failures globally
app.use(errorHandler);

// Trigger scheduled spawners and stale reaper loops at server boot
schedulerEngine.start();

const server = app.listen(port, () => {
  console.log(`[Server] Distributed Job Scheduler API running on port ${port}`);
});

// Gracefully drain intervals when node finishes execution
const gracefulServerShutdown = () => {
  console.warn('[Server] SIGINT/SIGTERM received. Cleaning intervals...');
  schedulerEngine.stop();
  server.close(() => {
    console.log('[Server] Server closed. Exiting process.');
    process.exit(0);
  });
};

process.on('SIGINT', gracefulServerShutdown);
process.on('SIGTERM', gracefulServerShutdown);

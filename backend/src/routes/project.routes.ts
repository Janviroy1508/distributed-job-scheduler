import { Router } from 'express';
import { ProjectController } from '../controllers/project.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
const projectController = new ProjectController();

// Restrict all project actions to authenticated requests
router.use(authenticate);

// Bind queries for creating projects under tenant scope
router.post('/', projectController.create);

// Bind queries for viewing specific projects
router.get('/:id', projectController.get);

// Bind modifications for renaming projects
router.put('/:id', projectController.update);

// Bind purges for deleting projects and child logs
router.delete('/:id', projectController.delete);

// Bind searches for fetching lists of projects owned by the tenant
router.get('/', projectController.list);

export default router;

import { Router } from 'express';
import { OrganizationController } from '../controllers/organization.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();
const orgController = new OrganizationController();

// Restrict all organization actions to authenticated requests
router.use(authenticate);

// Bind queries for viewing organization structures
router.get('/:id', orgController.get);

// Bind modifications for updating organization profiles
router.put('/:id', orgController.update);

// Bind purges for removing organization workspaces
router.delete('/:id', orgController.delete);

// Bind globally visible organizational directories for root admins
router.get('/', orgController.list);

export default router;

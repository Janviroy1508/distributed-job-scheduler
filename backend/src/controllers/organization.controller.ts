import { Request, Response, NextFunction } from 'express';
import { OrganizationService } from '../services/organization.service';
import { updateOrganizationSchema } from '../validators/organization.validator';
import { logger } from '../utils/logger';
import { BadRequestError } from '../utils/errors';

export class OrganizationController {
  private readonly orgService = new OrganizationService();

  // Retrieve details for a single organization after verifying authorization
  get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const userOrgId = req.user?.organizationId;
      
      logger.debug(`[OrgCtrl] Get organization details for ID: ${id} by user: ${req.user?.email}`);
      
      if (!userOrgId) {
        throw new BadRequestError('User session lacks active organization assignment');
      }

      const org = await this.orgService.getOrganization(id, userOrgId);
      res.status(200).json({ organization: org });
    } catch (error) {
      next(error);
    }
  };

  // Process tenant profile edits for authorized administrator requests
  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const userOrgId = req.user?.organizationId;
      const userRole = req.user?.role;

      logger.debug(`[OrgCtrl] Update organization details for ID: ${id}`);

      if (!userOrgId || !userRole) {
        throw new BadRequestError('User context is missing session permissions');
      }

      const validatedInput = updateOrganizationSchema.parse(req.body);
      const updatedOrg = await this.orgService.updateOrganization(
        id,
        validatedInput.name,
        userOrgId,
        userRole,
      );

      res.status(200).json({ organization: updatedOrg });
    } catch (error) {
      next(error);
    }
  };

  // Finalize tenant cleanup tasks for offboarded administrators
  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const userOrgId = req.user?.organizationId;
      const userRole = req.user?.role;

      logger.debug(`[OrgCtrl] Delete organization ID: ${id}`);

      if (!userOrgId || !userRole) {
        throw new BadRequestError('User context is missing session permissions');
      }

      await this.orgService.deleteOrganization(id, userOrgId, userRole);
      res.status(200).json({ message: 'Organization deleted successfully' });
    } catch (error) {
      next(error);
    }
  };

  // Serve a paginated list of all active database tenant records to superadmins
  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userRole = req.user?.role;
      const skip = parseInt(req.query.skip as string) || 0;
      const limit = parseInt(req.query.limit as string) || 10;

      logger.debug(`[OrgCtrl] List all organizations. Skip: ${skip}, Limit: ${limit}`);

      if (!userRole) {
        throw new BadRequestError('User context lacks active session definitions');
      }

      const orgs = await this.orgService.listOrganizations(skip, limit, userRole);
      res.status(200).json({ organizations: orgs, count: orgs.length });
    } catch (error) {
      next(error);
    }
  };
}

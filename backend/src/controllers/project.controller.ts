import { Request, Response, NextFunction } from 'express';
import { ProjectService } from '../services/project.service';
import { createProjectSchema, updateProjectSchema } from '../validators/project.validator';
import { logger } from '../utils/logger';
import { BadRequestError } from '../utils/errors';

export class ProjectController {
  private readonly projectService = new ProjectService();

  // Create a new project workspace under the caller's organization boundary
  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      logger.debug(`[ProjCtrl] Create project request by user organization: ${orgId}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const validatedInput = createProjectSchema.parse(req.body);
      const project = await this.projectService.createProject(validatedInput.name, orgId);

      res.status(201).json({ project });
    } catch (error) {
      next(error);
    }
  };

  // Retrieve details for a single project belonging to the user's organization
  get = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[ProjCtrl] Get project details for ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const project = await this.projectService.getProject(id, orgId);
      res.status(200).json({ project });
    } catch (error) {
      next(error);
    }
  };

  // Modify name configuration details for projects inside the organization boundary
  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[ProjCtrl] Update project ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const validatedInput = updateProjectSchema.parse(req.body);
      const updatedProject = await this.projectService.updateProject(id, validatedInput.name, orgId);

      res.status(200).json({ project: updatedProject });
    } catch (error) {
      next(error);
    }
  };

  // Permanently delete a project and discard any associated job data
  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const orgId = req.user?.organizationId;
      logger.debug(`[ProjCtrl] Delete project ID: ${id}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      await this.projectService.deleteProject(id, orgId);
      res.status(200).json({ message: 'Project deleted successfully' });
    } catch (error) {
      next(error);
    }
  };

  // Return a paginated and filtered list of project workspaces belonging to the tenant organization
  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const orgId = req.user?.organizationId;
      const skip = parseInt(req.query.skip as string) || 0;
      const limit = parseInt(req.query.limit as string) || 10;
      const search = req.query.search as string | undefined;

      logger.debug(`[ProjCtrl] List projects. Skip: ${skip}, Limit: ${limit}, Search: ${search}`);

      if (!orgId) {
        throw new BadRequestError('User context is missing tenant organization mappings');
      }

      const projects = await this.projectService.listProjects(orgId, skip, limit, search);
      res.status(200).json({ projects, count: projects.length });
    } catch (error) {
      next(error);
    }
  };
}

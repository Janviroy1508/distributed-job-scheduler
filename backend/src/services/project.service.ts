import { ProjectRepository } from '../repositories/project.repository';
import { ForbiddenError, NotFoundError } from '../utils/errors';

export class ProjectService {
  private readonly projectRepo = new ProjectRepository();

  // Create new project automatically bound to user's home tenant partition
  async createProject(name: string, organizationId: string) {
    return this.projectRepo.create(name, organizationId);
  }

  // Ensure user cannot fetch files or jobs from outside their organization
  async getProject(id: string, organizationId: string) {
    const project = await this.projectRepo.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.organizationId !== organizationId) {
      throw new ForbiddenError('You do not have access to this project');
    }
    return project;
  }

  // Verify project ownership before applying update mutations
  async updateProject(id: string, name: string, organizationId: string) {
    const project = await this.projectRepo.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.organizationId !== organizationId) {
      throw new ForbiddenError('You do not have permission to modify this project');
    }
    return this.projectRepo.update(id, name);
  }

  // Verify project ownership before purging project definitions
  async deleteProject(id: string, organizationId: string) {
    const project = await this.projectRepo.findById(id);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.organizationId !== organizationId) {
      throw new ForbiddenError('You do not have permission to delete this project');
    }
    return this.projectRepo.delete(id);
  }

  // Restrict query parameters to project entities owned by current user's organization
  async listProjects(organizationId: string, skip: number, limit: number, search?: string) {
    return this.projectRepo.findMany(organizationId, skip, limit, search);
  }
}

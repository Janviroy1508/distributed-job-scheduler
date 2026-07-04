import { prisma } from '../utils/db';

export class ProjectRepository {
  // Pull project definition details to verify ownership before mutation
  async findById(id: string) {
    return prisma.project.findUnique({
      where: { id },
    });
  }

  // Provision new isolated workspaces within an organization tenant boundary
  async create(name: string, organizationId: string) {
    return prisma.project.create({
      data: { name, organizationId },
    });
  }

  // Allow project managers to rename work spaces
  async update(id: string, name: string) {
    return prisma.project.update({
      where: { id },
      data: { name },
    });
  }

  // Remove workspace and cascade delete all child tasks
  async delete(id: string) {
    return prisma.project.delete({
      where: { id },
    });
  }

  // Query projects belonging strictly to a tenant, with offset page rules and query match parameters
  async findMany(organizationId: string, skip: number, take: number, search?: string) {
    return prisma.project.findMany({
      where: {
        organizationId,
        name: search ? { contains: search, mode: 'insensitive' } : undefined,
      },
      skip,
      take,
      orderBy: { name: 'asc' },
    });
  }
}

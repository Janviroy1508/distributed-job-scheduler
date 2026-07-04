import { prisma } from '../utils/db';

export class OrganizationRepository {
  // Validate that organizational partition exists before assigning users
  async findById(id: string) {
    return prisma.organization.findUnique({
      where: { id },
    });
  }

  // Create new tenant environment when tenant signup occurs
  async create(name: string) {
    return prisma.organization.create({
      data: { name },
    });
  }

  // Allow administrators to rename the business entity structure
  async update(id: string, name: string) {
    return prisma.organization.update({
      where: { id },
      data: { name },
    });
  }

  // Purge entire organization datasets from storage when offboarding
  async delete(id: string) {
    return prisma.organization.delete({
      where: { id },
    });
  }

  // Support paginated lookups for multi-tenant administrative portals
  async findMany(skip: number, take: number) {
    return prisma.organization.findMany({
      skip,
      take,
      orderBy: { name: 'asc' },
    });
  }
}

import { OrganizationRepository } from '../repositories/organization.repository';
import { ForbiddenError, NotFoundError } from '../utils/errors';

export class OrganizationService {
  private readonly orgRepo = new OrganizationRepository();

  // Validate tenant access permissions to prevent cross-tenant information leaks
  async getOrganization(id: string, userOrgId: string) {
    if (id !== userOrgId) {
      throw new ForbiddenError('You do not have permission to access this organization');
    }

    const org = await this.orgRepo.findById(id);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }
    return org;
  }

  // Restrict core modifications to administrator roles within the tenant boundary
  async updateOrganization(id: string, name: string, userOrgId: string, userRole: string) {
    if (id !== userOrgId) {
      throw new ForbiddenError('You do not have permission to access this organization');
    }
    if (userRole !== 'ADMIN') {
      throw new ForbiddenError('Only administrators can update the organization profile');
    }

    const org = await this.orgRepo.findById(id);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    return this.orgRepo.update(id, name);
  }

  // Block deleting organizations unless requested by a tenant admin
  async deleteOrganization(id: string, userOrgId: string, userRole: string) {
    if (id !== userOrgId) {
      throw new ForbiddenError('You do not have permission to delete this organization');
    }
    if (userRole !== 'ADMIN') {
      throw new ForbiddenError('Only administrators can delete the organization');
    }

    const org = await this.orgRepo.findById(id);
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    return this.orgRepo.delete(id);
  }

  // Restrict access to global registry lists to root-level system admin profiles
  async listOrganizations(skip: number, limit: number, userRole: string) {
    if (userRole !== 'ADMIN') {
      throw new ForbiddenError('Access to global organization lists is restricted');
    }
    return this.orgRepo.findMany(skip, limit);
  }
}

import { OrganizationService } from '../services/organization.service';
import { ProjectService } from '../services/project.service';
import { OrganizationRepository } from '../repositories/organization.repository';
import { ProjectRepository } from '../repositories/project.repository';
import { createOrganizationSchema } from '../validators/organization.validator';
import { createProjectSchema } from '../validators/project.validator';

// Define assertion helpers to prevent pulling in bulky external test runner suites
const assert = {
  equal: (actual: unknown, expected: unknown, message: string) => {
    if (actual !== expected) {
      throw new Error(`Assertion Failed: ${message}\nExpected: ${expected}\nActual: ${actual}`);
    }
  },
  throwsAsync: async (fn: () => Promise<unknown>, expectedErrorName: string, message: string) => {
    try {
      await fn();
      throw new Error(`Assertion Failed: Expected async function to throw, but it succeeded: ${message}`);
    } catch (e: unknown) {
      const err = e as Error;
      if (err.name !== expectedErrorName && err.constructor.name !== expectedErrorName) {
        throw new Error(`Assertion Failed: Expected ${expectedErrorName} but got ${err.name || err.constructor.name}`);
      }
    }
  }
};

// Main test execution harness
async function runTests() {
  console.log('=== Running Organization & Project Unit Tests (Mocked DB) ===\n');
  let passed = 0;
  let failed = 0;

  const testCases: { name: string; fn: () => void | Promise<void> }[] = [
    {
      name: 'Organization Schema - Rejects blank or empty name inputs',
      fn: () => {
        // Enforce validations to block incomplete payloads
        const invalidData = { name: '' };
        const result = createOrganizationSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Validation should fail for empty names');
      }
    },
    {
      name: 'Project Schema - Requires name string',
      fn: () => {
        // Stop project creation early if name structure fails validation
        const invalidData = { name: 'A'.repeat(101) };
        const result = createProjectSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Should fail verification checks for name exceeding 100 characters');
      }
    },
    {
      name: 'OrganizationService - Successful GET organization if tenant ID matches',
      fn: async () => {
        // Mock DB repository behaviors locally to run pipeline tests without real database connections
        const targetOrgId = 'org-1111';
        OrganizationRepository.prototype.findById = async (id) => ({
          id,
          name: 'Target Org',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const service = new OrganizationService();
        const result = await service.getOrganization(targetOrgId, targetOrgId);
        assert.equal(result.name, 'Target Org', 'Fetches target organization');
      }
    },
    {
      name: 'OrganizationService - Throws ForbiddenError if user fetches another organization',
      fn: async () => {
        // Block cross-tenant access at the service layer
        const service = new OrganizationService();
        await assert.throwsAsync(
          () => service.getOrganization('org-1111', 'org-2222'),
          'ForbiddenError',
          'Prevents reading arbitrary organization profiles'
        );
      }
    },
    {
      name: 'OrganizationService - Restrict updates to admin role',
      fn: async () => {
        // Limit profile writes to admin members
        const service = new OrganizationService();
        await assert.throwsAsync(
          () => service.updateOrganization('org-1111', 'New Name', 'org-1111', 'MEMBER'),
          'ForbiddenError',
          'Throws Forbidden if role is MEMBER'
        );
      }
    },
    {
      name: 'ProjectService - Scopes project creation under user organization',
      fn: async () => {
        // Link new project objects directly to caller tenant identifier
        ProjectRepository.prototype.create = async (name, orgId) => ({
          id: 'proj-123',
          name,
          organizationId: orgId,
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const service = new ProjectService();
        const result = await service.createProject('My Workspace', 'org-1111');
        assert.equal(result.name, 'My Workspace', 'Registers project correctly');
        assert.equal(result.organizationId, 'org-1111', 'Affiliates to proper tenant');
      }
    },
    {
      name: 'ProjectService - successful project fetch if tenant scope matches',
      fn: async () => {
        // Pull details from repository and match tenant IDs
        ProjectRepository.prototype.findById = async (id) => ({
          id,
          name: 'My Workspace',
          organizationId: 'org-1111',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const service = new ProjectService();
        const result = await service.getProject('proj-123', 'org-1111');
        assert.equal(result.id, 'proj-123', 'Fetches requested project record');
      }
    },
    {
      name: 'ProjectService - Reject fetching projects belonging to another tenant',
      fn: async () => {
        // block cross-tenant database reads
        ProjectRepository.prototype.findById = async (id) => ({
          id,
          name: 'Foreign Workspace',
          organizationId: 'org-2222',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const service = new ProjectService();
        await assert.throwsAsync(
          () => service.getProject('proj-123', 'org-1111'),
          'ForbiddenError',
          'Denies access if user organization does not match project organization'
        );
      }
    }
  ];

  for (const tc of testCases) {
    try {
      await tc.fn();
      console.log(`[PASS] ${tc.name}`);
      passed++;
    } catch (e) {
      console.log(`[FAIL] ${tc.name}`);
      console.error(e);
      failed++;
    }
  }

  console.log(`\nTests Run: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((e) => {
  console.error('Fatal crash inside test execution runner:', e);
  process.exit(1);
});

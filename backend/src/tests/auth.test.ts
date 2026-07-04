import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AuthService } from '../services/auth.service';
import { UserRepository } from '../repositories/user.repository';
import { OrganizationRepository } from '../repositories/organization.repository';
import { registerSchema, loginSchema } from '../validators/auth.validator';
import { authenticate } from '../middleware/auth.middleware';
import { Request, Response } from 'express';

// Define assertion helpers to prevent pulling in bulky external test runner suites
const assert = {
  equal: (actual: unknown, expected: unknown, message: string) => {
    if (actual !== expected) {
      throw new Error(`Assertion Failed: ${message}\nExpected: ${expected}\nActual: ${actual}`);
    }
  },
  throws: (fn: () => unknown, expectedErrorName: string, message: string) => {
    try {
      fn();
      throw new Error(`Assertion Failed: Expected function to throw, but it succeeded: ${message}`);
    } catch (e: unknown) {
      const err = e as Error;
      if (err.name !== expectedErrorName && err.constructor.name !== expectedErrorName) {
        throw new Error(`Assertion Failed: Expected ${expectedErrorName} but got ${err.name || err.constructor.name}`);
      }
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
  console.log('=== Running Authentication Unit Tests (Mocked DB) ===\n');
  let passed = 0;
  let failed = 0;

  const testCases: { name: string; fn: () => void | Promise<void> }[] = [
    {
      name: 'Register Validator - Requires email and password parameters',
      fn: () => {
        // Enforce validations to block incomplete payloads
        const invalidData = { email: 'bad-email', firstName: 'John', lastName: 'Doe' };
        const result = registerSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Validation should fail for invalid inputs');
      }
    },
    {
      name: 'Login Validator - Requires valid email addresses',
      fn: () => {
        // Stop logins early if input structure fails validation
        const invalidData = { email: 'not-an-email', password: '' };
        const result = loginSchema.safeParse(invalidData);
        assert.equal(result.success, false, 'Should fail verification checks');
      }
    },
    {
      name: 'AuthService - Successful User Registration',
      fn: async () => {
        // Mock DB repository behaviors locally to run pipeline tests without real database connections
        const orgId = '11111111-1111-1111-1111-111111111111';
        const userId = '22222222-2222-2222-2222-222222222222';
        
        OrganizationRepository.prototype.findById = async () => ({
          id: orgId,
          name: 'Acme Corp',
          createdAt: new Date(),
          updatedAt: new Date()
        });
        
        UserRepository.prototype.findByEmail = async () => null;
        UserRepository.prototype.create = async (data) => ({
          id: userId,
          email: data.email,
          passwordHash: data.passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
          role: 'MEMBER',
          organizationId: data.organizationId,
          createdAt: new Date(),
          updatedAt: new Date(),
          organization: { id: orgId, name: 'Acme Corp', createdAt: new Date(), updatedAt: new Date() }
        });

        const authService = new AuthService();
        const result = await authService.register({
          email: 'test@example.com',
          password: 'securePassword123',
          firstName: 'John',
          lastName: 'Doe',
          organizationId: orgId
        });

        assert.equal(result.user.email, 'test@example.com', 'Matches registration email');
        assert.equal(result.user.organizationId, orgId, 'Links to targeted organization');
        assert.equal(typeof result.token, 'string', 'Generates valid string token');
      }
    },
    {
      name: 'AuthService - Prevent registering duplicate emails',
      fn: async () => {
        // Guard against duplicate records at the service boundary
        UserRepository.prototype.findByEmail = async (email) => ({
          id: 'existing-id',
          email,
          passwordHash: 'hash',
          firstName: 'John',
          lastName: 'Doe',
          role: 'MEMBER',
          organizationId: 'org-id',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const authService = new AuthService();
        await assert.throwsAsync(
          () => authService.register({
            email: 'test@example.com',
            password: 'securePassword123',
            firstName: 'John',
            lastName: 'Doe',
            organizationName: 'Acme Corp'
          }),
          'ConflictError',
          'Registration fails if email is already taken'
        );
      }
    },
    {
      name: 'AuthService - Successful Login',
      fn: async () => {
        // Fetch user from DB and compare input credentials against secure hashes
        const rawPassword = 'myPassword';
        const passwordHash = await bcrypt.hash(rawPassword, 10);
        
        UserRepository.prototype.findByEmail = async (email) => ({
          id: 'user-id',
          email,
          passwordHash,
          firstName: 'John',
          lastName: 'Doe',
          role: 'MEMBER',
          organizationId: 'org-id',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const authService = new AuthService();
        const result = await authService.login({
          email: 'test@example.com',
          password: rawPassword
        });

        assert.equal(result.user.id, 'user-id', 'Logs in correct account');
        assert.equal(typeof result.token, 'string', 'Yields session authorization token');
      }
    },
    {
      name: 'AuthService - Reject incorrect login password',
      fn: async () => {
        // Prevent signin if credentials compare false
        const passwordHash = await bcrypt.hash('correctPassword', 10);
        
        UserRepository.prototype.findByEmail = async (email) => ({
          id: 'user-id',
          email,
          passwordHash,
          firstName: 'John',
          lastName: 'Doe',
          role: 'MEMBER',
          organizationId: 'org-id',
          createdAt: new Date(),
          updatedAt: new Date()
        });

        const authService = new AuthService();
        await assert.throwsAsync(
          () => authService.login({
            email: 'test@example.com',
            password: 'wrongPassword'
          }),
          'UnauthorizedError',
          'Fails login due to invalid credentials'
        );
      }
    },
    {
      name: 'AuthMiddleware - Authenticate extracts valid token parameters',
      fn: () => {
        // Verify valid tokens and attach decoded payload context to requests
        const token = jwt.sign(
          { userId: 'u1', email: 'test@me.com', organizationId: 'o1', role: 'MEMBER' },
          process.env.JWT_SECRET || 'fallback-secret-development-key'
        );

        const mockReq = {
          headers: { authorization: `Bearer ${token}` }
        } as unknown as Request;

        const mockRes = {} as Response;
        let nextCalled = false;
        const next = () => { nextCalled = true; };

        authenticate(mockReq, mockRes, next);

        assert.equal(nextCalled, true, 'Propagates to inner handler');
        assert.equal(mockReq.user?.userId, 'u1', 'Attaches parsed user claims correctly');
      }
    },
    {
      name: 'AuthMiddleware - Rejects missing or broken headers',
      fn: () => {
        // Block requests lacking the bearer scheme prefix
        const mockReq = {
          headers: { authorization: 'InvalidHeader' }
        } as unknown as Request;

        const mockRes = {} as Response;
        const next = () => {};

        assert.throws(
          () => authenticate(mockReq, mockRes, next),
          'UnauthorizedError',
          'Throws authentication error if missing bearer token'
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

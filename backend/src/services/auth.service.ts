import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRepository } from '../repositories/user.repository';
import { OrganizationRepository } from '../repositories/organization.repository';
import { RegisterInput, LoginInput } from '../validators/auth.validator';
import { ConflictError, BadRequestError, UnauthorizedError } from '../utils/errors';

export class AuthService {
  private readonly userRepo = new UserRepository();
  private readonly orgRepo = new OrganizationRepository();
  private readonly jwtSecret = process.env.JWT_SECRET || 'fallback-secret-development-key';
  private readonly jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';

  // Coordinate transactions to create organization partitions and tenant profiles
  async register(input: RegisterInput) {
    const existingUser = await this.userRepo.findByEmail(input.email);
    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    let organizationId: string;

    if (input.organizationId) {
      const org = await this.orgRepo.findById(input.organizationId);
      if (!org) {
        throw new BadRequestError('Provided organizationId does not exist');
      }
      organizationId = org.id;
    } else if (input.organizationName) {
      const newOrg = await this.orgRepo.create(input.organizationName);
      organizationId = newOrg.id;
    } else {
      throw new BadRequestError('Either organizationId or organizationName is required');
    }

    // Encrypt password block before writing it to database disks
    const passwordHash = await bcrypt.hash(input.password, 10);

    const user = await this.userRepo.create({
      email: input.email,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      organizationId,
    });

    const token = this.generateToken(user.id, user.email, user.organizationId, user.role);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId,
      },
    };
  }

  // Validate user authentication keys against stored credential hashes
  async login(input: LoginInput) {
    const user = await this.userRepo.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Securely match credentials to mitigate timing attack disclosures
    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const token = this.generateToken(user.id, user.email, user.organizationId, user.role);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organizationId: user.organizationId,
      },
    };
  }

  // Sign authorization token with strict lifetime expirations
  private generateToken(userId: string, email: string, organizationId: string, role: string): string {
    return jwt.sign(
      { userId, email, organizationId, role },
      this.jwtSecret,
      { expiresIn: this.jwtExpiresIn }
    );
  }
}

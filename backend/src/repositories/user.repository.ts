import { prisma } from '../utils/db';
import { Prisma } from '@prisma/client';

export class UserRepository {
  // Check if email exists in database before user creation
  async findByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });
  }

  // Fetch full user record to populate session authorization payload
  async findById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      include: { organization: true },
    });
  }

  // Commit new user profile record to persistent database storage
  async create(userData: Prisma.UserUncheckedCreateInput) {
    return prisma.user.create({
      data: userData,
      include: { organization: true },
    });
  }
}

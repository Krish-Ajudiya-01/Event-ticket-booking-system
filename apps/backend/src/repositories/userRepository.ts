import type { Role, User } from '@prisma/client';
import { prisma } from '../config/database.js';

export interface CreateUserRecord {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export const userRepository = {
  findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
  },

  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id },
    });
  },

  create(data: CreateUserRecord): Promise<User> {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        passwordHash: data.passwordHash,
        role: data.role,
      },
    });
  },
};

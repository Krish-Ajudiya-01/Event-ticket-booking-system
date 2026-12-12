import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../../src/config/database.js';

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE;',
  );
});

afterAll(async () => {
  await prisma.$disconnect();
});

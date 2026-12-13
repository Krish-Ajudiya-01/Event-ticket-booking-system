import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../../src/config/database.js';
import {
  assertSafeTestDatabaseUrl,
  getProductionDatabaseUrls,
} from '../../src/config/testDatabaseSafety.js';

beforeEach(async () => {
  assertSafeTestDatabaseUrl(
    process.env.TEST_DATABASE_URL,
    process.env.TEST_DATABASE_PROTECTED_URL ?? process.env.DATABASE_URL ?? '',
    {
      nodeEnv: process.env.NODE_ENV,
      productionDatabaseUrls: getProductionDatabaseUrls(),
    },
  );
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "bookings", "events", "users" RESTART IDENTITY CASCADE;',
  );
});

afterAll(async () => {
  await prisma.$disconnect();
});

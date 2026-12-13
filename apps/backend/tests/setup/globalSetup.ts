import { execSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import type EmbeddedPostgres from 'embedded-postgres';
import {
  assertSafeTestDatabaseUrl,
  getProductionDatabaseUrls,
} from '../../src/config/testDatabaseSafety.js';
import { startLocalPostgres } from '../../src/utils/localPostgres.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '../..');
const repoRoot = path.resolve(backendDir, '../..');
const defaultDevelopmentDatabaseUrl =
  'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public';

let pgInstance: EmbeddedPostgres | null = null;

function findFreePort(preferredPort: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.on('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const addr = fallback.address();
        const port = typeof addr === 'object' && addr ? addr.port : 5435;
        fallback.close(() => resolve(port));
      });
    });
    server.listen(preferredPort, '127.0.0.1', () => {
      server.close(() => resolve(preferredPort));
    });
  });
}

export async function setup() {
  dotenv.config({ path: path.join(repoRoot, '.env') });
  const configuredNodeEnv = (process.env.NODE_ENV ?? 'development').trim().toLowerCase();
  if (configuredNodeEnv === 'production') {
    throw new Error('Refusing test database setup while NODE_ENV is production.');
  }

  const applicationDatabaseUrl = process.env.DATABASE_URL?.trim() || defaultDevelopmentDatabaseUrl;
  let testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
  let testPort: number | undefined;
  if (testDatabaseUrl) {
    assertSafeTestDatabaseUrl(testDatabaseUrl, applicationDatabaseUrl, {
      nodeEnv: configuredNodeEnv,
      productionDatabaseUrls: getProductionDatabaseUrls(),
    });
  } else {
    testPort = await findFreePort(5435);
    testDatabaseUrl = `postgresql://postgres:postgres@localhost:${testPort}/event_booking_test?schema=public`;
    assertSafeTestDatabaseUrl(testDatabaseUrl, applicationDatabaseUrl, {
      nodeEnv: configuredNodeEnv,
      productionDatabaseUrls: getProductionDatabaseUrls(),
    });
  }

  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-key-for-vitest';
  process.env.JWT_EXPIRES_IN = '1h';

  if (testPort !== undefined) {
    const started = await startLocalPostgres({
      port: testPort,
      databaseName: 'event_booking_test',
      dataDirName: '.postgres-test-data',
    });
    pgInstance = started.instance;
    testDatabaseUrl = started.connectionString;
    assertSafeTestDatabaseUrl(testDatabaseUrl, applicationDatabaseUrl, {
      nodeEnv: configuredNodeEnv,
      productionDatabaseUrls: getProductionDatabaseUrls(),
    });
  }

  process.env.TEST_DATABASE_PROTECTED_URL = applicationDatabaseUrl;
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.TEST_DATABASE_URL = testDatabaseUrl;

  try {
    execSync('npx prisma migrate deploy', {
      cwd: backendDir,
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL,
      },
      stdio: 'pipe',
    });
  } catch (error) {
    if (pgInstance) {
      await pgInstance.stop();
      pgInstance = null;
    }
    throw error;
  }
}

export async function teardown() {
  if (pgInstance) {
    await pgInstance.stop();
    pgInstance = null;
  }
}

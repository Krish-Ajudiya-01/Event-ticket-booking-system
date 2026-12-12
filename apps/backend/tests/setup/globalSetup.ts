import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type EmbeddedPostgres from 'embedded-postgres';
import { isPortOpen, startLocalPostgres } from '../../src/utils/localPostgres.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '../..');

let pgInstance: EmbeddedPostgres | null = null;

export async function setup() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-key-for-vitest';
  process.env.JWT_EXPIRES_IN = '1h';

  const configuredTestDbUrl = process.env.TEST_DATABASE_URL;
  if (configuredTestDbUrl) {
    process.env.DATABASE_URL = configuredTestDbUrl;
  } else {
    const testPort = 5433;
    const alreadyRunning = await isPortOpen(testPort);

    if (alreadyRunning) {
      process.env.DATABASE_URL = `postgresql://postgres:postgres@localhost:${testPort}/event_booking_test?schema=public`;
    } else {
      const started = await startLocalPostgres({
        port: testPort,
        databaseName: 'event_booking_test',
        dataDirName: '.postgres-test-data',
      });
      pgInstance = started.instance;
      process.env.DATABASE_URL = started.connectionString;
    }
  }

  execSync('npx prisma migrate deploy', {
    cwd: backendDir,
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL,
    },
    stdio: 'pipe',
  });
}

export async function teardown() {
  if (pgInstance) {
    await pgInstance.stop();
    pgInstance = null;
  }
}

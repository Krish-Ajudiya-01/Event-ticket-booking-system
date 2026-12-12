import { execSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type EmbeddedPostgres from 'embedded-postgres';
import { startLocalPostgres } from '../../src/utils/localPostgres.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '../..');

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
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-key-for-vitest';
  process.env.JWT_EXPIRES_IN = '1h';

  const configuredTestDbUrl = process.env.TEST_DATABASE_URL;
  if (configuredTestDbUrl) {
    process.env.DATABASE_URL = configuredTestDbUrl;
  } else {
    const testPort = await findFreePort(5435);
    const started = await startLocalPostgres({
      port: testPort,
      databaseName: 'event_booking_test',
      dataDirName: '.postgres-test-data',
    });
    pgInstance = started.instance;
    process.env.DATABASE_URL = started.connectionString;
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

import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import type EmbeddedPostgres from 'embedded-postgres';
import {
  assertSafeTestDatabaseUrl,
  getProductionDatabaseUrls,
} from '../config/testDatabaseSafety.js';
import { isPortOpen, startLocalPostgres } from './localPostgres.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '../..');
const repoRoot = path.resolve(backendDir, '../..');
const rootEnvPath = path.join(repoRoot, '.env');
const defaultDevelopmentDatabaseUrl =
  'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public';

function findFreePort(preferredPort: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once('error', () => {
      const fallback = net.createServer();
      fallback.unref();
      fallback.once('error', reject);
      fallback.listen(0, '127.0.0.1', () => {
        const address = fallback.address();
        const port = typeof address === 'object' && address ? address.port : preferredPort;
        fallback.close(() => resolve(port));
      });
    });
    server.listen(preferredPort, '127.0.0.1', () => {
      server.close(() => resolve(preferredPort));
    });
  });
}

function getLocalEmbeddedTestDatabaseOptions(connectionString: string) {
  const url = new URL(connectionString);
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  const usesLocalTestDatabase =
    ['localhost', '127.0.0.1', '::1'].includes(host) &&
    decodeURIComponent(url.username) === 'postgres' &&
    decodeURIComponent(url.password) === 'postgres' &&
    /(^|[_-])(test|e2e)([_-]|$)/i.test(databaseName);

  if (!usesLocalTestDatabase) return null;

  return {
    port: Number(url.port || 5432),
    databaseName,
    dataDirName: /(^|[_-])e2e([_-]|$)/i.test(databaseName)
      ? '.postgres-e2e-data'
      : '.postgres-test-data',
  };
}

function runDatabaseCommand(command: string, environment: NodeJS.ProcessEnv, databaseUrl: string) {
  try {
    execSync(command, {
      cwd: backendDir,
      env: environment,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const output = error as { status?: number; stdout?: string; stderr?: string };
    const redact = (text: string) => text.split(databaseUrl).join('[test database URL]');
    const diagnostic = [output.stdout, output.stderr]
      .filter((text): text is string => Boolean(text))
      .map(redact)
      .join('\n')
      .trim();
    console.error(`E2E database preparation failed (exit ${output.status ?? 'unknown'}).`);
    if (diagnostic) console.error(diagnostic);
    throw new Error('E2E database preparation failed; see the sanitized diagnostic above.');
  }
}

async function main() {
  if (fs.existsSync(rootEnvPath)) {
    dotenv.config({ path: rootEnvPath });
  }

  const configuredNodeEnv = (process.env.NODE_ENV ?? 'development').trim().toLowerCase();
  if (configuredNodeEnv === 'production') {
    throw new Error('Refusing to start E2E services while NODE_ENV is production.');
  }

  const applicationDatabaseUrl = process.env.DATABASE_URL?.trim() || defaultDevelopmentDatabaseUrl;
  let testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();
  let pgInstance: EmbeddedPostgres | null = null;

  if (!testDatabaseUrl) {
    const port = await findFreePort(5436);
    testDatabaseUrl = `postgresql://postgres:postgres@localhost:${port}/event_booking_e2e?schema=public`;
    assertSafeTestDatabaseUrl(testDatabaseUrl, applicationDatabaseUrl, {
      nodeEnv: configuredNodeEnv,
      productionDatabaseUrls: getProductionDatabaseUrls(),
    });
    const started = await startLocalPostgres({
      port,
      databaseName: 'event_booking_e2e',
      dataDirName: '.postgres-e2e-data',
    });
    pgInstance = started.instance;
    testDatabaseUrl = started.connectionString;
  } else {
    assertSafeTestDatabaseUrl(testDatabaseUrl, applicationDatabaseUrl, {
      nodeEnv: configuredNodeEnv,
      productionDatabaseUrls: getProductionDatabaseUrls(),
    });
    const localDatabaseOptions = getLocalEmbeddedTestDatabaseOptions(testDatabaseUrl);
    if (localDatabaseOptions && !(await isPortOpen(localDatabaseOptions.port))) {
      const started = await startLocalPostgres(localDatabaseOptions);
      pgInstance = started.instance;
      console.log('Started the isolated local E2E PostgreSQL service.');
    }
  }

  const adminEmail = process.env.E2E_ADMIN_EMAIL ?? 'admin@eventhub.local';
  const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? 'AdminPass123!';
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: 'test',
    DATABASE_URL: testDatabaseUrl,
    TEST_DATABASE_URL: testDatabaseUrl,
    SEED_ADMIN_EMAIL: adminEmail,
    SEED_ADMIN_PASSWORD: adminPassword,
  };

  let backend: ReturnType<typeof spawn> | null = null;
  try {
    runDatabaseCommand('npx prisma migrate deploy', environment, testDatabaseUrl);
    runDatabaseCommand('npx tsx prisma/seed.ts', environment, testDatabaseUrl);

    backend = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: backendDir,
      env: environment,
      stdio: 'inherit',
    });

    const onInterrupt = () => backend?.kill('SIGINT');
    const onTerminate = () => backend?.kill('SIGTERM');
    process.on('SIGINT', onInterrupt);
    process.on('SIGTERM', onTerminate);

    let exitCode: number;
    try {
      exitCode = await new Promise<number>((resolve, reject) => {
        backend?.once('error', reject);
        backend?.once('exit', (code, signal) => {
          resolve(code ?? (signal ? 1 : 0));
        });
      });
    } finally {
      process.off('SIGINT', onInterrupt);
      process.off('SIGTERM', onTerminate);
    }

    if (exitCode !== 0) {
      throw new Error(`E2E backend exited with status ${exitCode}.`);
    }
  } finally {
    if (backend && backend.exitCode === null) {
      backend.kill('SIGTERM');
    }
    if (pgInstance) {
      await pgInstance.stop();
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'E2E backend startup failed.');
  process.exitCode = 1;
});

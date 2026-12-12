import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPortOpen, startLocalPostgres } from './localPostgres.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '../..');

async function main() {
  const command = process.argv.slice(2).join(' ');
  if (!command) {
    console.error('Usage: tsx src/utils/runWithLocalPg.ts "<command>"');
    process.exit(1);
  }

  const port = Number(process.env.PG_PORT ?? 5432);
  const databaseName = process.env.PG_DB ?? 'event_booking_dev';
  const dataDirName = process.env.PG_DATA_DIR ?? '.postgres-data';

  let instance: Awaited<ReturnType<typeof startLocalPostgres>>['instance'] | null = null;
  let connectionString =
    process.env.DATABASE_URL ??
    `postgresql://postgres:postgres@localhost:${port}/${databaseName}?schema=public`;

  const portOpen = await isPortOpen(port);
  if (!portOpen) {
    const started = await startLocalPostgres({ port, databaseName, dataDirName });
    instance = started.instance;
    connectionString = started.connectionString;
  }

  try {
    execSync(command, {
      cwd: backendDir,
      stdio: 'inherit',
      env: {
        ...process.env,
        DATABASE_URL: connectionString,
      },
    });
  } finally {
    if (instance) {
      await instance.stop();
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

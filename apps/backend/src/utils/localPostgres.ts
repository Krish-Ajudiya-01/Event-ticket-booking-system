import EmbeddedPostgres from 'embedded-postgres';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../../..');

export function isPortOpen(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect(port, host);
    socket.setTimeout(1000);
    socket.on('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      resolve(false);
    });
  });
}

export async function startLocalPostgres(options: {
  port: number;
  databaseName: string;
  dataDirName: string;
}): Promise<{ instance: EmbeddedPostgres; connectionString: string }> {
  const databaseDir = path.join(repoRoot, options.dataDirName);
  const pg = new EmbeddedPostgres({
    databaseDir,
    user: 'postgres',
    password: 'postgres',
    port: options.port,
    persistent: true,
    onLog: () => undefined,
    onError: (msg) => console.error('[embedded-postgres]', msg),
  });

  const isInitialized = fs.existsSync(path.join(databaseDir, 'PG_VERSION'));
  if (!isInitialized) {
    await pg.initialise();
  } else {
    const pidFile = path.join(databaseDir, 'postmaster.pid');
    if (fs.existsSync(pidFile) && !(await isPortOpen(options.port))) {
      fs.unlinkSync(pidFile);
    }
  }
  await pg.start();

  try {
    await pg.createDatabase(options.databaseName);
  } catch {
    // Database already exists when persistent
  }

  return {
    instance: pg,
    connectionString: `postgresql://postgres:postgres@localhost:${options.port}/${options.databaseName}?schema=public`,
  };
}

// Allow standalone CLI execution: `tsx src/utils/localPostgres.ts`
const isDirectRun = process.argv[1]?.endsWith('localPostgres.ts');
if (isDirectRun) {
  const port = Number(process.env.PG_PORT ?? 5432);
  const databaseName = process.env.PG_DB ?? 'event_booking_dev';
  const dataDirName = process.env.PG_DATA_DIR ?? '.postgres-data';

  startLocalPostgres({ port, databaseName, dataDirName })
    .then(({ instance, connectionString }) => {
      console.log(`PostgreSQL listening on ${connectionString}`);
      const shutdown = async () => {
        await instance.stop();
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((error) => {
      console.error('Failed to start local PostgreSQL:', error);
      process.exit(1);
    });
}

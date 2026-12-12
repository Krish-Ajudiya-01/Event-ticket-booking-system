import type EmbeddedPostgres from 'embedded-postgres';
import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { isPortOpen, startLocalPostgres } from './utils/localPostgres.js';

async function bootstrap() {
  let localPg: EmbeddedPostgres | null = null;

  if (env.nodeEnv === 'development' && !(await isPortOpen(5432))) {
    const started = await startLocalPostgres({
      port: 5432,
      databaseName: 'event_booking_dev',
      dataDirName: '.postgres-data',
    });
    localPg = started.instance;
    console.log(`Local PostgreSQL started at ${started.connectionString}`);
  }

  await prisma.$connect();
  console.log('Connected to PostgreSQL via Prisma');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`Backend server listening on http://localhost:${env.port}`);
    console.log(`Swagger docs available at http://localhost:${env.port}/api/docs`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      if (localPg) {
        await localPg.stop();
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((error) => {
  console.error('Failed to start backend server:', error);
  process.exit(1);
});

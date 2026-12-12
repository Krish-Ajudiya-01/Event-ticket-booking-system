import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`Backend server listening on http://localhost:${env.port}`);
  console.log(`Swagger docs available at http://localhost:${env.port}/api/docs`);
});

const shutdown = async () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(currentDir, '../../../../.env');
dotenv.config({ path: rootEnvPath });
dotenv.config();

const developmentDatabaseUrl =
  'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public';
const developmentJwtSecret = 'dev-only-jwt-secret-change-in-production';
const knownInsecureJwtSecrets = new Set([
  developmentJwtSecret,
  'test-jwt-secret-key-for-vitest',
  'change-this-to-a-long-random-secret-in-production',
]);

function getDatabaseUrl(nodeEnv: string, configuredUrl: string | undefined): string {
  const databaseUrl = configuredUrl?.trim();
  if (nodeEnv !== 'production') {
    return databaseUrl || developmentDatabaseUrl;
  }

  if (!databaseUrl) {
    throw new Error('DATABASE_URL must be set in production.');
  }

  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid connection string in production.');
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must be a PostgreSQL connection string in production.');
  }

  if (
    decodeURIComponent(url.username) === 'postgres' &&
    decodeURIComponent(url.password) === 'postgres'
  ) {
    throw new Error(
      'DATABASE_URL must not use the development database credentials in production.',
    );
  }

  return databaseUrl;
}

function getJwtSecret(nodeEnv: string, configuredSecret: string | undefined): string {
  const jwtSecret = configuredSecret?.trim();
  if (nodeEnv !== 'production') {
    return jwtSecret || developmentJwtSecret;
  }

  const isPlaceholder = /^(change|replace|your|example|sample|test|dev)/i.test(jwtSecret ?? '');
  const isStrong =
    jwtSecret !== undefined &&
    Buffer.byteLength(jwtSecret, 'utf8') >= 32 &&
    new Set(jwtSecret).size >= 8 &&
    !knownInsecureJwtSecrets.has(jwtSecret) &&
    !isPlaceholder;

  if (!isStrong) {
    throw new Error('JWT_SECRET must be set to a strong secret in production.');
  }

  return jwtSecret;
}

const nodeEnv = (process.env.NODE_ENV ?? 'development').trim().toLowerCase();

export const env = {
  nodeEnv,
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: getDatabaseUrl(nodeEnv, process.env.DATABASE_URL),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  jwtSecret: getJwtSecret(nodeEnv, process.env.JWT_SECRET),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 300),
};

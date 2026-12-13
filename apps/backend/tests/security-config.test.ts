import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(currentDir, '..');
const envImportScript =
  "import { env } from './src/config/env.ts'; console.log(JSON.stringify({ nodeEnv: env.nodeEnv, hasJwtSecret: Boolean(env.jwtSecret) }));";

function runNode(args: string[], overrides: NodeJS.ProcessEnv) {
  return spawnSync(process.execPath, args, {
    cwd: backendDir,
    env: { ...process.env, ...overrides },
    encoding: 'utf8',
    timeout: 15000,
  });
}

function runEnv(overrides: NodeJS.ProcessEnv) {
  return runNode(['--import', 'tsx', '--input-type=module', '-e', envImportScript], {
    DATABASE_URL: 'postgresql://eventhub:production-db-password@db.example.invalid/eventhub',
    NODE_ENV: 'production',
    ...overrides,
  });
}

function runSeed(overrides: NodeJS.ProcessEnv) {
  return runNode(['--import', 'tsx', 'prisma/seed.ts'], {
    DATABASE_URL: 'postgresql://seed-test:seed-test@127.0.0.1:1/unreachable',
    JWT_SECRET: crypto.randomBytes(48).toString('hex'),
    NODE_ENV: 'production',
    ...overrides,
  });
}

describe('production security configuration', () => {
  it('rejects a missing JWT secret instead of accepting whitespace', () => {
    const result = runEnv({ JWT_SECRET: '   ' });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('JWT_SECRET must be set to a strong secret in production.');
  });

  it('rejects the known development JWT secret in production', () => {
    const result = runEnv({
      JWT_SECRET: 'dev-only-jwt-secret-change-in-production',
    });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('JWT_SECRET must be set to a strong secret in production.');
    expect(output).not.toContain('dev-only-jwt-secret-change-in-production');
  });

  it('rejects short JWT secrets in production', () => {
    const result = runEnv({ JWT_SECRET: 'too-short' });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('JWT_SECRET must be set to a strong secret in production.');
  });

  it('rejects low-diversity JWT secrets in production', () => {
    const result = runEnv({ JWT_SECRET: 'A'.repeat(64) });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('JWT_SECRET must be set to a strong secret in production.');
  });

  it('requires an explicit database URL in production', () => {
    const result = runEnv({
      DATABASE_URL: '   ',
      JWT_SECRET: crypto.randomBytes(48).toString('hex'),
    });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain('DATABASE_URL must be set in production.');
  });

  it('rejects the known development database credentials in production', () => {
    const result = runEnv({
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/event_booking_dev?schema=public',
      JWT_SECRET: crypto.randomBytes(48).toString('hex'),
    });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain(
      'DATABASE_URL must not use the development database credentials in production.',
    );
    expect(output).not.toContain('postgres:postgres');
  });

  it('accepts explicit strong production values and normal development configuration', () => {
    const production = runEnv({
      DATABASE_URL: 'postgresql://eventhub:prod-db-password@db.example.invalid/eventhub',
      JWT_SECRET: crypto.randomBytes(48).toString('hex'),
    });
    expect(production.status).toBe(0);
    expect(production.stdout).toContain('"nodeEnv":"production"');
    expect(production.stdout).toContain('"hasJwtSecret":true');

    const development = runEnv({
      DATABASE_URL: '   ',
      JWT_SECRET: '   ',
      NODE_ENV: 'development',
    });
    expect(development.status).toBe(0);
    expect(development.stdout).toContain('"nodeEnv":"development"');
    expect(development.stdout).toContain('"hasJwtSecret":true');
  });
});

describe('production admin seed credentials', () => {
  it('requires explicit admin credentials and does not print passwords', () => {
    const result = runSeed({
      SEED_ADMIN_EMAIL: '',
      SEED_ADMIN_PASSWORD: '',
    });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured in production.',
    );
    expect(output).not.toContain('AdminPass123!');
  });

  it('rejects the known development admin credentials in production', () => {
    const result = runSeed({
      SEED_ADMIN_EMAIL: 'admin@eventhub.local',
      SEED_ADMIN_PASSWORD: 'AdminPass123!',
    });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain(
      'Production seed credentials must not use development defaults or placeholders.',
    );
    expect(output).not.toContain('AdminPass123!');
  });

  it('rejects legacy example admin passwords in production', () => {
    const result = runSeed({
      SEED_ADMIN_EMAIL: 'ops@acme.com',
      SEED_ADMIN_PASSWORD: 'ChangeMeAdmin123!',
    });
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).not.toBe(0);
    expect(output).toContain(
      'Production seed credentials must not use development defaults or placeholders.',
    );
    expect(output).not.toContain('ChangeMeAdmin123!');
  });
});

interface DatabaseTarget {
  host: string;
  port: string;
  database: string;
}

function parseDatabaseTarget(connectionString: string, label: string): DatabaseTarget {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error(`${label} must be a valid PostgreSQL connection string.`);
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error(`${label} must be a PostgreSQL connection string.`);
  }

  const rawHost = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const host = ['localhost', '127.0.0.1', '::1'].includes(rawHost) ? 'loopback' : rawHost;
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  if (!host || !database) {
    throw new Error(`${label} must include a database host and name.`);
  }

  return { host, port: url.port || '5432', database };
}

function sameDatabase(left: DatabaseTarget, right: DatabaseTarget): boolean {
  return left.host === right.host && left.port === right.port && left.database === right.database;
}

export function getProductionDatabaseUrls(): string[] {
  return [
    process.env.PRODUCTION_DATABASE_URL,
    process.env.PROD_DATABASE_URL,
    process.env.DATABASE_URL_PRODUCTION,
    process.env.DATABASE_URL_PROD,
  ].filter((value): value is string => Boolean(value?.trim()));
}

export function assertSafeTestDatabaseUrl(
  testDatabaseUrl: string | undefined,
  applicationDatabaseUrl: string,
  options: { nodeEnv?: string; productionDatabaseUrls?: string[] } = {},
): asserts testDatabaseUrl is string {
  if (!testDatabaseUrl?.trim()) {
    throw new Error('TEST_DATABASE_URL must be configured before test database setup.');
  }

  if (options.nodeEnv?.trim().toLowerCase() === 'production') {
    throw new Error('Refusing test database setup while NODE_ENV is production.');
  }

  const testTarget = parseDatabaseTarget(testDatabaseUrl, 'TEST_DATABASE_URL');
  const protectedUrls = [
    { label: 'DATABASE_URL', value: applicationDatabaseUrl },
    ...(options.productionDatabaseUrls ?? getProductionDatabaseUrls()).map((value) => ({
      label: 'production database configuration',
      value,
    })),
  ];

  for (const { label, value } of protectedUrls) {
    if (value.trim() && sameDatabase(testTarget, parseDatabaseTarget(value, label))) {
      throw new Error(`Refusing test database setup: TEST_DATABASE_URL matches ${label}.`);
    }
  }
}

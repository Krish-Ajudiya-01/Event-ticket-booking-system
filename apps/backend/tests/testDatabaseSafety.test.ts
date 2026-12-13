import { describe, expect, it } from 'vitest';
import { assertSafeTestDatabaseUrl } from '../src/config/testDatabaseSafety.js';

describe('test database safety', () => {
  const developmentUrl =
    'postgresql://dev-user:dev-password@localhost:5432/event_booking_dev?schema=public';

  it('rejects a test URL targeting the configured application database', () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://test-user:test-password@127.0.0.1:5432/event_booking_dev?schema=other',
        developmentUrl,
        { nodeEnv: 'test', productionDatabaseUrls: [] },
      ),
    ).toThrow(/matches DATABASE_URL/);
  });

  it('rejects a test URL targeting a production database configuration', () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://test-user:test-password@db.example.com:5432/event_booking',
        'postgresql://dev-user:dev-password@localhost:5432/event_booking_dev',
        {
          nodeEnv: 'test',
          productionDatabaseUrls: [
            'postgresql://prod-user:prod-password@db.example.com:5432/event_booking',
          ],
        },
      ),
    ).toThrow(/matches production database configuration/);
  });

  it('allows a separate test database and refuses production mode', () => {
    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://test-user:test-password@localhost:5435/event_booking_test',
        developmentUrl,
        { nodeEnv: 'test', productionDatabaseUrls: [] },
      ),
    ).not.toThrow();

    expect(() =>
      assertSafeTestDatabaseUrl(
        'postgresql://test-user:test-password@localhost:5435/event_booking_test',
        developmentUrl,
        { nodeEnv: 'production', productionDatabaseUrls: [] },
      ),
    ).toThrow(/NODE_ENV is production/);
  });
});

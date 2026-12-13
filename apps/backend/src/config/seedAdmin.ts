const developmentAdminEmail = 'admin@eventhub.local';
const developmentAdminPassword = 'AdminPass123!';
const developmentAdminName = 'System Administrator';

export class SeedAdminConfigurationError extends Error {}

export interface SeedAdminCredentials {
  name: string;
  email: string;
  password: string;
}

export function resolveSeedAdminCredentials(
  nodeEnv: string,
  values: {
    name?: string;
    email?: string;
    password?: string;
  },
): SeedAdminCredentials {
  const name = values.name?.trim() || developmentAdminName;

  if (nodeEnv !== 'production') {
    return {
      name,
      email: values.email?.trim() || developmentAdminEmail,
      password: values.password || developmentAdminPassword,
    };
  }

  const email = values.email?.trim();
  const password = values.password;
  if (!email || !password?.trim()) {
    throw new SeedAdminConfigurationError(
      'SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured in production.',
    );
  }

  const normalizedEmail = email.toLowerCase();
  const normalizedPassword = password.trim().toLowerCase();
  const usesDefaultOrPlaceholder =
    normalizedEmail === developmentAdminEmail ||
    normalizedEmail.endsWith('@example.com') ||
    normalizedEmail.endsWith('@example.invalid') ||
    normalizedEmail.includes('placeholder') ||
    password === developmentAdminPassword ||
    /^(change|replace|your|example|placeholder|adminpass|dev-only|test-only)/i.test(
      normalizedPassword,
    );

  if (usesDefaultOrPlaceholder) {
    throw new SeedAdminConfigurationError(
      'Production seed credentials must not use development defaults or placeholders.',
    );
  }

  return { name, email, password };
}

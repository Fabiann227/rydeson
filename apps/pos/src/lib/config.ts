import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

/**
 * The only module that reads the environment. Variables are documented in `.env.example`.
 *
 * Outside production the three required variables fall back to the development-only
 * defaults below, so `npm run dev` and the tests need no `.env` file. In production a
 * missing or malformed variable stops the server at start with a message naming it.
 */
const DEVELOPMENT_ONLY_DEFAULTS = {
  APP_ORIGIN: 'http://localhost:4400',
  /*
   * DEVELOPMENT ONLY, and generated fresh for each process rather than written down. Knowing
   * the sealing secret is enough to mint a session for any account, and a constant in the
   * repository is known to everyone (security finding S-6); the production guard keyed on
   * NODE_ENV only helps where NODE_ENV is set. The cost is that sessions do not survive a
   * restart of the development server, which is correct.
   */
  SESSION_SECRET: randomBytes(32).toString('hex'),
  DATABASE_PATH: '.data/pos-dev.db',
} as const;

const booleanFlag = z
  .enum(['true', 'false'])
  .default('true')
  .transform((value) => value === 'true');

/** `https://host[:port]` exactly: what a browser sends in the `Origin` header. */
function isBareHttpOrigin(value: string): boolean {
  if (!URL.canParse(value)) {
    return false;
  }
  const url = new URL(value);
  return (url.protocol === 'http:' || url.protocol === 'https:') && url.origin === value;
}

const environmentSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_ORIGIN: z.string().refine(isBareHttpOrigin, {
    message: 'must be an origin only, such as https://pos.example.com, without path or slash',
  }),
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
  DATABASE_PATH: z.string().min(1),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  RESET_SCHEDULE_ENABLED: booleanFlag,
  SEED_HISTORY_DAYS: z.coerce.number().int().min(1).max(60).default(60),
  COMPANY_SITE_URL: z.url({ protocol: /^https?$/ }).optional(),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
});

export type Config = {
  isProduction: boolean;
  appOrigin: string;
  /** True when the application is served over HTTPS: turns on the `__Host-` cookie. */
  isSecureOrigin: boolean;
  sessionSecret: string;
  databasePath: string;
  trustedProxyHops: number;
  resetScheduleEnabled: boolean;
  /** Complete business dates the seed generates, 1–60. The lever of architecture 11.2. */
  seedHistoryDays: number;
  companySiteUrl: string | null;
  logLevel: 'debug' | 'info' | 'warn' | 'error' | 'silent';
};

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration. ${problems.join('; ')}. See apps/pos/.env.example.`);
    this.name = 'ConfigError';
  }
}

function emptyToUndefined(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value;
}

export function parseConfig(environment: Record<string, string | undefined>): Config {
  const isProduction = environment.NODE_ENV === 'production';
  const fallback = isProduction
    ? { APP_ORIGIN: undefined, SESSION_SECRET: undefined, DATABASE_PATH: undefined }
    : DEVELOPMENT_ONLY_DEFAULTS;

  const parsed = environmentSchema.safeParse({
    NODE_ENV: emptyToUndefined(environment.NODE_ENV),
    APP_ORIGIN: emptyToUndefined(environment.APP_ORIGIN) ?? fallback.APP_ORIGIN,
    SESSION_SECRET: emptyToUndefined(environment.SESSION_SECRET) ?? fallback.SESSION_SECRET,
    DATABASE_PATH: emptyToUndefined(environment.DATABASE_PATH) ?? fallback.DATABASE_PATH,
    TRUSTED_PROXY_HOPS: emptyToUndefined(environment.TRUSTED_PROXY_HOPS),
    RESET_SCHEDULE_ENABLED: emptyToUndefined(environment.RESET_SCHEDULE_ENABLED),
    SEED_HISTORY_DAYS: emptyToUndefined(environment.SEED_HISTORY_DAYS),
    COMPANY_SITE_URL: emptyToUndefined(environment.COMPANY_SITE_URL),
    LOG_LEVEL: emptyToUndefined(environment.LOG_LEVEL),
  });

  if (!parsed.success) {
    // Names and reasons only; a rejected value (possibly a secret) is never echoed.
    throw new ConfigError(
      parsed.error.issues.map((issue) => {
        const name = String(issue.path[0]);
        const missing = environment[name] === undefined || environment[name] === '';
        return missing ? `${name} is required` : `${name}: ${issue.message}`;
      }),
    );
  }

  const values = parsed.data;
  // The development secret is now generated per process, so there is no shipped value to
  // compare against. This still refuses the constant that earlier revisions published, in case
  // it was copied into an environment file.
  if (isProduction && values.SESSION_SECRET.includes('development-only-session-secret')) {
    throw new ConfigError(['SESSION_SECRET must not be the published development value']);
  }

  return {
    isProduction,
    appOrigin: values.APP_ORIGIN,
    isSecureOrigin: values.APP_ORIGIN.startsWith('https://'),
    sessionSecret: values.SESSION_SECRET,
    databasePath: values.DATABASE_PATH,
    trustedProxyHops: values.TRUSTED_PROXY_HOPS,
    resetScheduleEnabled: values.RESET_SCHEDULE_ENABLED,
    seedHistoryDays: values.SEED_HISTORY_DAYS,
    companySiteUrl: values.COMPANY_SITE_URL ?? null,
    logLevel: values.LOG_LEVEL,
  };
}

let cachedConfig: Config | undefined;

/** Parsed on first use rather than at import, so `next build` needs no runtime variables. */
export function getConfig(): Config {
  cachedConfig ??= parseConfig(process.env);
  return cachedConfig;
}

/** Tests change the environment between cases. */
export function resetConfigForTests(): void {
  cachedConfig = undefined;
}

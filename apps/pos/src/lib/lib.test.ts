import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '@/messages/en';
import { id } from '@/messages/id';
import { formatMessage, resolveLocale } from '@/messages';
import { ConfigError, parseConfig } from './config';
import { clientAddressKey } from './http/client-address';
import { isJsonContentType, isSameOriginRequest } from './http/origin';
import { API_POLICIES, decidePageAccess, PAGE_POLICIES, pageAccessFor } from './route-policy';

const VALID_PRODUCTION = {
  NODE_ENV: 'production',
  APP_ORIGIN: 'https://pos.example.test',
  SESSION_SECRET: 'x'.repeat(32),
  DATABASE_PATH: '/data/pos.db',
};

function configError(environment: Record<string, string | undefined>): string {
  try {
    parseConfig(environment);
  } catch (error) {
    if (error instanceof ConfigError) {
      return error.message;
    }
    throw error;
  }
  throw new Error('Expected the configuration to be rejected');
}

describe('configuration', () => {
  it('accepts a complete production environment with defaults for the rest', () => {
    expect(parseConfig(VALID_PRODUCTION)).toEqual({
      isProduction: true,
      appOrigin: 'https://pos.example.test',
      isSecureOrigin: true,
      sessionSecret: 'x'.repeat(32),
      databasePath: '/data/pos.db',
      trustedProxyHops: 0,
      resetScheduleEnabled: true,
      seedHistoryDays: 60,
      companySiteUrl: null,
      logLevel: 'info',
    });
  });

  it.each(['APP_ORIGIN', 'SESSION_SECRET', 'DATABASE_PATH'])(
    'refuses to start in production without %s and names it',
    (name) => {
      expect(configError({ ...VALID_PRODUCTION, [name]: undefined })).toContain(
        `${name} is required`,
      );
    },
  );

  it('treats an empty value as missing', () => {
    expect(configError({ ...VALID_PRODUCTION, SESSION_SECRET: '' })).toContain(
      'SESSION_SECRET is required',
    );
  });

  it('rejects a session secret shorter than 32 characters without echoing it', () => {
    const message = configError({ ...VALID_PRODUCTION, SESSION_SECRET: 'too-short-secret' });

    expect(message).toContain('SESSION_SECRET: must be at least 32 characters');
    expect(message).not.toContain('too-short-secret');
  });

  it('rejects the session secret earlier revisions published, in production', () => {
    expect(
      configError({
        ...VALID_PRODUCTION,
        SESSION_SECRET: 'development-only-session-secret-never-use-in-production',
      }),
    ).toContain('SESSION_SECRET must not be the published development value');
  });

  /*
   * Security finding S-6: knowing the sealing secret is enough to mint a session for any
   * account, so the development fallback must not be a value anyone can read here.
   */
  it('gives each process a different development secret, and never a written-down one', () => {
    const first = parseConfig({ APP_ORIGIN: 'http://localhost:4400' }).sessionSecret;

    expect(first).toHaveLength(64);
    expect(first).toMatch(/^[0-9a-f]+$/);
    expect(first).not.toContain('development-only');
  });

  it.each(['https://pos.example.test/', 'https://pos.example.test/app', 'pos.example.test'])(
    'rejects APP_ORIGIN %s because it is not a bare origin',
    (origin) => {
      expect(configError({ ...VALID_PRODUCTION, APP_ORIGIN: origin })).toContain('APP_ORIGIN');
    },
  );

  it('supplies development-only defaults outside production', () => {
    expect(parseConfig({ NODE_ENV: 'development' })).toMatchObject({
      isProduction: false,
      appOrigin: 'http://localhost:4400',
      isSecureOrigin: false,
      databasePath: '.data/pos-dev.db',
    });
  });

  it('reads the optional variables', () => {
    expect(
      parseConfig({
        ...VALID_PRODUCTION,
        TRUSTED_PROXY_HOPS: '1',
        RESET_SCHEDULE_ENABLED: 'false',
        COMPANY_SITE_URL: 'https://company.example.test',
        LOG_LEVEL: 'warn',
      }),
    ).toMatchObject({
      trustedProxyHops: 1,
      resetScheduleEnabled: false,
      companySiteUrl: 'https://company.example.test',
      logLevel: 'warn',
    });
  });

  it('rejects a malformed flag', () => {
    expect(configError({ ...VALID_PRODUCTION, RESET_SCHEDULE_ENABLED: 'yes' })).toContain(
      'RESET_SCHEDULE_ENABLED',
    );
  });
});

describe('client address for rate limiting', () => {
  const headers = (forwardedFor?: string) =>
    new Headers(forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor });

  it('uses one shared key when no proxy is trusted', () => {
    expect(clientAddressKey(headers('203.0.113.7'), 0)).toBe('local');
  });

  it('takes the entry the trusted proxy appended, not the one the client sent', () => {
    expect(clientAddressKey(headers('1.2.3.4, 203.0.113.7'), 1)).toBe('203.0.113.7');
  });

  it('counts hops from the right', () => {
    expect(clientAddressKey(headers('1.2.3.4, 203.0.113.7, 10.0.0.1'), 2)).toBe('203.0.113.7');
  });

  it('strips a port from an IPv4 entry', () => {
    expect(clientAddressKey(headers('203.0.113.7:51234'), 1)).toBe('203.0.113.7');
  });

  it('reduces an IPv6 address to its /64 prefix', () => {
    expect(clientAddressKey(headers('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), 1)).toBe(
      '2001:db8:1:2::/64',
    );
  });

  it('gives two addresses of one /64 the same key', () => {
    expect(clientAddressKey(headers('2001:db8:1:2::1'), 1)).toBe(
      clientAddressKey(headers('[2001:db8:1:2:ffff::9]:443'), 1),
    );
  });

  it('unwraps an IPv4-mapped IPv6 address', () => {
    expect(clientAddressKey(headers('::ffff:203.0.113.7'), 1)).toBe('203.0.113.7');
  });

  it('uses one key for requests without the header behind a proxy', () => {
    expect(clientAddressKey(headers(), 1)).toBe('unknown');
  });
});

describe('origin check', () => {
  const origin = 'https://pos.example.test';

  it('accepts the exact application origin', () => {
    expect(isSameOriginRequest(new Headers({ origin }), origin)).toBe(true);
  });

  it.each([
    'https://evil.example.test',
    'http://pos.example.test',
    'https://pos.example.test:8443',
    'https://pos.example.test.evil.test',
    'null',
  ])('rejects the origin %s', (candidate) => {
    expect(isSameOriginRequest(new Headers({ origin: candidate }), origin)).toBe(false);
  });

  it('rejects a missing Origin header', () => {
    expect(isSameOriginRequest(new Headers(), origin)).toBe(false);
  });

  it.each(['same-site', 'cross-site', 'none'])('rejects Sec-Fetch-Site: %s', (fetchSite) => {
    expect(isSameOriginRequest(new Headers({ origin, 'sec-fetch-site': fetchSite }), origin)).toBe(
      false,
    );
  });

  it.each(['https://sea.rydeson.tech', 'https://rydeson.tech', 'https://www.rydeson.tech'])(
    'rejects the same-site sibling %s on its Origin alone',
    (sibling) => {
      expect(
        isSameOriginRequest(new Headers({ origin: sibling }), 'https://pos.rydeson.tech'),
      ).toBe(false);
    },
  );

  it('accepts JSON with a charset parameter', () => {
    expect(
      isJsonContentType(new Headers({ 'content-type': 'application/json; charset=utf-8' })),
    ).toBe(true);
  });

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data'])(
    'rejects the form content type %s',
    (contentType) => {
      expect(isJsonContentType(new Headers({ 'content-type': contentType }))).toBe(false);
    },
  );
});

const appDirectory = path.join(import.meta.dirname, '..', 'app');

function filesNamed(fileName: string): string[] {
  return readdirSync(appDirectory, { recursive: true, encoding: 'utf8' })
    .filter((entry) => path.basename(entry) === fileName)
    .map((entry) => entry.split(path.sep).join('/'));
}

/** `(app)/(pemilik)/produk/[id]/page.tsx` → `/produk/[id]` */
function routePath(file: string): string {
  const segments = file
    .split('/')
    .slice(0, -1)
    .filter((segment) => !segment.startsWith('('));
  return `/${segments.join('/')}`;
}

describe('route policy covers every route in src/app', () => {
  it('lists every page', () => {
    expect(filesNamed('page.tsx').map(routePath).sort()).toEqual(Object.keys(PAGE_POLICIES).sort());
  });

  it('lists every API handler and method', () => {
    const handlers = filesNamed('route.ts').flatMap((file) => {
      const source = readFileSync(path.join(appDirectory, file), 'utf8');
      const methods = [...source.matchAll(/export const (GET|POST|PATCH|PUT|DELETE)\b/g)];
      return methods.map((match) => `${match[1]} ${routePath(file)}`);
    });

    expect(handlers.sort()).toEqual(Object.keys(API_POLICIES).sort());
  });

  it('builds every API handler with the shared wrapper', () => {
    const withoutWrapper = filesNamed('route.ts').filter((file) => {
      const source = readFileSync(path.join(appDirectory, file), 'utf8');
      const exported = source.match(/export const (GET|POST|PATCH|PUT|DELETE)\b/g) ?? [];
      const wrapped = source.match(/export const \w+ = defineRoute\(/g) ?? [];
      return exported.length !== wrapped.length;
    });

    expect(withoutWrapper).toEqual([]);
  });
});

describe('page access decisions', () => {
  it.each([
    ['/masuk', null, 'allow'],
    ['/', null, 'allow'],
    ['/kasir', null, 'sign-in'],
    ['/dasbor', null, 'sign-in'],
    ['/halaman-yang-tidak-ada', null, 'sign-in'],
    ['/kasir', 'staff', 'allow'],
    ['/riwayat', 'staff', 'allow'],
    ['/riwayat/0b7a5c1e-0000-4000-8000-000000000001', 'staff', 'allow'],
    ['/transaksi', 'staff', 'allow'],
    ['/dasbor', 'staff', 'not-permitted'],
    ['/laporan', 'staff', 'not-permitted'],
    ['/produk', 'staff', 'not-permitted'],
    ['/produk/baru', 'staff', 'not-permitted'],
    ['/produk/0b7a5c1e-0000-4000-8000-000000000001', 'staff', 'not-permitted'],
    ['/monitor-stok', 'staff', 'not-permitted'],
    [
      '/monitor-stok/0b7a5c1e-0000-4000-8000-000000000001/0b7a5c1e-0000-4000-8000-000000000002',
      'staff',
      'not-permitted',
    ],
    ['/kelola-cabang', 'staff', 'not-permitted'],
    ['/kelola-staff', 'staff', 'not-permitted'],
    ['/pengaturan', 'staff', 'not-permitted'],
    ['/pengaturan/', 'staff', 'not-permitted'],
    ['/tidak-diizinkan', 'staff', 'allow'],
    ['/dasbor', 'owner', 'allow'],
    ['/kasir', 'owner', 'allow'],
    ['/pengaturan', 'owner', 'allow'],
  ] as const)('%s as %s → %s', (pathname, role, decision) => {
    expect(decidePageAccess(pathname, role)).toBe(decision);
  });

  it('treats /produk/baru as the new-product page, not as a product id', () => {
    expect(pageAccessFor('/produk/baru')).toBe('catalog.manage');
  });

  it('knows no rule for a path that is not a page', () => {
    expect(pageAccessFor('/produk/a/b')).toBeNull();
  });
});

function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

function placeholders(value: unknown): string[] {
  if (typeof value === 'string') {
    return [(value.match(/\{\w+\}/g) ?? []).sort().join(',')];
  }
  return Object.values(value as object).flatMap(placeholders);
}

describe('message catalogue', () => {
  it('has the same keys in Indonesian and English', () => {
    expect(keyPaths(en).sort()).toEqual(keyPaths(id).sort());
  });

  it('uses the same placeholders in both languages', () => {
    expect(placeholders(en)).toEqual(placeholders(id));
  });

  it('has no empty text', () => {
    expect([...keyPaths(id), ...keyPaths(en)].length).toBeGreaterThan(200);
    expect(JSON.stringify([id, en])).not.toContain('""');
  });

  it('fills placeholders and leaves unknown ones visible', () => {
    expect(formatMessage('Halo {name}, {missing}', { name: 'Kasir' })).toBe(
      'Halo Kasir, {missing}',
    );
  });

  it.each([
    ['en', 'en'],
    ['id', 'id'],
    ['fr', 'id'],
    [undefined, 'id'],
  ])('resolves the language cookie %s to %s', (value, expected) => {
    expect(resolveLocale(value)).toBe(expected);
  });
});

describe('the seed history lever (architecture 11.2)', () => {
  it('defaults to the 60 complete business dates of the PRD', () => {
    expect(parseConfig(VALID_PRODUCTION).seedHistoryDays).toBe(60);
  });

  it('accepts a shorter history when a host needs one', () => {
    expect(parseConfig({ ...VALID_PRODUCTION, SEED_HISTORY_DAYS: '30' }).seedHistoryDays).toBe(30);
  });

  it('refuses 0 and refuses more than 60, naming the variable', () => {
    expect(configError({ ...VALID_PRODUCTION, SEED_HISTORY_DAYS: '0' })).toContain(
      'SEED_HISTORY_DAYS',
    );
    expect(configError({ ...VALID_PRODUCTION, SEED_HISTORY_DAYS: '61' })).toContain(
      'SEED_HISTORY_DAYS',
    );
  });
});

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { COST_COLUMN_NAMES, COST_LABEL_KEYS, COST_PROPERTY_NAMES } from '@/domain/cost-tokens';
import { LOCALES } from '@/domain/format';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import { API_POLICIES, endpointsFor, PAGE_POLICIES, pagesFor } from '@/lib/route-policy';
import { getMessages, LOCALE_COOKIE_NAME, type Locale } from '@/messages';
import {
  call,
  ownerActor,
  signInAsStaffA,
  staffActorA,
  setupTestDatabase,
  type TestDatabase,
} from './helpers';
import { API_ROUTES, assertRouteCoverage, PAGE_READS } from './routes';

/**
 * **NFR-13, cost confidentiality, over the whole application.**
 *
 * Every staff-reachable page and endpoint is read in both languages and must contain no
 * `COST_TOKENS` entry — neither a property name nor the text that labels one on an owner
 * screen — and no seeded HPP value that is not also a selling price.
 *
 * The three other mechanisms of architecture 8.4 are checked here too: no staff-reachable
 * shape declares a cost property (a type error, proven by the absence of the name in the
 * serialised body), only two modules name a cost column, and those modules' routes are
 * owner-only.
 */
let database: TestDatabase;
let staffCookie: string;

const staffEndpoints = endpointsFor('staff');
const staffPages = pagesFor('staff');

/** The seeded HPP values that are not also a selling price: finding one is a leak. */
function tellTaleCostValues(): number[] {
  const rows = getSqlite()
    .prepare(
      `SELECT DISTINCT hpp_amount AS value FROM products
        WHERE hpp_amount NOT IN (SELECT price_amount FROM products)
          AND hpp_amount > 999`,
    )
    .all() as { value: number }[];
  return rows.map((row) => row.value);
}

function labelStringsFor(locale: Locale): string[] {
  const messages = getMessages(locale) as unknown as Record<string, Record<string, string>>;
  return COST_LABEL_KEYS.map((key) => {
    const [group, name] = key.split('.');
    const value = messages[group]?.[name];
    if (typeof value !== 'string') {
      throw new Error(`The ${locale} catalogue has no ${key}; COST_LABEL_KEYS is stale`);
    }
    return value;
  });
}

/**
 * The money properties a staff-reachable shape legitimately carries. A figure that equals a
 * seeded HPP is allowed under one of these (a price or a total may coincide with a cost) and
 * nowhere else, so a cost smuggled under a new property name is caught.
 */
const MONEY_KEYS = new Set([
  'priceAmount',
  'unitPriceAmount',
  'lineTotalAmount',
  'subtotalAmount',
  'discountAmount',
  'promoDiscountAmount',
  'taxAmount',
  'totalAmount',
  'amountReceived',
  'changeAmount',
  'netSalesAmount',
  'averageSaleAmount',
  'grossSalesAmount',
  'voidedAmount',
  'value',
  'amount',
]);

function numbersByKey(value: unknown, key: string, found: Map<string, number[]>): void {
  if (typeof value === 'number') {
    found.set(key, [...(found.get(key) ?? []), value]);
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      numbersByKey(entry, key, found);
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [name, entry] of Object.entries(value)) {
      numbersByKey(entry, name, found);
    }
  }
}

function assertNoCostIn(payload: unknown, locale: Locale, where: string): void {
  const body = JSON.stringify(payload ?? null);
  for (const token of COST_PROPERTY_NAMES) {
    expect(body, `${where} contains the cost property ${token}`).not.toContain(token);
  }
  for (const label of labelStringsFor(locale)) {
    expect(body, `${where} contains the cost label "${label}"`).not.toContain(label);
  }
  const costValues = new Set(tellTaleCostValues());
  const found = new Map<string, number[]>();
  numbersByKey(payload, '_root', found);
  for (const [key, values] of found) {
    if (MONEY_KEYS.has(key)) {
      continue;
    }
    for (const value of values) {
      expect(costValues.has(value), `${where} carries the seeded HPP ${value} under "${key}"`).toBe(
        false,
      );
    }
  }
}

beforeAll(async () => {
  database = await setupTestDatabase();
  staffCookie = await signInAsStaffA();
});

beforeEach(() => {
  resetRateLimitsForTests();
});

afterAll(() => {
  database.cleanup();
});

describe('no staff-reachable endpoint carries a cost (NFR-13)', () => {
  it('covers every registered route', () => {
    expect(() => assertRouteCoverage()).not.toThrow();
    expect(staffEndpoints.length).toBeGreaterThan(3);
    expect(staffPages.length).toBeGreaterThan(3);
  });

  it.each(LOCALES.flatMap((locale) => staffEndpoints.map((name) => [locale, name] as const)))(
    'answers %s on %s without a cost field',
    async (locale, name) => {
      const route = API_ROUTES[name];
      const response = await call(route.handler, route.method, {
        ...route.options('own'),
        cookie: staffCookie,
        headers: { cookie: `${staffCookie}; ${LOCALE_COOKIE_NAME}=${locale}` },
      });

      expect(response.status).toBeLessThan(500);
      assertNoCostIn(response.body ?? null, locale, `${name} in ${locale}`);
    },
  );

  it.each(LOCALES.flatMap((locale) => staffPages.map((route) => [locale, route] as const)))(
    'reads %s on the page %s without a cost field',
    (locale, route) => {
      const read = PAGE_READS[route];
      if (read === null) {
        return;
      }
      assertNoCostIn(read(staffActorA(), 'own'), locale, `${route} in ${locale}`);
    },
  );

  it('keeps the checkout catalogue free of cost for the owner as well (architecture 8.4)', () => {
    const catalogue = PAGE_READS['/kasir']?.(ownerActor(), 'own');

    assertNoCostIn(catalogue, 'id', 'the owner catalogue');
  });

  it('does carry the cost on the owner-only report, so the test is not vacuous', () => {
    const report = JSON.stringify(PAGE_READS['/laporan']?.(ownerActor(), 'own'));

    expect(report).toContain('costOfGoodsAmount');
    expect(report).toContain('grossProfitAmount');
    expect(report).toContain('marginTenths');
  });
});

describe('only two modules may name a cost column (architecture 4 rule 7)', () => {
  const ALLOWED = [
    'features/reports/',
    'features/catalog/',
    // The sale copies the HPP onto its line (FR-42) and never returns it: the response
    // assertions above are what prove the second half.
    'features/checkout/',
    // The seed writes the figures the snapshot comes from.
    'features/demo/seed/',
    // The schema, the invariants and the tokens themselves.
    'db/schema.ts',
    'domain/cost.ts',
    'domain/cost-tokens.ts',
  ];

  it('names a cost column nowhere else under src', () => {
    const offenders: string[] = [];
    const files = readdirSync(path.join(process.cwd(), 'src'), {
      recursive: true,
      encoding: 'utf8',
    })
      .map((entry) => entry.replaceAll('\\', '/'))
      .filter((entry) => /\.(ts|tsx)$/.test(entry))
      .filter((entry) => !entry.includes('.test.') && !entry.startsWith('test/'));

    for (const entry of files) {
      if (ALLOWED.some((allowed) => entry.includes(allowed))) {
        continue;
      }
      const source = readFileSync(path.join(process.cwd(), 'src', entry), 'utf8');
      if (COST_COLUMN_NAMES.some((column) => source.includes(column))) {
        offenders.push(entry);
      }
    }

    expect(offenders).toEqual([]);
  });

  it('serves every route of those modules to the owner only', () => {
    const costRoutes = [
      ...Object.keys(API_POLICIES).filter((name) => name.includes('/products')),
      ...Object.keys(PAGE_POLICIES).filter((route) => route.startsWith('/produk')),
      '/laporan',
      '/dasbor',
    ];

    for (const route of costRoutes) {
      const access = (API_POLICIES[route] ?? PAGE_POLICIES[route]).access;
      expect(access).not.toBe('public');
      expect(['catalog.manage', 'reports.view', 'dashboard.view']).toContain(access);
    }
  });
});

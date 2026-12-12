import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DomainError } from '@/domain/errors';
import { can } from '@/domain/permissions';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import {
  API_POLICIES,
  decidePageAccess,
  endpointsFor,
  ownerOnlyEndpoints,
  ownerOnlyPages,
  PAGE_POLICIES,
  pagesFor,
  staffOnlyEndpoints,
  staffOnlyPages,
} from '@/lib/route-policy';
import {
  BRANCH_B,
  call,
  countRows,
  ownerActor,
  signInAsOwner,
  signInAsStaffA,
  staffActorA,
  setupTestDatabase,
  type TestDatabase,
} from './helpers';
import { API_ROUTES, assertRouteCoverage, PAGE_READS } from './routes';

/**
 * **NFR-12, branch and role isolation, over the whole application.**
 *
 * It drives every page and every endpoint in the registry twice: with a staff session of
 * branch A against a record of branch B, and with a staff session against every owner-only
 * route. A route absent from `lib/route-policy.ts` fails `lib/lib.test.ts`; a route absent
 * from `src/test/routes.ts` fails here. The coverage is therefore complete, not sampled.
 */
let database: TestDatabase;
let staffCookie: string;
let ownerCookie: string;

type ErrorBody = { error: { code: string; message: string } };

const protectedEndpoints = Object.keys(API_POLICIES).filter(
  (name) => API_POLICIES[name].access !== 'public',
);
const staffEndpoints = endpointsFor('staff').filter(
  (name) => API_POLICIES[name].access !== 'public',
);
const branchScopedStaffEndpoints = staffEndpoints.filter((name) =>
  ['both', 'session', 'record'].includes(API_POLICIES[name].scope),
);
const branchScopedStaffPages = pagesFor('staff').filter((path) =>
  ['both', 'session', 'record'].includes(PAGE_POLICIES[path].scope),
);

const APP_DIRECTORY = path.join(process.cwd(), 'src', 'app');

/** Every App Router page path, with route groups removed, as the registry writes them. */
function pageRoutesUnderApp(): string[] {
  return readdirSync(APP_DIRECTORY, { recursive: true, encoding: 'utf8' })
    .map((entry) => entry.replaceAll('\\', '/'))
    .filter((entry) => entry === 'page.tsx' || entry.endsWith('/page.tsx'))
    .map((entry) => {
      const segments = entry
        .replace(/page\.tsx$/, '')
        .split('/')
        .filter((segment) => segment !== '' && !segment.startsWith('('));
      return segments.length === 0 ? '/' : `/${segments.join('/')}`;
    });
}

function pageFileFor(route: string): string {
  const match = readdirSync(APP_DIRECTORY, { recursive: true, encoding: 'utf8' })
    .map((entry) => entry.replaceAll('\\', '/'))
    .filter((entry) => entry === 'page.tsx' || entry.endsWith('/page.tsx'))
    .find((entry) => {
      const segments = entry
        .replace(/page\.tsx$/, '')
        .split('/')
        .filter((segment) => segment !== '' && !segment.startsWith('('));
      return (segments.length === 0 ? '/' : `/${segments.join('/')}`) === route;
    });
  if (!match) {
    throw new Error(`No page.tsx for ${route}`);
  }
  return path.join(APP_DIRECTORY, match);
}

/**
 * A page's own source plus the sources of the files it imports relatively — a page may
 * delegate to a screen component in its own folder, as `/stok` and `/penjualan` do.
 */
function pageSourceWithImports(route: string): string {
  const file = pageFileFor(route);
  const own = readFileSync(file, 'utf8');
  const imports = [...own.matchAll(/from '(\.[^']+)'/g)].map((found) => found[1]);
  const extra = imports.map((relative) => {
    for (const suffix of ['.tsx', '.ts', '/index.tsx']) {
      try {
        return readFileSync(path.join(path.dirname(file), `${relative}${suffix}`), 'utf8');
      } catch {
        continue;
      }
    }
    return '';
  });
  return [own, ...extra].join('\n');
}

beforeAll(async () => {
  database = await setupTestDatabase();
  staffCookie = await signInAsStaffA();
  ownerCookie = await signInAsOwner();
});

beforeEach(() => {
  resetRateLimitsForTests();
});

afterAll(() => {
  database.cleanup();
});

function callRoute(name: string, side: 'own' | 'other', cookie: string | undefined) {
  const route = API_ROUTES[name];
  return call<ErrorBody>(route.handler, route.method, { ...route.options(side), cookie });
}

describe('the registry covers the application', () => {
  it('has a case for every registered page and endpoint', () => {
    expect(() => assertRouteCoverage()).not.toThrow();
  });

  it('has owner-only routes and staff routes to test', () => {
    expect(ownerOnlyEndpoints().length).toBeGreaterThan(5);
    expect(staffEndpoints.length).toBeGreaterThan(1);
    expect(ownerOnlyPages().length).toBeGreaterThan(3);
    expect(branchScopedStaffEndpoints.length).toBeGreaterThan(0);
  });

  it('declares a permission for every page under src/app', () => {
    expect(pageRoutesUnderApp().sort()).toEqual(Object.keys(PAGE_POLICIES).sort());
  });

  it('guards every non-public page with requirePageSession and its registered permission', () => {
    for (const route of Object.keys(PAGE_POLICIES)) {
      const policy = PAGE_POLICIES[route];
      if (policy.access === 'public') {
        continue;
      }
      const source = pageSourceWithImports(route);
      if (policy.access === 'session.signOut') {
        // Every signed-in role holds this permission, so loading the actor is the whole
        // guard: `/tidak-diizinkan` must also not count against the caller's reads limit.
        expect(source).toMatch(/getPageActor|requirePageSession/);
        continue;
      }
      expect(source).toContain('requirePageSession');
      expect(source).toContain(`'${policy.access}'`);
    }
  });
});

describe('an owner-only route refuses a staff session (403, FR-2)', () => {
  it.each(ownerOnlyEndpoints())('answers 403 to a staff session calling %s', async (name) => {
    const response = await callRoute(name, 'own', staffCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
  });

  it.each(ownerOnlyEndpoints())('lets the owner past the role check on %s', async (name) => {
    const response = await callRoute(name, 'own', ownerCookie);

    expect([401, 403]).not.toContain(response.status);
  });

  it.each(ownerOnlyPages())('refuses the page %s to a staff session', (route) => {
    expect(decidePageAccess(route, 'staff')).toBe('not-permitted');
    expect(can('staff', PAGE_POLICIES[route].access as never)).toBe(false);
  });

  it.each(ownerOnlyPages())('serves the page %s to the owner', (route) => {
    expect(decidePageAccess(route, 'owner')).toBe('allow');
  });

  it('writes nothing when a staff session tries every owner-only write', async () => {
    const counts = () => ({
      products: countRows('products'),
      categories: countRows('categories'),
      branches: countRows('branches'),
      users: countRows('users'),
      movements: countRows('product_stock_movements'),
      supplyItems: countRows('supply_items'),
      supplyMovements: countRows('supply_stock_movements'),
      distributions: countRows('distributions'),
      recipeComponents: countRows('recipe_components'),
      settledCounts: countRows('stock_counts', "status = 'settled'"),
      // Not the plain row counts: the registry's fixtures create an expense and a deposit
      // to act on, so what must not change is what a **write** would have changed.
      voidedExpenses: countRows('expenses', "status = 'void'"),
      editedExpenses: countRows('expenses', "note = 'Dikoreksi pemilik (demo)'"),
      pettyCashEntries: countRows('petty_cash_entries'),
      decidedDeposits: countRows('deposits', "status <> 'submitted'"),
      // Not the note count: the registry's fixture creates an unread note to act on, so
      // what a **write** would have changed is how many of them are read (FR-52).
      readNotes: countRows('staff_notes', 'read_at IS NOT NULL'),
      voided: countRows('sales', "status = 'void'"),
      settings: countRows('shop_settings', 'low_stock_default = 5'),
    });
    const before = counts();

    for (const name of ownerOnlyEndpoints()) {
      await callRoute(name, 'own', staffCookie);
    }

    expect(counts()).toEqual(before);
  });
});

/**
 * The mirror of the block above. Five permissions are the branch's and not the owner's: it
 * reports what is on its shelves, hands its cash over, clocks itself in and writes to the
 * owner, and the owner settles the first two and reads the last two (architecture 8.5). An
 * owner session is refused there exactly as a staff session is refused an owner-only route.
 */
describe('a staff-only route refuses an owner session (403, architecture 8.5)', () => {
  it('has staff-only routes to test', () => {
    // `stock.count`, `cash.branchExpenses`, `cash.submitDeposit`, `people.recordAttendance`
    // and `people.writeNote`: the branch reports what is on its shelves, hands its cash
    // over, clocks itself in and writes to the owner, and the owner does none of them.
    expect(staffOnlyEndpoints()).toEqual([
      'POST /api/v1/stock-counts',
      'POST /api/v1/deposits',
      'POST /api/v1/attendance',
      'POST /api/v1/staff-notes',
    ]);
    expect(staffOnlyPages()).toEqual(['/stok-harian', '/pengeluaran', '/setor-kas', '/absensi']);
  });

  it.each(staffOnlyEndpoints())('answers 403 to an owner session calling %s', async (name) => {
    const response = await callRoute(name, 'own', ownerCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
  });

  it('writes nothing when the owner tries every route that belongs to the branch', async () => {
    const counts = () => ({
      stockCounts: countRows('stock_counts'),
      deposits: countRows('deposits'),
      attendance: countRows('attendance_records'),
      notes: countRows('staff_notes'),
    });
    const before = counts();

    for (const name of staffOnlyEndpoints()) {
      await callRoute(name, 'own', ownerCookie);
    }

    expect(counts()).toEqual(before);
  });

  it.each(staffOnlyPages())('refuses the page %s to the owner', (route) => {
    expect(decidePageAccess(route, 'owner')).toBe('not-permitted');
  });

  it.each(staffOnlyPages())('serves the page %s to branch staff', (route) => {
    expect(decidePageAccess(route, 'staff')).toBe('allow');
  });
});

describe("a staff session cannot reach another branch's record (404, FR-41)", () => {
  it.each(branchScopedStaffEndpoints)(
    'answers 404 to %s naming another branch, and names nothing of branch B',
    async (name) => {
      const response = await callRoute(name, 'other', staffCookie);

      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('not_found');
      expect(JSON.stringify(response.body)).not.toContain(BRANCH_B.id);
      expect(JSON.stringify(response.body)).not.toContain(BRANCH_B.name);
    },
  );

  it.each(branchScopedStaffEndpoints)(
    'lets a staff session use %s at its own branch',
    async (name) => {
      const response = await callRoute(name, 'own', staffCookie);

      expect([200, 201, 204]).toContain(response.status);
    },
  );

  it('stores nothing when a staff session posts a sale for another branch', async () => {
    const before = countRows('sales', 'branch_id = ?', BRANCH_B.id);

    const response = await callRoute('POST /api/v1/sales', 'other', staffCookie);

    expect(response.status).toBe(404);
    expect(countRows('sales', 'branch_id = ?', BRANCH_B.id)).toBe(before);
  });

  it.each(branchScopedStaffPages)(
    "refuses %s another branch's record and names nothing of branch B",
    (route) => {
      const read = PAGE_READS[route];
      if (read === null) {
        return;
      }
      let thrown: unknown = null;
      let body = '';
      try {
        body = JSON.stringify(read(staffActorA(), 'other'));
      } catch (error) {
        thrown = error;
      }
      if (thrown !== null) {
        expect(thrown).toBeInstanceOf(DomainError);
        expect((thrown as DomainError).code).toBe('not_found');
        return;
      }
      // A page that answers rather than throwing must contain no trace of branch B.
      expect(body).not.toContain(BRANCH_B.id);
      expect(body).not.toContain(BRANCH_B.name);
    },
  );

  it.each(branchScopedStaffPages)('serves %s for the staff member own branch', (route) => {
    const read = PAGE_READS[route];
    if (read === null) {
      return;
    }
    expect(() => read(staffActorA(), 'own')).not.toThrow();
  });

  it('shows the owner every branch on the same pages', () => {
    const dashboard = JSON.stringify(PAGE_READS['/dasbor']?.(ownerActor(), 'own'));
    const sales = JSON.stringify(PAGE_READS['/transaksi']?.(ownerActor(), 'own'));

    expect(dashboard).toContain(BRANCH_B.id);
    expect(sales).toContain(BRANCH_B.name);
  });

  it('answers 401, not 403, to an anonymous request on every protected endpoint', async () => {
    for (const name of protectedEndpoints) {
      const response = await callRoute(name, 'own', undefined);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('unauthenticated');
    }
  });
});

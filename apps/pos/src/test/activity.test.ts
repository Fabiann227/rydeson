import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { ACTIVITY_ACTIONS, BUSINESS_WIDE_ACTIONS } from '@/domain/activity';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import { can } from '@/domain/permissions';
import { API_POLICIES } from '@/lib/route-policy';
import {
  BRANCH_A,
  call,
  countRows,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  signInAsOwner,
  signInAsStaffA,
  type TestDatabase,
} from './helpers';
import { API_ROUTES } from './routes';

/**
 * **NFR-14, auditability.** One `activity_log` row per successful write, with the right actor,
 * role, branch and record reference — and none for a write that was refused.
 *
 * The suite drives every write endpoint in the registry, so a new endpoint that forgets to
 * append is caught here rather than in review.
 */
type LogRow = {
  actor_user_id: string;
  actor_role: string;
  branch_id: string | null;
  action: string;
  record_kind: string;
  record_id: string | null;
};

/**
 * Deleting a branch needs an empty, unprotected branch to exist first, so it has its own case
 * below rather than taking the registry's fixture.
 */
const SEPARATELY = ['DELETE /api/v1/branches/[id]'];

const writeEndpoints = Object.keys(API_POLICIES).filter(
  (name) =>
    !name.startsWith('GET ') &&
    !name.includes('/auth/') &&
    !name.includes('/locale') &&
    !SEPARATELY.includes(name),
);

let database: TestDatabase;
let ownerCookie: string;
let staffCookie: string;

function logRows(): LogRow[] {
  return getSqlite()
    .prepare(
      `SELECT actor_user_id, actor_role, branch_id, action, record_kind, record_id
         FROM activity_log ORDER BY id`,
    )
    .all() as LogRow[];
}

function clearLog(): void {
  const sqlite = getSqlite();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
  sqlite.prepare('DELETE FROM activity_log').run();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
}

beforeAll(async () => {
  database = await setupTestDatabase();
  ownerCookie = await signInAsOwner();
  staffCookie = await signInAsStaffA();
});

beforeEach(() => {
  resetRateLimitsForTests();
  clearLog();
});

afterAll(() => {
  database.cleanup();
});

describe('one entry per successful write (FR-61, NFR-14)', () => {
  it.each(writeEndpoints)('%s appends exactly one entry', async (name) => {
    const route = API_ROUTES[name];
    const access = API_POLICIES[name].access;
    // The owner, unless the endpoint belongs to the branch: Kasir, and the daily count the
    // owner may not submit at all (architecture 8.5).
    const cookie =
      access !== 'checkout.use' && access !== 'public' && can('owner', access)
        ? ownerCookie
        : staffCookie;
    setStock(BRANCH_A.id, productBySku('RTI-001').id, 50);

    const response = await call(route.handler, route.method, {
      ...route.options('own'),
      cookie,
    });

    expect([200, 201, 204]).toContain(response.status);
    expect(logRows()).toHaveLength(1);
  });

  it('appends exactly one entry when an empty branch is deleted', async () => {
    const create = API_ROUTES['POST /api/v1/branches'];
    const created = await call<{ branch: { id: string } }>(create.handler, 'POST', {
      ...create.options('own'),
      cookie: ownerCookie,
    });
    clearLog();

    const response = await call(API_ROUTES['DELETE /api/v1/branches/[id]'].handler, 'DELETE', {
      cookie: ownerCookie,
      params: { id: created.body.branch.id },
    });

    expect(response.status).toBe(204);
    expect(logRows()).toEqual([
      expect.objectContaining({
        action: 'branch_deleted',
        record_kind: 'branch',
        branch_id: null,
        record_id: created.body.branch.id,
      }),
    ]);
  });

  it('names the actor, the role and the record of a sale', async () => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    await call(API_ROUTES['POST /api/v1/sales'].handler, 'POST', {
      cookie: staffCookie,
      body: sale,
    });

    const [entry] = logRows();
    expect(entry).toMatchObject({
      actor_role: 'staff',
      branch_id: BRANCH_A.id,
      action: 'sale_completed',
      record_kind: 'sale',
      record_id: sale.id,
    });
  });

  it('writes no entry when a write is refused', async () => {
    const product = productBySku('RTI-005');
    setStock(BRANCH_A.id, product.id, 0);

    const refused = await call(API_ROUTES['POST /api/v1/sales'].handler, 'POST', {
      cookie: staffCookie,
      body: saleRequest(BRANCH_A.id, [{ sku: 'RTI-005', quantity: 1 }]),
    });

    expect(refused.status).toBe(409);
    expect(logRows()).toHaveLength(0);
  });

  it('writes no second entry when a create is replayed', async () => {
    const body = {
      id: crypto.randomUUID(),
      branchId: BRANCH_A.id,
      productId: productBySku('RTI-002').id,
      type: 'stock_in',
      quantity: 1,
    };
    const route = API_ROUTES['POST /api/v1/product-stock-movements'];

    await call(route.handler, 'POST', { cookie: ownerCookie, body });
    await call(route.handler, 'POST', { cookie: ownerCookie, body });

    expect(logRows()).toHaveLength(1);
  });

  it('logs branch administration with branch_id NULL, so the branch stays deletable', async () => {
    const administration = [
      'POST /api/v1/branches',
      'PATCH /api/v1/branches/[id]',
      'POST /api/v1/staff',
      'POST /api/v1/products',
      'POST /api/v1/categories',
      'POST /api/v1/supply-items',
      'PUT /api/v1/products/[id]/recipe',
      'PATCH /api/v1/settings',
    ];

    for (const name of administration) {
      const route = API_ROUTES[name];
      await call(route.handler, route.method, { ...route.options('own'), cookie: ownerCookie });
    }

    const rows = logRows();
    expect(rows).toHaveLength(administration.length);
    expect(rows.every((row) => row.branch_id === null)).toBe(true);
  });

  it('logs a branch-owned write against its branch', async () => {
    const route = API_ROUTES['POST /api/v1/product-stock-movements'];

    await call(route.handler, 'POST', { ...route.options('own'), cookie: ownerCookie });

    expect(logRows()[0].branch_id).toBe(BRANCH_A.id);
  });

  it('uses only actions the domain enumerates, and keeps the two lists in step', () => {
    const vocabulary = new Set<string>(ACTIVITY_ACTIONS);

    expect(BUSINESS_WIDE_ACTIONS.every((action) => vocabulary.has(action))).toBe(true);
    expect(vocabulary.size).toBe(ACTIVITY_ACTIONS.length);
  });

  it('is append-only: an update is refused by the database', async () => {
    const route = API_ROUTES['POST /api/v1/categories'];
    await call(route.handler, 'POST', { ...route.options('own'), cookie: ownerCookie });

    expect(() =>
      getSqlite().prepare("UPDATE activity_log SET action = 'tampered'").run(),
    ).toThrow();
    expect(countRows('activity_log', "action = 'tampered'")).toBe(0);
  });
});

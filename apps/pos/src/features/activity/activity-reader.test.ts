import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { ACTIVITY_ACTIONS } from '@/domain/activity';
import { DomainError } from '@/domain/errors';
import { createCategory } from '@/features/catalog/service';
import { completeSale } from '@/features/checkout/service';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  BRANCH_A,
  BRANCH_B,
  ownerActor,
  saleRequest,
  setupTestDatabase,
  staffActorA,
  STAFF_A,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { listActivity } from './queries';
import { ACTIVITY_PAGE_SIZE } from './schema';
import { activityRecordHref } from './ui/record-link';

/**
 * **FR-61's reader.** The appender has existed since slice 1 and `src/test/activity.test.ts`
 * proves it writes one row per write (NFR-14); this suite is about reading them back:
 * the filters, the order, the branch scope, the paging boundary, and what the rows may and
 * may not carry (NFR-7, BR-6).
 */
let database: TestDatabase;

/** KOP-001 does not track stock, so a sale of it needs no balance set up first. */
function sell(branchId: string) {
  return completeSale(
    saleRequest(branchId, [{ sku: 'KOP-001', quantity: 1 }]) as never,
    branchId,
    staffActorA(),
    'id',
    database.clock,
  );
}

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(() => {
  database.clock.set(new Date('2026-11-25T03:30:00.000Z'));
});

afterAll(() => {
  database.cleanup();
});

describe('what a row carries (FR-61)', () => {
  it('names the actor, the role, the place, the action and the record', () => {
    const sale = sell(BRANCH_A.id);

    const list = listActivity({ from: TEST_TODAY, to: TEST_TODAY }, ALL_BRANCHES, database.clock);

    const entry = list.items.find((row) => row.recordId === sale.sale.id);
    expect(entry).toMatchObject({
      actorUserId: STAFF_A.id,
      actorName: STAFF_A.displayName,
      actorRole: 'staff',
      action: 'sale_completed',
      recordKind: 'sale',
      place: { kind: 'branch', branchId: BRANCH_A.id, branchName: BRANCH_A.name },
    });
    expect(entry?.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('carries no sign-in address, password hash or anything else personal (NFR-7, BR-6)', () => {
    sell(BRANCH_A.id);

    const body = JSON.stringify(
      listActivity({ from: TEST_TODAY, to: TEST_TODAY }, ALL_BRANCHES, database.clock),
    );

    expect(body).not.toContain(STAFF_A.signInName);
    expect(body).not.toContain('@example.com');
    expect(body).not.toContain('passwordHash');
    expect(body).not.toContain('password_hash');
  });

  it('carries exactly the declared fields, so nothing can leak in by accident', () => {
    sell(BRANCH_A.id);

    const list = listActivity({ from: TEST_TODAY, to: TEST_TODAY }, ALL_BRANCHES, database.clock);

    expect(list.items.length).toBeGreaterThan(0);
    for (const row of list.items) {
      expect(Object.keys(row).sort()).toEqual([
        'action',
        'actorName',
        'actorRole',
        'actorUserId',
        'at',
        'id',
        'place',
        'recordId',
        'recordKind',
      ]);
    }
    for (const actor of list.actors) {
      expect(Object.keys(actor).sort()).toEqual(['displayName', 'role', 'userId']);
    }
  });

  it('calls a business-wide change the whole business, not a branch', () => {
    createCategory({ name: `Uji ${Date.now()}` }, ownerActor(), database.clock);

    const list = listActivity({ from: TEST_TODAY, to: TEST_TODAY }, ALL_BRANCHES, database.clock);

    const entry = list.items.find((row) => row.action === 'category_created');
    expect(entry?.place).toEqual({ kind: 'business' });
  });

  it('calls a movement with no branch the central store, which is not business-wide', () => {
    // A supply movement at `stock_location = 'central'` stores no branch and its action is
    // not in BUSINESS_WIDE_ACTIONS, which is the only thing telling the two nulls apart.
    const list = listActivity({}, ALL_BRANCHES, database.clock);
    const central = list.items.find((row) => row.action === 'supply_stock_in_recorded');

    expect(central?.place).toEqual({ kind: 'central' });
  });
});

describe('order and paging (FR-61)', () => {
  it('is newest first', () => {
    const list = listActivity({}, ALL_BRANCHES, database.clock);

    const instants = list.items.map((row) => Date.parse(row.at));
    expect(instants).toEqual([...instants].sort((a, b) => b - a));
  });

  it('breaks a tie on the identical instant by id, so no row is shown twice or skipped', () => {
    // Two entries at the same millisecond: the pair a single transaction appends.
    const at = database.clock.now().getTime();
    const sqlite = getSqlite();
    const insert = sqlite.prepare(
      `INSERT INTO activity_log (actor_user_id, actor_role, branch_id, action, record_kind,
         record_id, created_at) VALUES (?, 'owner', NULL, 'settings_updated', 'shop_settings',
         '1', ?)`,
    );
    insert.run(ownerActor().userId, at);
    insert.run(ownerActor().userId, at);

    const all = listActivity({}, ALL_BRANCHES, database.clock);
    const tied = all.items.filter((row) => Date.parse(row.at) === at);

    expect(tied.length).toBeGreaterThanOrEqual(2);
    const ids = tied.map((row) => row.id);
    expect(ids).toEqual([...ids].sort((a, b) => b - a));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('serves 50 per page and reports the totals', () => {
    const list = listActivity({}, ALL_BRANCHES, database.clock);

    expect(list.pageSize).toBe(ACTIVITY_PAGE_SIZE);
    expect(list.items.length).toBeLessThanOrEqual(ACTIVITY_PAGE_SIZE);
    expect(list.totalPages).toBe(Math.max(1, Math.ceil(list.totalItems / ACTIVITY_PAGE_SIZE)));
  });

  it('serves the last page for a page past the end, and says which page it served', () => {
    const list = listActivity({ page: 9999 }, ALL_BRANCHES, database.clock);

    expect(list.pageRequested).toBe(9999);
    expect(list.page).toBe(list.totalPages);
    // The claim the result line makes is true of what is on the page: the first row's index
    // is never past the total, and the last is never past it either.
    const first = (list.page - 1) * list.pageSize + 1;
    expect(first).toBeLessThanOrEqual(Math.max(1, list.totalItems));
    expect(Math.min(list.page * list.pageSize, list.totalItems)).toBeGreaterThanOrEqual(
      list.totalItems > 0 ? first : 0,
    );
    // And it is not empty, as long as the log holds anything at all.
    expect(list.items.length).toBeGreaterThan(0);
  });

  it('shows page 1 with no rows and an honest total when the range holds nothing', () => {
    const list = listActivity(
      { from: '2026-01-01', to: '2026-01-01' },
      ALL_BRANCHES,
      database.clock,
    );

    expect(list.totalItems).toBe(0);
    expect(list.page).toBe(1);
    expect(list.totalPages).toBe(1);
    expect(list.items).toEqual([]);
  });

  it('does not overlap or skip a row across a page boundary', () => {
    const first = listActivity({ page: 1 }, ALL_BRANCHES, database.clock);
    const second = listActivity({ page: 2 }, ALL_BRANCHES, database.clock);

    expect(first.totalPages).toBeGreaterThan(1);
    const ids = [...first.items, ...second.items].map((row) => row.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the filters (FR-61)', () => {
  it('filters by action kind', () => {
    const list = listActivity({ action: 'sale_completed' }, ALL_BRANCHES, database.clock);

    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.every((row) => row.action === 'sale_completed')).toBe(true);
  });

  it('filters by account', () => {
    const list = listActivity({ actorUserId: STAFF_A.id }, ALL_BRANCHES, database.clock);

    expect(list.items.length).toBeGreaterThan(0);
    expect(list.items.every((row) => row.actorUserId === STAFF_A.id)).toBe(true);
  });

  it('filters by branch, and leaves out what did not happen at that branch', () => {
    const list = listActivity({}, { kind: 'one', branchId: BRANCH_A.id }, database.clock);

    expect(list.items.length).toBeGreaterThan(0);
    expect(
      list.items.every((row) => row.place.kind === 'branch' && row.place.branchId === BRANCH_A.id),
    ).toBe(true);
    expect(JSON.stringify(list)).not.toContain(BRANCH_B.id);
  });

  it('filters by a date range, with both ends inside it', () => {
    const list = listActivity({ from: TEST_TODAY, to: TEST_TODAY }, ALL_BRANCHES, database.clock);

    expect(list.range).toEqual({ from: TEST_TODAY, to: TEST_TODAY });
    expect(list.items.length).toBeGreaterThan(0);
    for (const row of list.items) {
      // 2026-11-25 in WIB is 2026-11-24T17:00Z to 2026-11-25T17:00Z.
      expect(Date.parse(row.at)).toBeGreaterThanOrEqual(Date.parse('2026-11-24T17:00:00.000Z'));
      expect(Date.parse(row.at)).toBeLessThan(Date.parse('2026-11-25T17:00:00.000Z'));
    }
  });

  it('refuses a range that ends before it starts, naming the field', () => {
    try {
      listActivity({ from: TEST_TODAY, to: '2026-11-01' }, ALL_BRANCHES, database.clock);
      expect.unreachable('a backwards range must be refused');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('validation_failed');
      expect((error as DomainError).fields).toEqual({ to: 'range_end_before_start' });
    }
  });

  it('offers only accounts that really appear, and keeps offering them under an actor filter', () => {
    const all = listActivity({}, ALL_BRANCHES, database.clock);
    const filtered = listActivity({ actorUserId: STAFF_A.id }, ALL_BRANCHES, database.clock);

    expect(all.actors.length).toBeGreaterThan(1);
    // The select must still list every account, or there is no way back to another one.
    expect(filtered.actors.map((actor) => actor.userId).sort()).toEqual(
      all.actors.map((actor) => actor.userId).sort(),
    );
  });

  it('counts the distinct accounts and actions of the figure band', () => {
    const list = listActivity({}, ALL_BRANCHES, database.clock);

    expect(list.actorCount).toBe(new Set(list.actors.map((actor) => actor.userId)).size);
    expect(list.actionCount).toBeGreaterThan(1);
    expect(list.actionCount).toBeLessThanOrEqual(ACTIVITY_ACTIONS.length);
  });
});

describe('the related-record link (04-ui-plan.md 13.27)', () => {
  it('links a sale to its owner transaction page', () => {
    const id = crypto.randomUUID();

    expect(
      activityRecordHref({
        id: 1,
        at: '2026-11-25T03:30:00.000Z',
        actorUserId: STAFF_A.id,
        actorName: 'x',
        actorRole: 'staff',
        place: { kind: 'branch', branchId: BRANCH_A.id, branchName: BRANCH_A.name },
        action: 'sale_completed',
        recordKind: 'sale',
        recordId: id,
      }),
    ).toBe(`/transaksi/${id}`);
  });

  it('offers nothing to open for a deleted branch, whose record is gone', () => {
    expect(
      activityRecordHref({
        id: 2,
        at: '2026-11-25T03:30:00.000Z',
        actorUserId: ownerActor().userId,
        actorName: 'x',
        actorRole: 'owner',
        place: { kind: 'business' },
        action: 'branch_deleted',
        recordKind: 'branch',
        recordId: crypto.randomUUID(),
      }),
    ).toBeNull();
  });

  it('offers nothing for a movement, whose id is an integer and has no page', () => {
    expect(
      activityRecordHref({
        id: 3,
        at: '2026-11-25T03:30:00.000Z',
        actorUserId: ownerActor().userId,
        actorName: 'x',
        actorRole: 'owner',
        place: { kind: 'branch', branchId: BRANCH_A.id, branchName: BRANCH_A.name },
        action: 'stock_in_recorded',
        recordKind: 'product_stock_movement',
        recordId: '41',
      }),
    ).toBeNull();
  });

  it('points every link it does offer at a route the application really has', () => {
    const pages = new Set([
      '/transaksi/[id]',
      '/kelola-cabang/[id]',
      '/kelola-staff/[id]',
      '/produk/[id]',
      '/produk/[id]/resep',
      '/bahan/[id]',
      '/distribusi/[id]',
      '/monitor-stok/hitungan/[id]',
      '/setoran-kas/[id]',
      '/promo/[id]',
    ]);
    const id = '11111111-2222-3333-4444-555555555555';

    for (const action of ACTIVITY_ACTIONS) {
      const href = activityRecordHref({
        id: 4,
        at: '2026-11-25T03:30:00.000Z',
        actorUserId: ownerActor().userId,
        actorName: 'x',
        actorRole: 'owner',
        place: { kind: 'business' },
        action,
        recordKind: 'sale',
        recordId: id,
      });
      if (href !== null) {
        expect(pages.has(href.replace(id, '[id]'))).toBe(true);
      }
    }
  });
});

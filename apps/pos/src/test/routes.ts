import { getSqlite } from '@/db/client';
import { CENTRAL_LOCATION_PARAM } from '@/domain/supply';
import { addDays } from '@/domain/time';
import { listActivity } from '@/features/activity/queries';
import { listDemoAccounts } from '@/features/auth/queries';
import { list as listBranches } from '@/features/branches/queries';
import {
  getProduct,
  getRecipe,
  getSupplyItem,
  listProductsAndCategories,
  listSupplyItemsWithLimits,
} from '@/features/catalog/queries';
import {
  getBranchExpenseSheet,
  getDepositDecision,
  getDepositSheet,
  getPettyCash,
  listDeposits,
  listExpenses,
} from '@/features/cash/queries';
import { getCatalog } from '@/features/checkout/queries';
import {
  getAttendanceToday,
  listAttendance,
  listBranchNotes,
  listNotes,
} from '@/features/people/queries';
import { listOutbox } from '@/features/outbox/queries';
import { getClaimPromoSheet, getPromo, listPromos } from '@/features/promos/queries';
import { getDashboard, getReport } from '@/features/reports/queries';
import { getSale, listSales } from '@/features/sales/queries';
import { getSettings } from '@/features/settings/queries';
import { listStaffAccounts } from '@/features/staff/queries';
import {
  getDailyCountSheet,
  getMonitor,
  getProductCard,
  getStockCount,
  listPendingCountSummaries,
} from '@/features/stock/queries';
import {
  getBranchSupplyStock,
  getDistribution,
  getDistributionSheet,
  getSupplyCard,
  getSupplyMonitor,
} from '@/features/supply/queries';
import { resolveSupplyScope } from '@/features/supply/schema';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import type { RouteHandler } from '@/lib/http/api-handler';
import { API_POLICIES, PAGE_POLICIES } from '@/lib/route-policy';
import { resolveReadScope, resolveWriteBranch } from '@/lib/scope';
import { POST as signIn } from '@/app/api/v1/auth/sign-in/route';
import { POST as signOut } from '@/app/api/v1/auth/sign-out/route';
import { PATCH as updateBranch, DELETE as deleteBranch } from '@/app/api/v1/branches/[id]/route';
import { POST as createBranch } from '@/app/api/v1/branches/route';
import { GET as catalog } from '@/app/api/v1/catalog/route';
import {
  DELETE as deleteCategory,
  PATCH as renameCategory,
} from '@/app/api/v1/categories/[id]/route';
import { POST as createCategory } from '@/app/api/v1/categories/route';
import { GET as health } from '@/app/api/v1/health/route';
import { POST as setLocale } from '@/app/api/v1/locale/route';
import { POST as recordStockEntry } from '@/app/api/v1/product-stock-movements/route';
import { PUT as setRecipe } from '@/app/api/v1/products/[id]/recipe/route';
import { PATCH as updateProduct } from '@/app/api/v1/products/[id]/route';
import { POST as createProduct } from '@/app/api/v1/products/route';
import { POST as createDistribution } from '@/app/api/v1/distributions/route';
import { POST as decideDeposit } from '@/app/api/v1/deposits/[id]/decide/route';
import { POST as submitDeposit } from '@/app/api/v1/deposits/route';
import { PATCH as updateExpense } from '@/app/api/v1/expenses/[id]/route';
import { POST as voidExpense } from '@/app/api/v1/expenses/[id]/void/route';
import { POST as recordExpense } from '@/app/api/v1/expenses/route';
import { POST as topUpPettyCash } from '@/app/api/v1/petty-cash-entries/route';
import { POST as recordAttendance } from '@/app/api/v1/attendance/route';
import { POST as markNoteRead } from '@/app/api/v1/staff-notes/[id]/read/route';
import { POST as writeStaffNote } from '@/app/api/v1/staff-notes/route';
import { POST as decideStockCount } from '@/app/api/v1/stock-counts/[id]/decide/route';
import { POST as submitStockCount } from '@/app/api/v1/stock-counts/route';
import { PATCH as updateSupplyItem } from '@/app/api/v1/supply-items/[id]/route';
import { POST as createSupplyItem } from '@/app/api/v1/supply-items/route';
import { POST as recordSupplyStockEntry } from '@/app/api/v1/supply-stock-movements/route';
import { POST as voidSale } from '@/app/api/v1/sales/[id]/void/route';
import { POST as completeSale } from '@/app/api/v1/sales/route';
import { GET as exportTransactions } from '@/app/api/v1/reports/transactions.csv/route';
import { PATCH as updateSettings } from '@/app/api/v1/settings/route';
import { PATCH as updateStaff } from '@/app/api/v1/staff/[id]/route';
import { POST as createStaff } from '@/app/api/v1/staff/route';
import { PATCH as updatePromo } from '@/app/api/v1/promos/[id]/route';
import { POST as createPromo } from '@/app/api/v1/promos/route';
import {
  BRANCH_A,
  BRANCH_B,
  saleRequest,
  STAFF_A,
  STAFF_B,
  TEST_NOW,
  TEST_TODAY,
  type CallOptions,
} from './helpers';

/**
 * Every route of the application, as data, so the two whole-application suites of
 * architecture 14 (`isolation.test.ts`, NFR-12 and `cost-tokens.test.ts`, NFR-13) drive all of
 * them rather than a sample. A route in `src/app` that is missing from `lib/route-policy.ts`
 * fails `lib/lib.test.ts`; a route in the registry that is missing here fails both suites.
 */
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
/** `own` names the actor's own branch or a record of it; `other` names branch B's. */
export type Side = 'own' | 'other';

export type ApiRouteCase = {
  handler: RouteHandler;
  method: Method;
  options: (side: Side) => CallOptions;
};

function firstSaleOf(branchId: string): string {
  const row = getSqlite()
    .prepare(
      `SELECT id FROM sales WHERE branch_id = ? AND status = 'completed'
        ORDER BY completed_at DESC LIMIT 1`,
    )
    .get(branchId) as { id: string } | undefined;
  if (!row) {
    throw new Error(`The seed has no completed sale at branch ${branchId}`);
  }
  return row.id;
}

function someProductId(tracked: boolean): string {
  const row = getSqlite()
    .prepare(`SELECT id FROM products WHERE track_stock = ? LIMIT 1`)
    .get(tracked ? 1 : 0) as { id: string };
  return row.id;
}

function emptyCategoryId(): string {
  const row = getSqlite()
    .prepare(
      `SELECT id FROM categories
        WHERE NOT EXISTS (SELECT 1 FROM products WHERE products.category_id = categories.id)
        LIMIT 1`,
    )
    .get() as { id: string };
  return row.id;
}

function categoryWithProductsId(): string {
  const row = getSqlite()
    .prepare(
      `SELECT id FROM categories
        WHERE EXISTS (SELECT 1 FROM products WHERE products.category_id = categories.id)
        LIMIT 1`,
    )
    .get() as { id: string };
  return row.id;
}

/** A tracked product with a balance row at that branch: what a count may name. */
function someTrackedProductAt(branchId: string): string {
  const row = getSqlite()
    .prepare(
      `SELECT product_stock.product_id AS id FROM product_stock
         JOIN products ON products.id = product_stock.product_id
        WHERE product_stock.branch_id = ? AND products.track_stock = 1
        LIMIT 1`,
    )
    .get(branchId) as { id: string };
  return row.id;
}

/** One `confirm` per variance of a count: the body its decide endpoint requires. */
function varianceDecisionsOf(stockCountId: string): { productId: string; decision: string }[] {
  const rows = getSqlite()
    .prepare(
      `SELECT product_id AS productId FROM stock_count_lines
        WHERE stock_count_id = ? AND variance <> 0`,
    )
    .all(stockCountId) as { productId: string }[];
  return rows.map((row) => ({ productId: row.productId, decision: 'confirm' }));
}

/**
 * The active supply item the central store holds most of, so a distribution fixture always
 * has something to send — an item a previous case created would have a balance of 0.
 */
function someSupplyItemId(): string {
  const row = getSqlite()
    .prepare(
      `SELECT supply_items.id FROM supply_items
         JOIN supply_stock ON supply_stock.supply_item_id = supply_items.id
                          AND supply_stock.stock_location = 'central'
        WHERE supply_items.is_active = 1
        ORDER BY supply_stock.quantity_on_hand DESC, supply_items.name LIMIT 1`,
    )
    .get() as { id: string };
  return row.id;
}

/**
 * The fixture count's own business date, one day before today: a branch may have only one
 * pending count per date, and today's belongs to the staff submission case.
 */
const FIXTURE_COUNT_DATE = addDays(TEST_TODAY, -1);

/**
 * A pending count at one branch with one difference of −1, written directly so the fixture
 * appends no `activity_log` row of its own — `activity.test.ts` asserts that one call writes
 * exactly one entry, and the same reason makes `setStock` a raw insert.
 */
export function pendingStockCountAt(branchId: string): string {
  const sqlite = getSqlite();
  const open = sqlite
    .prepare(
      `SELECT id FROM stock_counts
        WHERE branch_id = ? AND business_date = ? AND status = 'pending' LIMIT 1`,
    )
    .get(branchId, FIXTURE_COUNT_DATE) as { id: string } | undefined;
  if (open) {
    return open.id;
  }
  const product = sqlite
    .prepare(
      `SELECT product_stock.product_id AS id, product_stock.quantity_on_hand AS onHand
         FROM product_stock
         JOIN products ON products.id = product_stock.product_id
        WHERE product_stock.branch_id = ? AND products.track_stock = 1
          AND product_stock.quantity_on_hand >= 2
        LIMIT 1`,
    )
    .get(branchId) as { id: string; onHand: number };
  const staff = sqlite
    .prepare(`SELECT id FROM users WHERE branch_id = ? LIMIT 1`)
    .get(branchId) as { id: string };
  const id = crypto.randomUUID();
  const at = TEST_NOW.getTime();
  sqlite
    .prepare(
      `INSERT INTO stock_counts (id, branch_id, business_date, status, submitted_by_id,
         submitted_at, settled_by_id, settled_at, created_at, updated_at)
       VALUES (?, ?, ?, 'pending', ?, ?, NULL, NULL, ?, ?)`,
    )
    .run(id, branchId, FIXTURE_COUNT_DATE, staff.id, at, at, at);
  sqlite
    .prepare(
      `INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity,
         recorded_quantity, variance, decision, movement_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', NULL, ?, ?)`,
    )
    .run(id, product.id, product.onHand - 1, product.onHand, -1, at, at);
  return id;
}

/** A distribution of one unit from the central store to a branch, written directly. */
export function distributionTo(branchId: string): string {
  const sqlite = getSqlite();
  const existing = sqlite
    .prepare(`SELECT id FROM distributions WHERE branch_id = ? LIMIT 1`)
    .get(branchId) as { id: string } | undefined;
  if (existing) {
    return existing.id;
  }
  const owner = sqlite.prepare(`SELECT id FROM users WHERE role = 'owner' LIMIT 1`).get() as {
    id: string;
  };
  const id = crypto.randomUUID();
  const at = TEST_NOW.getTime();
  sqlite
    .prepare(
      `INSERT INTO distributions (id, direction, branch_id, created_by_id, created_at)
       VALUES (?, 'to_branch', ?, ?, ?)`,
    )
    .run(id, branchId, owner.id, at);
  sqlite
    .prepare(
      `INSERT INTO distribution_lines (distribution_id, supply_item_id, quantity, created_at)
       VALUES (?, ?, 1, ?)`,
    )
    .run(id, someSupplyItemId(), at);
  return id;
}

/**
 * A recorded expense paid from the till at one branch, written directly so the fixture
 * appends no `activity_log` row of its own — `activity.test.ts` asserts that one call writes
 * exactly one entry. A till expense on purpose: the amount and the source of a petty-cash
 * expense are locked (api.md, `PATCH /api/v1/expenses/{id}`), so the edit case needs this one.
 */
export function recordedExpenseAt(branchId: string): string {
  const sqlite = getSqlite();
  const existing = sqlite
    .prepare(
      `SELECT id FROM expenses WHERE branch_id = ? AND status = 'recorded' AND source = 'till'
        ORDER BY business_date DESC LIMIT 1`,
    )
    .get(branchId) as { id: string } | undefined;
  if (existing) {
    return existing.id;
  }
  const staff = sqlite
    .prepare(`SELECT id FROM users WHERE branch_id = ? LIMIT 1`)
    .get(branchId) as { id: string };
  const id = crypto.randomUUID();
  const at = TEST_NOW.getTime();
  sqlite
    .prepare(
      `INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note,
         status, recorded_by_id, recorded_at, voided_by_id, voided_at, void_reason,
         created_at, updated_at)
       VALUES (?, ?, ?, 'transport', 45000, 'till', 'Ongkos kirim (demo)', 'recorded', ?, ?,
         NULL, NULL, NULL, ?, ?)`,
    )
    .run(id, branchId, TEST_TODAY, staff.id, at, at, at);
  return id;
}

/**
 * A submitted deposit at one branch, waiting for the owner. One live deposit per branch and
 * date, so the fixture walks back from today until it finds a free date; the seed leaves
 * Cabang Dago's today free on purpose, for the staff submission case.
 */
export function submittedDepositAt(branchId: string): string {
  const sqlite = getSqlite();
  const existing = sqlite
    .prepare(
      `SELECT id FROM deposits WHERE branch_id = ? AND status = 'submitted'
        ORDER BY business_date DESC LIMIT 1`,
    )
    .get(branchId) as { id: string } | undefined;
  if (existing) {
    return existing.id;
  }
  const staff = sqlite
    .prepare(`SELECT id FROM users WHERE branch_id = ? LIMIT 1`)
    .get(branchId) as { id: string };
  const taken = sqlite
    .prepare(
      `SELECT business_date AS date FROM deposits
        WHERE branch_id = ? AND status <> 'rejected'`,
    )
    .all(branchId) as { date: string }[];
  const used = new Set(taken.map((row) => row.date));
  // Never today: the branch's own submission case needs today free, and this fixture must
  // not take it away from it.
  let businessDate = addDays(TEST_TODAY, -1);
  for (let back = 2; used.has(businessDate); back += 1) {
    businessDate = addDays(TEST_TODAY, -back);
  }
  const id = crypto.randomUUID();
  const at = TEST_NOW.getTime();
  sqlite
    .prepare(
      `INSERT INTO deposits (id, branch_id, business_date, amount, note, status,
         expected_cash_amount, variance_amount, surplus_reason, reject_reason,
         submitted_by_id, submitted_at, decided_by_id, decided_at, created_at, updated_at)
       VALUES (?, ?, ?, 0, '', 'submitted', 0, 0, NULL, NULL, ?, ?, NULL, NULL, ?, ?)`,
    )
    .run(id, branchId, businessDate, staff.id, at, at, at);
  return id;
}

/**
 * An unread note at one branch, waiting for the owner. Written directly, so the fixture
 * appends no `activity_log` row of its own — `activity.test.ts` asserts that one call writes
 * exactly one entry. A **new** note each time the branch has none unread, because marking
 * read is a one-way transition (FR-52) and the previous case may have used it up.
 */
export function unreadNoteAt(branchId: string): string {
  const sqlite = getSqlite();
  const existing = sqlite
    .prepare(
      `SELECT id FROM staff_notes WHERE branch_id = ? AND read_at IS NULL
        ORDER BY created_at DESC LIMIT 1`,
    )
    .get(branchId) as { id: string } | undefined;
  if (existing) {
    return existing.id;
  }
  const staff = sqlite
    .prepare(`SELECT id FROM users WHERE branch_id = ? LIMIT 1`)
    .get(branchId) as { id: string };
  const id = crypto.randomUUID();
  const at = TEST_NOW.getTime();
  sqlite
    .prepare(
      `INSERT INTO staff_notes (id, branch_id, author_user_id, body, read_by_id, read_at,
         created_at, updated_at)
       VALUES (?, ?, ?, 'Catatan uji untuk pemilik (demo).', NULL, NULL, ?, ?)`,
    )
    .run(id, branchId, staff.id, at, at);
  return id;
}

/**
 * A promo with **no claim**, which the owner may therefore still edit (FR-55). The seed has
 * one by design — the promo that has not started yet — and a test that used up an editable
 * promo would leave the registry without one, so this falls back to writing a fresh promo
 * directly. Written directly, like every other fixture, so it appends no `activity_log` row:
 * `activity.test.ts` asserts that one call writes exactly one entry.
 */
export function claimFreePromo(): string {
  const sqlite = getSqlite();
  const existing = sqlite
    .prepare(
      `SELECT promos.id FROM promos
        WHERE NOT EXISTS (SELECT 1 FROM promo_claims WHERE promo_claims.promo_id = promos.id)
        ORDER BY promos.starts_on DESC LIMIT 1`,
    )
    .get() as { id: string } | undefined;
  if (existing) {
    return existing.id;
  }
  const id = crypto.randomUUID();
  const at = TEST_NOW.getTime();
  sqlite
    .prepare(
      `INSERT INTO promos (id, name, terms, rule_type, rule_value, starts_on, ends_on,
         max_claims, is_active, created_at, updated_at)
       VALUES (?, ?, ?, 'percent', 10, ?, ?, 100, 1, ?, ?)`,
    )
    .run(
      id,
      `Promo Uji ${id.slice(0, 8)} (demo)`,
      'Promo uji untuk pengujian otomatis. Potongan 10% untuk semua minuman.',
      TEST_TODAY,
      addDays(TEST_TODAY, 7),
      at,
      at,
    );
  sqlite
    .prepare(`INSERT INTO promo_branches (promo_id, branch_id) VALUES (?, ?)`)
    .run(id, BRANCH_A.id);
  return id;
}

const branchOf = (side: Side) => (side === 'own' ? BRANCH_A : BRANCH_B);

/** One valid request per endpoint, differing only in which branch or record it names. */
export const API_ROUTES: Record<string, ApiRouteCase> = {
  'POST /api/v1/auth/sign-in': {
    handler: signIn,
    method: 'POST',
    options: () => ({
      body: { signInName: STAFF_A.signInName, password: STAFF_A.password },
      clientAddress: '198.51.100.251',
    }),
  },
  'POST /api/v1/auth/sign-out': { handler: signOut, method: 'POST', options: () => ({}) },
  'POST /api/v1/locale': {
    handler: setLocale,
    method: 'POST',
    options: () => ({ body: { locale: 'en' } }),
  },
  'GET /api/v1/health': { handler: health, method: 'GET', options: () => ({}) },
  'GET /api/v1/catalog': {
    handler: catalog,
    method: 'GET',
    options: (side) => ({ query: `branchId=${branchOf(side).id}` }),
  },
  'POST /api/v1/sales': {
    handler: completeSale,
    method: 'POST',
    options: (side) => ({
      body: saleRequest(branchOf(side).id, [{ sku: 'KOP-002', quantity: 1 }]),
    }),
  },
  'POST /api/v1/sales/[id]/void': {
    handler: voidSale,
    method: 'POST',
    options: (side) => ({
      body: { reason: 'wrong_item' },
      params: { id: firstSaleOf(branchOf(side).id) },
    }),
  },
  'POST /api/v1/branches': {
    handler: createBranch,
    method: 'POST',
    options: () => ({
      body: {
        id: crypto.randomUUID(),
        code: `UJ${Math.floor(Math.random() * 90 + 10)}`,
        name: `Cabang Uji ${crypto.randomUUID().slice(0, 8)}`,
        city: 'Bandung',
        taxEnabled: false,
        taxRatePercent: 11,
      },
    }),
  },
  'PATCH /api/v1/branches/[id]': {
    handler: updateBranch,
    method: 'PATCH',
    options: (side) => ({ body: { city: 'Bandung' }, params: { id: branchOf(side).id } }),
  },
  'DELETE /api/v1/branches/[id]': {
    handler: deleteBranch,
    method: 'DELETE',
    options: (side) => ({ params: { id: branchOf(side).id } }),
  },
  'POST /api/v1/staff': {
    handler: createStaff,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        displayName: 'Staf Uji',
        signInName: `uji.${crypto.randomUUID().slice(0, 8)}@example.com`,
        branchId: branchOf(side).id,
        password: 'kata-sandi-uji',
      },
    }),
  },
  'PATCH /api/v1/staff/[id]': {
    handler: updateStaff,
    method: 'PATCH',
    options: (side) => ({
      body: { displayName: 'Staf Uji' },
      params: { id: side === 'own' ? STAFF_A.id : STAFF_B.id },
    }),
  },
  'POST /api/v1/products': {
    handler: createProduct,
    method: 'POST',
    options: () => ({
      body: {
        name: 'Kopi Uji',
        sku: `UJI-${crypto.randomUUID().slice(0, 8)}`,
        categoryId: categoryWithProductsId(),
        priceAmount: 10_000,
        hppAmount: 4_000,
        trackStock: false,
        lowStockThreshold: null,
        isActive: true,
      },
    }),
  },
  'PATCH /api/v1/products/[id]': {
    handler: updateProduct,
    method: 'PATCH',
    options: () => ({ body: { isActive: true }, params: { id: someProductId(false) } }),
  },
  'POST /api/v1/categories': {
    handler: createCategory,
    method: 'POST',
    options: () => ({ body: { name: `Uji ${crypto.randomUUID().slice(0, 8)}` } }),
  },
  'PATCH /api/v1/categories/[id]': {
    handler: renameCategory,
    method: 'PATCH',
    options: () => ({
      body: { name: `Kategori ${crypto.randomUUID().slice(0, 8)}` },
      params: { id: categoryWithProductsId() },
    }),
  },
  'DELETE /api/v1/categories/[id]': {
    handler: deleteCategory,
    method: 'DELETE',
    options: () => ({ params: { id: emptyCategoryId() } }),
  },
  'POST /api/v1/product-stock-movements': {
    handler: recordStockEntry,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        productId: someProductId(true),
        type: 'stock_in',
        quantity: 1,
      },
    }),
  },
  'PUT /api/v1/products/[id]/recipe': {
    handler: setRecipe,
    method: 'PUT',
    options: () => ({
      body: {
        hppSource: 'recipe',
        components: [{ supplyItemId: someSupplyItemId(), quantityPerUnit: 2 }],
      },
      params: { id: someProductId(false) },
    }),
  },
  'POST /api/v1/supply-items': {
    handler: createSupplyItem,
    method: 'POST',
    options: () => ({
      body: {
        id: crypto.randomUUID(),
        name: `Bahan Uji ${crypto.randomUUID().slice(0, 8)}`,
        unit: 'gram',
        costPerUnitAmount: 12,
        lowStockThreshold: 100,
        isActive: true,
      },
    }),
  },
  'PATCH /api/v1/supply-items/[id]': {
    handler: updateSupplyItem,
    method: 'PATCH',
    // The threshold, not the cost: a cost change also rewrites the HPP of every recipe
    // product and logs one entry per rewrite, which `activity.test.ts` covers separately.
    options: () => ({ body: { lowStockThreshold: 120 }, params: { id: someSupplyItemId() } }),
  },
  'POST /api/v1/supply-stock-movements': {
    handler: recordSupplyStockEntry,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        location: { kind: 'branch', branchId: branchOf(side).id },
        supplyItemId: someSupplyItemId(),
        type: 'stock_in',
        quantity: 1,
      },
    }),
  },
  'POST /api/v1/distributions': {
    handler: createDistribution,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        direction: 'to_branch',
        lines: [{ supplyItemId: someSupplyItemId(), quantity: 1 }],
      },
    }),
  },
  'POST /api/v1/stock-counts': {
    handler: submitStockCount,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        lines: [{ productId: someTrackedProductAt(branchOf(side).id), countedQuantity: 1 }],
      },
    }),
  },
  'POST /api/v1/stock-counts/[id]/decide': {
    handler: decideStockCount,
    method: 'POST',
    options: (side) => {
      const countId = pendingStockCountAt(branchOf(side).id);
      return {
        body: { decisions: varianceDecisionsOf(countId) },
        params: { id: countId },
      };
    },
  },
  'POST /api/v1/expenses': {
    handler: recordExpense,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        category: 'packaging',
        amount: 25_000,
        source: 'till',
        note: 'Gelas plastik (demo)',
      },
    }),
  },
  'PATCH /api/v1/expenses/[id]': {
    handler: updateExpense,
    method: 'PATCH',
    options: (side) => ({
      body: { note: 'Dikoreksi pemilik (demo)' },
      params: { id: recordedExpenseAt(branchOf(side).id) },
    }),
  },
  'POST /api/v1/expenses/[id]/void': {
    handler: voidExpense,
    method: 'POST',
    options: (side) => ({
      body: { reason: 'Dicatat dua kali (demo)' },
      params: { id: recordedExpenseAt(branchOf(side).id) },
    }),
  },
  'POST /api/v1/petty-cash-entries': {
    handler: topUpPettyCash,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        amount: 100_000,
        note: 'Top-up uji (demo)',
      },
    }),
  },
  'POST /api/v1/deposits': {
    handler: submitDeposit,
    method: 'POST',
    options: (side) => {
      const branch = branchOf(side);
      const { expected } = getDepositSheet(branch.id, { kind: 'all' }, getClock());
      return {
        body: {
          id: crypto.randomUUID(),
          branchId: branch.id,
          amount: Math.max(0, expected.expectedCashAmount),
          note: '',
          expectedCashAmount: expected.expectedCashAmount,
        },
      };
    },
  },
  'POST /api/v1/deposits/[id]/decide': {
    handler: decideDeposit,
    method: 'POST',
    options: (side) => {
      const depositId = submittedDepositAt(branchOf(side).id);
      const view = getDepositDecision({ kind: 'all' }, depositId);
      return {
        body: { decision: 'confirm', expectedCashAmount: view.expected.expectedCashAmount },
        params: { id: depositId },
      };
    },
  },
  'POST /api/v1/attendance': {
    handler: recordAttendance,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        kind: 'clock_in',
        photoMarker: 'foto_simulasi',
      },
    }),
  },
  'POST /api/v1/staff-notes': {
    handler: writeStaffNote,
    method: 'POST',
    options: (side) => ({
      body: {
        id: crypto.randomUUID(),
        branchId: branchOf(side).id,
        body: 'Mesin kopi perlu diperiksa teknisi minggu ini (demo).',
      },
    }),
  },
  'POST /api/v1/staff-notes/[id]/read': {
    handler: markNoteRead,
    method: 'POST',
    options: (side) => ({ params: { id: unreadNoteAt(branchOf(side).id) } }),
  },
  'POST /api/v1/promos': {
    handler: createPromo,
    method: 'POST',
    options: () => ({
      body: {
        id: crypto.randomUUID(),
        name: `Promo Uji ${crypto.randomUUID().slice(0, 8)}`,
        terms: 'Potongan uji untuk pengujian otomatis. Satu potongan per transaksi.',
        rule: { type: 'percent', value: 10 },
        startsOn: TEST_TODAY,
        endsOn: addDays(TEST_TODAY, 7),
        branchIds: [BRANCH_A.id],
        maxClaims: 100,
      },
    }),
  },
  // Renaming a claim-free promo: an edit the owner may always make, so the case drives the
  // real rule rather than only the deactivation (FR-55).
  'PATCH /api/v1/promos/[id]': {
    handler: updatePromo,
    method: 'PATCH',
    options: () => ({
      body: { terms: 'Syarat diperbarui oleh pemilik untuk pengujian otomatis (demo).' },
      params: { id: claimFreePromo() },
    }),
  },
  'PATCH /api/v1/settings': {
    handler: updateSettings,
    method: 'PATCH',
    options: () => ({ body: { lowStockDefault: 5 } }),
  },
  // Slice 6. The one endpoint that answers with a file rather than JSON (FR-60); `call`
  // returns its text in `text` and leaves `body` undefined, because the answer is not JSON.
  'GET /api/v1/reports/transactions.csv': {
    handler: exportTransactions,
    method: 'GET',
    options: (side) => ({ query: `branchIds=${branchOf(side).id}` }),
  },
};

/**
 * What each page reads. A page is a Server Component that cannot be rendered outside the
 * framework, so the suites drive the **one query function** each page calls (architecture 7.3
 * requires exactly one) with the scope the page resolves from the actor. `null` means the page
 * reads no resettable data.
 */
export type PageReadCase = ((actor: Actor, side: Side) => unknown) | null;

export const PAGE_READS: Record<string, PageReadCase> = {
  '/': null,
  '/masuk': () => listDemoAccounts(),
  '/tidak-diizinkan': null,
  '/tidak-ditemukan': null,
  '/kasir': (actor, side) =>
    getCatalog(
      resolveWriteBranch(actor, side === 'own' ? (actor.branchId ?? BRANCH_A.id) : BRANCH_B.id),
      getClock(),
    ),
  '/riwayat': (actor) => listSales({}, resolveReadScope(actor, null), getClock()),
  '/riwayat/[id]': (actor, side) =>
    getSale(firstSaleOf(branchOf(side).id), resolveReadScope(actor, null)),
  '/transaksi': (actor) => listSales({}, resolveReadScope(actor, null), getClock()),
  '/transaksi/[id]': (actor, side) =>
    getSale(firstSaleOf(branchOf(side).id), resolveReadScope(actor, null)),
  '/dasbor': (actor) => getDashboard(resolveReadScope(actor, null), getClock()),
  '/laporan': (actor) => getReport({ branchIds: [] }, resolveReadScope(actor, null), getClock()),
  '/produk': () => listProductsAndCategories(),
  '/produk/baru': () => listProductsAndCategories(),
  '/produk/[id]': () => getProduct(someProductId(false)),
  '/produk/[id]/resep': () => getRecipe(someProductId(false)),
  '/bahan': () => ({
    items: listSupplyItemsWithLimits(),
    central: getSupplyMonitor({ includeCentral: true, branches: 'none' }, 'Pusat'),
  }),
  '/bahan/baru': () => listSupplyItemsWithLimits(),
  '/bahan/[id]': () => getSupplyItem(someSupplyItemId()),
  '/stok-harian': (actor, side) => ({
    sheet: getDailyCountSheet(
      resolveWriteBranch(actor, side === 'own' ? (actor.branchId ?? BRANCH_A.id) : BRANCH_B.id),
      getClock(),
    ),
    supplies: getBranchSupplyStock(
      resolveSupplyScope(actor, side === 'own' ? undefined : BRANCH_B.id),
      'Pusat',
    ),
  }),
  '/monitor-stok': (actor) => ({
    monitor: getMonitor(resolveReadScope(actor, null)),
    pending: listPendingCountSummaries(resolveReadScope(actor, null)),
  }),
  '/monitor-stok/bahan': (actor, side) =>
    getSupplyMonitor(resolveSupplyScope(actor, side === 'own' ? undefined : BRANCH_B.id), 'Pusat'),
  '/monitor-stok/pusat/[supplyItemId]': (actor, side) =>
    getSupplyCard(
      resolveSupplyScope(actor, side === 'own' ? CENTRAL_LOCATION_PARAM : BRANCH_B.id),
      side === 'own' ? { kind: 'central' } : { kind: 'branch', branchId: BRANCH_B.id },
      someSupplyItemId(),
      1,
      'Pusat',
    ),
  '/monitor-stok/hitungan/[id]': (actor, side) =>
    getStockCount(resolveReadScope(actor, null), pendingStockCountAt(branchOf(side).id)),
  '/distribusi/baru': () => getDistributionSheet(),
  '/distribusi/[id]': (actor, side) =>
    getDistribution(
      resolveSupplyScope(actor, side === 'own' ? undefined : BRANCH_B.id),
      distributionTo(branchOf(side).id),
    ),
  '/monitor-stok/[branchId]/[productId]': (actor, side) =>
    getProductCard(resolveReadScope(actor, null), branchOf(side).id, someProductId(true), 1),
  '/pengeluaran': (actor, side) => {
    const branchId = side === 'own' ? (actor.branchId ?? BRANCH_A.id) : BRANCH_B.id;
    const scope = resolveReadScope(actor, null);
    return {
      sheet: getBranchExpenseSheet(branchId, scope, getClock()),
      // FR-52's staff half lives in this screen's footer (04-ui-plan.md 20 assumption 4).
      notes: listBranchNotes(branchId, scope),
    };
  },
  '/setor-kas': (actor, side) =>
    getDepositSheet(
      side === 'own' ? (actor.branchId ?? BRANCH_A.id) : BRANCH_B.id,
      resolveReadScope(actor, null),
      getClock(),
    ),
  '/petty-cash': (actor, side) =>
    getPettyCash(resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), 1, getClock()),
  '/kelola-pengeluaran': (actor, side) =>
    listExpenses({}, resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), getClock()),
  '/setoran-kas': (actor, side) =>
    listDeposits({}, resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), getClock()),
  '/setoran-kas/[id]': (actor, side) =>
    getDepositDecision(resolveReadScope(actor, null), submittedDepositAt(branchOf(side).id)),
  '/kelola-cabang': () => listBranches({ kind: 'all' }),
  '/kelola-cabang/baru': () => listBranches({ kind: 'all' }),
  '/kelola-cabang/[id]': () => listBranches({ kind: 'all' }),
  '/kelola-staff': () => listStaffAccounts(),
  '/kelola-staff/baru': () => listStaffAccounts(),
  '/kelola-staff/[id]': () => listStaffAccounts(),
  '/absensi': (actor, side) =>
    getAttendanceToday(
      side === 'own' ? (actor.branchId ?? BRANCH_A.id) : BRANCH_B.id,
      actor.userId,
      actor.displayName,
      resolveReadScope(actor, null),
      getClock(),
    ),
  '/catatan-karyawan': (actor, side) =>
    listNotes({}, resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), getClock()),
  '/absensi-karyawan': (actor, side) =>
    listAttendance({}, resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), getClock()),
  '/klaim-promo': (actor, side) =>
    getClaimPromoSheet(
      side === 'own' ? (actor.branchId ?? BRANCH_A.id) : BRANCH_B.id,
      resolveReadScope(actor, null),
      getClock(),
    ),
  '/promo': () => listPromos(getClock()),
  '/promo/baru': () => listPromos(getClock()),
  '/promo/[id]': () => getPromo(claimFreePromo(), getClock(), 'id'),
  '/pengaturan': () => ({
    settings: getSettings(),
    branches: listBranches({ kind: 'all' }),
  }),
  // Slice 6. `/kelola-data` runs no query against resettable data: the file is built by the
  // CSV endpoint when the button is pressed, so the page's only read is the branch list.
  '/kelola-data': (actor) => listBranches(resolveReadScope(actor, null)),
  '/log-aktivitas': (actor, side) =>
    listActivity({}, resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), getClock()),
  '/pengaturan/pesan': (actor, side) =>
    listOutbox({}, resolveReadScope(actor, side === 'own' ? null : BRANCH_B.id), getClock(), 'id'),
};

/** Both suites fail when a registered route has no case here. */
export function assertRouteCoverage(): void {
  const missingApi = Object.keys(API_POLICIES).filter((name) => !(name in API_ROUTES));
  const missingPages = Object.keys(PAGE_POLICIES).filter((path) => !(path in PAGE_READS));
  if (missingApi.length > 0 || missingPages.length > 0) {
    throw new Error(`src/test/routes.ts is missing ${[...missingApi, ...missingPages].join(', ')}`);
  }
}

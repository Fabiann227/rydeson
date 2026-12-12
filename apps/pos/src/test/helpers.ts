import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, getDb, getSqlite, openDatabase } from '@/db/client';
import { applyMigrations } from '@/db/migrate';
import { lastResetBoundary } from '@/domain/time';
import { DEMO_OWNER, DEMO_STAFF, type DemoAccount } from '@/features/auth/demo-accounts';
import { upsertDemoState } from '@/features/demo/boot';
import { runReset } from '@/features/demo/reset';
import { SEED_BRANCHES, seedBranchByCode } from '@/features/demo/seed/branches';
import { generateSeed } from '@/features/demo/seed/generate';
import { loadActor, type Actor } from '@/lib/actor';
import { setClockForTests, type Clock } from '@/lib/clock';
import type { RouteHandler } from '@/lib/http/api-handler';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import { POST as signInRoute } from '@/app/api/v1/auth/sign-in/route';

/** Wednesday 25 Nov 2026, 10.30 WIB. The data is seeded for the 10.00 WIB boundary. */
export const TEST_NOW = new Date('2026-11-25T03:30:00.000Z');
export const TEST_TODAY = '2026-11-25';
export const APP_ORIGIN = 'http://pos.test';

/** The two branches most tests use: A is the staff member's own, B is "another branch". */
export const BRANCH_A = seedBranchByCode('DAG');
export const BRANCH_B = seedBranchByCode('BBT');
export const BRANCH_C = seedBranchByCode('ANT');
/** Deactivated by the seed, together with its staff account (FR-38, FR-40). */
export const BRANCH_INACTIVE = seedBranchByCode('CHP');

function staffAt(branchCode: string): DemoAccount {
  const account = DEMO_STAFF.find((candidate) => candidate.branchCode === branchCode);
  if (!account) {
    throw new Error(`No seeded staff account at branch ${branchCode}`);
  }
  return account;
}

export const STAFF_A = staffAt('DAG');
export const STAFF_B = staffAt('BBT');
export const STAFF_C = staffAt('ANT');
export const STAFF_INACTIVE = staffAt('CHP');

export const OWNER_SIGN_IN_NAME = DEMO_OWNER.signInName;
export const STAFF_A_SIGN_IN_NAME = STAFF_A.signInName;
export const STAFF_B_SIGN_IN_NAME = STAFF_B.signInName;

export type TestClock = Clock & { set(now: Date): void; advance(milliseconds: number): void };

export function createTestClock(start: Date = TEST_NOW): TestClock {
  let current = start;
  return {
    now: () => current,
    set: (now) => {
      current = now;
    },
    advance: (milliseconds) => {
      current = new Date(current.getTime() + milliseconds);
    },
  };
}

export type TestDatabase = {
  path: string;
  clock: TestClock;
  /** Re-seeds, as the hourly reset would. */
  reset(): Promise<void>;
  cleanup(): void;
};

/**
 * A disposable real SQLite file, migrated from the real migrations, with the seeded branches,
 * accounts, catalogue and history. `historyDays` is short by default to keep tests fast.
 */
export async function setupTestDatabase(
  options: { historyDays?: number; now?: Date } = {},
): Promise<TestDatabase> {
  const directory = mkdtempSync(path.join(tmpdir(), 'takar-pos-test-'));
  const databasePath = path.join(directory, 'pos.db');
  const clock = createTestClock(options.now ?? TEST_NOW);
  setClockForTests(clock);
  resetRateLimitsForTests();

  const { orm } = openDatabase(databasePath, { deleteExisting: true });
  applyMigrations(orm);
  upsertDemoState(lastResetBoundary(clock.now()));

  const historyDays = options.historyDays ?? 2;
  const reset = async () => {
    const result = await runReset(lastResetBoundary(clock.now()), 'boot', (boundary) =>
      generateSeed(boundary, { historyDays }),
    );
    if (result.outcome !== 'succeeded') {
      throw new Error('Test seed failed');
    }
  };
  await reset();

  return {
    path: databasePath,
    clock,
    reset,
    cleanup: () => {
      closeDatabase();
      setClockForTests(undefined);
      rmSync(directory, { recursive: true, force: true });
    },
  };
}

/** The full actor a service takes, loaded from the database as a request would (ADR 0010). */
export function actorOf(userId: string): Actor {
  return loadActor(getDb(), {
    userId,
    role: userId === DEMO_OWNER.id ? 'owner' : 'staff',
    issuedAt: TEST_NOW.getTime(),
    refreshedAt: TEST_NOW.getTime(),
  });
}

export const ownerActor = () => actorOf(DEMO_OWNER.id);
export const staffActorA = () => actorOf(STAFF_A.id);
export const staffActorB = () => actorOf(STAFF_B.id);

export type CallOptions = {
  body?: unknown;
  /** A `name=value` cookie string, as returned by `signInAs`. */
  cookie?: string;
  headers?: Record<string, string>;
  /** Path parameters, as Next.js would pass them. */
  params?: Record<string, string>;
  /** Query string without the leading `?`. */
  query?: string;
  /** Simulates a distinct client for rate limiting. */
  clientAddress?: string;
};

export type CallResult<T = unknown> = {
  status: number;
  /** The parsed JSON body, or `undefined` when the answer was not JSON. */
  body: T;
  /**
   * The response text, whatever the content type, decoded with `ignoreBOM`. The CSV export
   * (FR-60) is read here, and the byte-order mark has to survive: `Response.text()` and a
   * default `TextDecoder` both strip a leading U+FEFF, so reading the file either of those
   * ways would hide the one thing FR-60 asks for.
   */
  text: string;
  /** The response body as bytes, for an assertion that has to be about bytes. */
  bytes: Buffer;
  headers: Headers;
};

/** Calls a route handler with a real `Request`, as a same-origin browser would. */
export async function call<T = unknown>(
  handler: RouteHandler,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  options: CallOptions = {},
): Promise<CallResult<T>> {
  const headers = new Headers(options.headers);
  if (method !== 'GET') {
    if (!headers.has('origin')) {
      headers.set('origin', APP_ORIGIN);
    }
    if (!headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }
  }
  // A caller that supplies its own `cookie` header wins: `cost-tokens.test.ts` sends the
  // session **and** `pos_locale`, and clobbering it here is what quietly made the English
  // half of that suite's "every route in both languages" sweep read Indonesian.
  if (options.cookie && !headers.has('cookie')) {
    headers.set('cookie', options.cookie);
  }
  headers.set('x-forwarded-for', options.clientAddress ?? '203.0.113.10');
  const url = `${APP_ORIGIN}/api/v1/test${options.query ? `?${options.query}` : ''}`;
  const request = new Request(url, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const response = await handler(request, { params: Promise.resolve(options.params ?? {}) });
  const bytes = Buffer.from(await response.arrayBuffer());
  const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
  // One endpoint answers `text/csv` (FR-60), and every error answers JSON whatever the route
  // would have returned, so the content type decides rather than the route.
  const isJson = (response.headers.get('content-type') ?? '').includes('application/json');
  return {
    status: response.status,
    body: (isJson && text !== '' ? JSON.parse(text) : undefined) as T,
    text,
    bytes,
    headers: response.headers,
  };
}

const PASSWORDS = new Map(
  [DEMO_OWNER, ...DEMO_STAFF].map((account) => [account.signInName, account.password]),
);

/**
 * Signs in through the real endpoint and returns the session cookie to send back. A password
 * is only needed for an account a test created; seeded ones are looked up.
 */
export async function signInAs(signInName: string, chosenPassword?: string): Promise<string> {
  const password = chosenPassword ?? PASSWORDS.get(signInName);
  if (!password) {
    throw new Error(`No seeded password for ${signInName}`);
  }
  const response = await call(signInRoute, 'POST', {
    body: { signInName, password },
    clientAddress: '198.51.100.250',
  });
  const cookie = response.headers.getSetCookie()[0];
  if (response.status !== 200 || !cookie) {
    throw new Error(`Sign-in as ${signInName} failed with status ${response.status}`);
  }
  return cookie.split(';')[0];
}

export const signInAsOwner = () => signInAs(OWNER_SIGN_IN_NAME);
export const signInAsStaffA = () => signInAs(STAFF_A_SIGN_IN_NAME);
export const signInAsStaffB = () => signInAs(STAFF_B_SIGN_IN_NAME);

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  price_amount: number;
  hpp_amount: number;
  track_stock: number;
};

export function productBySku(sku: string): ProductRow {
  const row = getSqlite()
    .prepare(
      'SELECT id, sku, name, price_amount, hpp_amount, track_stock FROM products WHERE sku = ?',
    )
    .get(sku) as ProductRow | undefined;
  if (!row) {
    throw new Error(`Seed product ${sku} not found`);
  }
  return row;
}

export function stockOf(branchId: string, productId: string): number {
  const row = getSqlite()
    .prepare('SELECT quantity_on_hand FROM product_stock WHERE branch_id = ? AND product_id = ?')
    .get(branchId, productId) as { quantity_on_hand: number } | undefined;
  if (!row) {
    throw new Error(`No product_stock row for branch ${branchId} and product ${productId}`);
  }
  return row.quantity_on_hand;
}

export function ledgerBalanceOf(branchId: string, productId: string): number {
  const row = getSqlite()
    .prepare(
      `SELECT COALESCE(SUM(quantity_delta), 0) AS balance FROM product_stock_movements
        WHERE branch_id = ? AND product_id = ?`,
    )
    .get(branchId, productId) as { balance: number };
  return row.balance;
}

export function countRows(table: string, where = '1 = 1', ...parameters: unknown[]): number {
  const row = getSqlite()
    .prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE ${where}`)
    .get(...parameters) as { total: number };
  return row.total;
}

/** Sets a (branch, product) balance directly, for a test that needs an exact starting point. */
export function setStock(branchId: string, productId: string, quantity: number): void {
  const current = stockOf(branchId, productId);
  const delta = quantity - current;
  if (delta === 0) {
    return;
  }
  // One movement carries at most 9.999, so a large change is written as several, which keeps
  // invariant P true for every test that checks it afterwards.
  const insert = getSqlite().prepare(
    `INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, reason,
         sale_id, stock_count_id, user_id, idempotency_key, created_at)
       VALUES (?, ?, 'adjustment', ?, 'other', NULL, NULL, ?, NULL, ?)`,
  );
  const step = delta > 0 ? 9_999 : -9_999;
  for (let written = 0; written !== delta;) {
    const remaining = delta - written;
    const chunk = Math.abs(remaining) > 9_999 ? step : remaining;
    insert.run(branchId, productId, chunk, DEMO_OWNER.id, TEST_NOW.getTime());
    written += chunk;
  }
  getSqlite()
    .prepare(
      'UPDATE product_stock SET quantity_on_hand = ?, updated_at = ? WHERE branch_id = ? AND product_id = ?',
    )
    .run(quantity, TEST_NOW.getTime(), branchId, productId);
}

/** A valid sale request for seeded products at one branch, paid in exact cash. */
export function saleRequest(
  branchId: string,
  lines: { sku: string; quantity: number }[],
  overrides: Record<string, unknown> = {},
) {
  const items = lines.map((line) => {
    const product = productBySku(line.sku);
    return {
      productId: product.id,
      quantity: line.quantity,
      unitPriceAmount: product.price_amount,
    };
  });
  const branch = SEED_BRANCHES.find((candidate) => candidate.id === branchId);
  const subtotal = items.reduce((sum, item) => sum + item.unitPriceAmount * item.quantity, 0);
  const taxRatePercent = branch?.taxEnabled ? branch.taxRatePercent : null;
  const taxAmount = taxRatePercent === null ? 0 : Math.round((subtotal * taxRatePercent) / 100);
  const totalAmount = subtotal + taxAmount;
  return {
    id: crypto.randomUUID(),
    branchId,
    items,
    discount: null,
    // FR-7: the reduction slot, empty. A test that wants a promo overrides it.
    promo: null,
    payment: { method: 'cash' as const, amountReceived: totalAmount },
    expected: { taxRatePercent, totalAmount },
    ...overrides,
  };
}

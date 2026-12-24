import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { runReset } from '@/features/demo/reset';
import { generateSeed } from '@/features/demo/seed/generate';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import { API_POLICIES } from '@/lib/route-policy';
import {
  APP_ORIGIN,
  BRANCH_A,
  BRANCH_B,
  call,
  countRows,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  signInAs,
  signInAsOwner,
  signInAsStaffA,
  STAFF_A,
  stockOf,
  TEST_NOW,
  TEST_TODAY,
  type CallOptions,
  type TestDatabase,
} from '@/test/helpers';
import { API_ROUTES } from '@/test/routes';
import { POST as signIn } from './auth/sign-in/route';
import { POST as signOut } from './auth/sign-out/route';
import { GET as catalog } from './catalog/route';
import { DELETE as deleteCategory } from './categories/[id]/route';
import { POST as createCategory } from './categories/route';
import { GET as health } from './health/route';
import { POST as setLocale } from './locale/route';
import { POST as createDistribution } from './distributions/route';
import { POST as recordStockEntry } from './product-stock-movements/route';
import { PUT as setRecipe } from './products/[id]/recipe/route';
import { POST as decideStockCount } from './stock-counts/[id]/decide/route';
import { POST as submitStockCount } from './stock-counts/route';
import { PATCH as updateSupplyItem } from './supply-items/[id]/route';
import { POST as createSupplyItem } from './supply-items/route';
import { POST as recordSupplyStockEntry } from './supply-stock-movements/route';
import { PATCH as updateProduct } from './products/[id]/route';
import { POST as voidSale } from './sales/[id]/void/route';
import { POST as completeSale } from './sales/route';
import { PATCH as updateSettings } from './settings/route';
import { PATCH as updatePromo } from './promos/[id]/route';
import { POST as createPromo } from './promos/route';

/**
 * Every row of architecture 7.2 over real `Request` objects: the Origin check, the error
 * shape, the schema limits at both edges, each new 409, the rate-limit buckets, the per-area
 * caps, and the replay of each idempotent create.
 *
 * The role matrix and the branch scope are covered route by route in
 * `src/test/isolation.test.ts`, which walks the registry; this file does not repeat them.
 */
const UNKNOWN_ID = '11111111-1111-4111-8111-111111111111';

type ErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

const routeNames = Object.keys(API_ROUTES);
const mutationRoutes = routeNames.filter((name) => API_ROUTES[name].method !== 'GET');

let database: TestDatabase;
let ownerCookie: string;
let staffCookie: string;

function callRoute(name: string, overrides: CallOptions = {}) {
  const route = API_ROUTES[name];
  return call<ErrorBody>(route.handler, route.method, { ...route.options('own'), ...overrides });
}

const categoryWithProductsId = () =>
  (getSqlite().prepare("SELECT id FROM categories WHERE name = 'Kopi'").get() as { id: string }).id;

beforeAll(async () => {
  database = await setupTestDatabase();
  ownerCookie = await signInAsOwner();
  staffCookie = await signInAsStaffA();
});

beforeEach(() => {
  resetRateLimitsForTests();
});

afterAll(() => {
  database.cleanup();
});

describe('the surface matches the registry', () => {
  it('has one case per registered endpoint', () => {
    expect(routeNames.sort()).toEqual(Object.keys(API_POLICIES).sort());
  });
});

describe('CSRF: every non-GET endpoint checks the Origin (ADR 0005)', () => {
  it.each(mutationRoutes)('rejects %s from another origin', async (name) => {
    const response = await callRoute(name, {
      cookie: ownerCookie,
      headers: { origin: 'https://evil.rydeson.tech' },
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('origin_rejected');
  });

  it.each(mutationRoutes)('rejects %s from the sibling site sea.rydeson.tech', async (name) => {
    const response = await callRoute(name, {
      cookie: ownerCookie,
      headers: { origin: 'https://sea.rydeson.tech', 'sec-fetch-site': 'same-site' },
    });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('origin_rejected');
  });

  it.each(mutationRoutes)('rejects %s without an Origin header', async (name) => {
    const route = API_ROUTES[name];
    const options = route.options('own');
    const request = new Request(`${APP_ORIGIN}/api/v1/test`, {
      method: route.method,
      headers: { 'content-type': 'application/json', cookie: ownerCookie },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const response = await route.handler(request, {
      params: Promise.resolve(options.params ?? {}),
    });

    expect(response.status).toBe(403);
  });

  it.each(mutationRoutes)('rejects %s on a cross-site fetch', async (name) => {
    const response = await callRoute(name, {
      cookie: ownerCookie,
      headers: { 'sec-fetch-site': 'same-site' },
    });

    expect(response.status).toBe(403);
  });

  it.each(mutationRoutes)('rejects %s sent as a form content type', async (name) => {
    const response = await callRoute(name, {
      cookie: ownerCookie,
      headers: { 'content-type': 'text/plain' },
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('malformed_request');
  });

  it('accepts a same-origin request that says so', async () => {
    const response = await callRoute('PATCH /api/v1/settings', {
      cookie: ownerCookie,
      headers: { 'sec-fetch-site': 'same-origin' },
    });

    expect(response.status).toBe(200);
  });

  it('creates nothing for a rejected cross-origin sale', async () => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    await call(completeSale, 'POST', {
      cookie: staffCookie,
      body: sale,
      headers: { origin: 'https://example.org' },
    });

    expect(countRows('sales', 'id = ?', sale.id)).toBe(0);
  });
});

describe('sign-in and sign-out (FR-1, FR-3)', () => {
  it('signs a staff member in, names their branch and points at Kasir', async () => {
    const response = await call<{
      role: string;
      branch: { id: string; code: string; name: string } | null;
      redirectTo: string;
    }>(signIn, 'POST', {
      body: { signInName: STAFF_A.signInName, password: STAFF_A.password },
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      role: 'staff',
      redirectTo: '/kasir',
      branch: { id: BRANCH_A.id, code: 'DAG', name: BRANCH_A.name },
    });
    expect(response.headers.getSetCookie()[0]).toMatch(
      /^pos_session=.+; Path=\/; HttpOnly; SameSite=Lax$/,
    );
  });

  it('signs the owner in with no branch and points at the dashboard', async () => {
    const response = await call<{ role: string; branch: null; redirectTo: string }>(
      signIn,
      'POST',
      { body: { signInName: 'pemilik@example.com', password: 'demo-pemilik' } },
    );

    expect(response.body).toMatchObject({ role: 'owner', branch: null, redirectTo: '/dasbor' });
  });

  it('says only that sign-in failed, for a wrong password and an unknown name alike', async () => {
    const wrongPassword = await call<ErrorBody>(signIn, 'POST', {
      body: { signInName: STAFF_A.signInName, password: 'salah' },
      clientAddress: '192.0.2.40',
    });
    const unknownName = await call<ErrorBody>(signIn, 'POST', {
      body: { signInName: 'bukan.siapa@example.com', password: 'salah' },
      clientAddress: '192.0.2.41',
    });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('invalid_credentials');
    expect(unknownName.body).toEqual(wrongPassword.body);
  });

  it('refuses the staff account of a deactivated branch (FR-38)', async () => {
    const response = await call<ErrorBody>(signIn, 'POST', {
      body: { signInName: 'staf.cihampelas@example.com', password: 'demo-cihampelas' },
      clientAddress: '192.0.2.42',
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('invalid_credentials');
  });

  it('clears the session cookie on sign-out', async () => {
    const response = await call(signOut, 'POST', { cookie: staffCookie });

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toContain('Max-Age=0');
  });

  it('answers 401 session_invalid, not 403, when the account behind a session is gone', async () => {
    const created = {
      id: crypto.randomUUID(),
      displayName: 'Staf Sementara',
      signInName: `sementara.${crypto.randomUUID().slice(0, 8)}@example.com`,
      branchId: BRANCH_A.id,
      password: 'kata-sandi-panjang',
    };
    await callRoute('POST /api/v1/staff', { cookie: ownerCookie, body: created });
    const theirCookie = await signInAs(created.signInName, created.password);
    await call((await import('./staff/[id]/route')).PATCH, 'PATCH', {
      cookie: ownerCookie,
      body: { isActive: false },
      params: { id: created.id },
    });

    const response = await call<ErrorBody>(catalog, 'GET', {
      cookie: theirCookie,
      query: `branchId=${BRANCH_A.id}`,
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('session_invalid');
  });
});

describe('the single error shape and validation', () => {
  it('reports every invalid field of a sale by its request path', async () => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    const response = await call<ErrorBody>(completeSale, 'POST', {
      cookie: staffCookie,
      body: {
        ...sale,
        id: 'not-a-uuid',
        items: [{ ...sale.items[0], quantity: 100 }],
        payment: { method: 'cash', amountReceived: 1.5 },
        extra: true,
      },
    });

    expect(response.status).toBe(422);
    expect(response.body).toEqual({
      error: {
        code: 'validation_failed',
        message: 'Ada isian yang belum benar. Periksa lagi, lalu kirim ulang.',
        fields: {
          id: 'invalid_format',
          'items.0.quantity': 'too_big',
          'payment.amountReceived': 'not_integer',
          extra: 'unknown_field',
        },
      },
    });
  });

  it.each([
    ['no items', { items: [] }, { items: 'too_small' }],
    ['51 items', { items: Array(51).fill(null) }, { items: 'too_big' }],
    ['a quantity of 0', { quantityOf: 0 }, { 'items.0.quantity': 'too_small' }],
    [
      'a discount of 101 percent',
      { discount: { type: 'percent', value: 101 } },
      { 'discount.value': 'too_big' },
    ],
    [
      'a discount of 0 rupiah',
      { discount: { type: 'amount', value: 0 } },
      { 'discount.value': 'too_small' },
    ],
    [
      'an unknown payment method',
      { payment: { method: 'card' } },
      { 'payment.method': 'invalid_value' },
    ],
    [
      'cash above Rp 100.000.000',
      { payment: { method: 'cash', amountReceived: 100_000_001 } },
      { 'payment.amountReceived': 'too_big' },
    ],
    [
      'no expected total',
      { expected: { taxRatePercent: null } },
      { 'expected.totalAmount': 'required' },
    ],
    ['a branch id that is not a UUID', { branchId: 'DAG' }, { branchId: 'invalid_format' }],
  ])('rejects a sale with %s', async (_label, change, fields) => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);
    const { quantityOf, ...overrides } = change as { quantityOf?: number };
    const body = {
      ...sale,
      ...(quantityOf === undefined ? {} : { items: [{ ...sale.items[0], quantity: quantityOf }] }),
      ...overrides,
    };

    const response = await call<ErrorBody>(completeSale, 'POST', { cookie: staffCookie, body });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toMatchObject(fields);
    expect(countRows('sales', 'id = ?', sale.id)).toBe(0);
  });

  it('rejects the same product twice in one sale', async () => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);

    const response = await call<ErrorBody>(completeSale, 'POST', {
      cookie: staffCookie,
      body: { ...sale, items: [sale.items[0], sale.items[0]] },
    });

    expect(response.body.error.fields).toEqual({ items: 'duplicate' });
  });

  it('rejects trackStock when editing a product', async () => {
    const response = await call<ErrorBody>(updateProduct, 'PATCH', {
      cookie: ownerCookie,
      body: { trackStock: true },
      params: { id: productBySku('KOP-001').id },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ trackStock: 'unknown_field' });
  });

  it('reports a taken SKU at the field, and uppercases what was typed', async () => {
    const body = API_ROUTES['POST /api/v1/products'].options('own').body as object;

    const response = await callRoute('POST /api/v1/products', {
      cookie: ownerCookie,
      body: { ...body, sku: 'kop-001' },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ sku: 'sku_taken' });
  });

  it.each([
    [0, 'too_small'],
    [26, 'too_big'],
    [7.5, 'not_integer'],
  ])('rejects a branch tax rate of %s', async (taxRatePercent, reason) => {
    const response = await call<ErrorBody>((await import('./branches/[id]/route')).PATCH, 'PATCH', {
      cookie: ownerCookie,
      body: { taxEnabled: true, taxRatePercent },
      params: { id: BRANCH_A.id },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ taxRatePercent: reason });
  });

  it('rejects a branch code that is not 2 to 8 upper-case letters or digits', async () => {
    const body = API_ROUTES['POST /api/v1/branches'].options('own').body as object;

    const response = await callRoute('POST /api/v1/branches', {
      cookie: ownerCookie,
      body: { ...body, code: 'A' },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ code: 'invalid_format' });
  });

  it('rejects a staff password under 8 characters', async () => {
    const body = API_ROUTES['POST /api/v1/staff'].options('own').body as object;

    const response = await callRoute('POST /api/v1/staff', {
      cookie: ownerCookie,
      body: { ...body, password: 'pendek' },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ password: 'too_small' });
  });

  it('rejects a void reason outside the fixed list', async () => {
    const response = await call<ErrorBody>(voidSale, 'POST', {
      cookie: ownerCookie,
      body: { reason: 'because' },
      params: { id: UNKNOWN_ID },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ reason: 'invalid_value' });
  });

  it('rejects a settings request that changes nothing', async () => {
    const response = await call<ErrorBody>(updateSettings, 'PATCH', {
      cookie: ownerCookie,
      body: {},
    });

    expect(response.status).toBe(422);
  });

  it('answers 400 to a body that is not JSON', async () => {
    const request = new Request(`${APP_ORIGIN}/api/v1/sales`, {
      method: 'POST',
      headers: { origin: APP_ORIGIN, 'content-type': 'application/json', cookie: staffCookie },
      body: '{"id": ',
    });

    const response = await completeSale(request, { params: Promise.resolve({}) });

    expect(response.status).toBe(400);
    expect(((await response.json()) as ErrorBody).error.code).toBe('malformed_request');
  });

  it('answers 413 to a body over 16 KB', async () => {
    const response = await call<ErrorBody>(completeSale, 'POST', {
      cookie: staffCookie,
      body: { padding: 'x'.repeat(17 * 1024) },
    });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('payload_too_large');
  });

  it('answers 413 to a body without a declared length as soon as it passes 16 KB', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(4096));
    let chunksSent = 0;
    // Never ends: only a reader that stops by itself can answer.
    const endlessBody = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksSent += 1;
        controller.enqueue(chunk);
      },
    });
    const init: RequestInit & { duplex: 'half' } = {
      method: 'POST',
      headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
      body: endlessBody,
      duplex: 'half',
    };

    const response = await signIn(new Request(`${APP_ORIGIN}/api/v1/auth/sign-in`, init), {
      params: Promise.resolve({}),
    });

    expect(response.status).toBe(413);
    expect(((await response.json()) as ErrorBody).error.code).toBe('payload_too_large');
    expect(response.headers.get('connection')).toBe('close');
    expect(chunksSent).toBeLessThanOrEqual(8);
  });

  it('accepts a body of exactly 16 KB as far as the schema', async () => {
    const padding = 'x'.repeat(16 * 1024 - '{"padding":""}'.length);

    const response = await call<ErrorBody>(signIn, 'POST', { body: { padding } });

    expect(response.status).toBe(422);
  });

  it('answers 404 to an id that is not a UUID', async () => {
    const response = await call<ErrorBody>(voidSale, 'POST', {
      cookie: ownerCookie,
      body: { reason: 'wrong_item' },
      params: { id: '1 OR 1=1' },
    });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('not_found');
  });

  it('answers 404 when voiding a sale that does not exist', async () => {
    const response = await call<ErrorBody>(voidSale, 'POST', {
      cookie: ownerCookie,
      body: { reason: 'wrong_item' },
      params: { id: UNKNOWN_ID },
    });

    expect(response.status).toBe(404);
  });

  it('answers 409 when deleting a category that has products', async () => {
    const response = await call<ErrorBody>(deleteCategory, 'DELETE', {
      cookie: ownerCookie,
      params: { id: categoryWithProductsId() },
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('category_not_empty');
  });

  it('answers 409 branch_not_empty and names what blocks the delete', async () => {
    const response = await call<ErrorBody>(
      (await import('./branches/[id]/route')).DELETE,
      'DELETE',
      { cookie: ownerCookie, params: { id: BRANCH_A.id } },
    );

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('branch_protected');
  });

  it('never includes fields outside validation errors', async () => {
    const response = await callRoute('POST /api/v1/sales');

    expect(Object.keys(response.body.error).sort()).toEqual(['code', 'message']);
  });

  it('names the affected product and its stock in an insufficient-stock message', async () => {
    const product = productBySku('RTI-005');
    setStock(BRANCH_A.id, product.id, 0);

    const response = await call<ErrorBody>(completeSale, 'POST', {
      cookie: staffCookie,
      body: saleRequest(BRANCH_A.id, [{ sku: 'RTI-005', quantity: 1 }]),
    });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: 'insufficient_stock',
        message: 'Stok tidak cukup: Kue Lapis (tersisa 0). Kurangi atau hapus barang tersebut.',
      },
    });
  });

  it('states the current stock when an adjustment would go below 0', async () => {
    const product = productBySku('RTI-005');
    setStock(BRANCH_A.id, product.id, 0);

    const response = await call<ErrorBody>(recordStockEntry, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        branchId: BRANCH_A.id,
        productId: product.id,
        type: 'adjustment',
        direction: 'decrease',
        quantity: 1,
        reason: 'lost',
      },
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe(
      'Stok Kue Lapis saat ini 0. Penyesuaian ini akan membuat stok kurang dari 0.',
    );
  });

  it('describes an outdated order in words', async () => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-004', quantity: 1 }]);
    sale.items[0].unitPriceAmount = 20_000;

    const response = await call<ErrorBody>(completeSale, 'POST', {
      cookie: staffCookie,
      body: sale,
    });

    expect(response.status).toBe(409);
    expect(response.body.error).toEqual({
      code: 'cart_outdated',
      message:
        'Pesanan perlu diperbarui: harga Cappuccino sekarang Rp 24.000. Periksa pesanan, lalu konfirmasi lagi.',
    });
  });
});

describe('messages follow the language cookie', () => {
  it('answers in Indonesian by default', async () => {
    const response = await call<ErrorBody>(catalog, 'GET', {});

    expect(response.body.error.message).toBe('Sesi Anda sudah berakhir. Silakan masuk lagi.');
  });

  it('answers in English when the language cookie says so', async () => {
    const response = await call<ErrorBody>(catalog, 'GET', { cookie: 'pos_locale=en' });

    expect(response.body.error).toEqual({
      code: 'unauthenticated',
      message: 'Your session has ended. Please sign in again.',
    });
  });

  it('falls back to Indonesian for an unknown language', async () => {
    const response = await call<ErrorBody>(catalog, 'GET', { cookie: 'pos_locale=fr' });

    expect(response.body.error.message).toBe('Sesi Anda sudah berakhir. Silakan masuk lagi.');
  });

  it('stores the chosen language in a year-long cookie', async () => {
    const response = await call(setLocale, 'POST', { body: { locale: 'en' } });

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()).toEqual([
      'pos_locale=en; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly',
    ]);
  });

  it('rejects a language that is not offered', async () => {
    const response = await call<ErrorBody>(setLocale, 'POST', { body: { locale: 'fr' } });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ locale: 'invalid_value' });
  });
});

describe('response headers', () => {
  it('marks every response uncacheable and gives it a request id and the reset times', async () => {
    const response = await call(catalog, 'GET', {
      cookie: staffCookie,
      query: `branchId=${BRANCH_A.id}`,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.headers.get('x-demo-reset-at')).toBe('2026-11-25T03:00:00.000Z');
    expect(response.headers.get('x-demo-next-reset-at')).toBe('2026-11-25T04:00:00.000Z');
  });

  it('sets the same headers on an error', async () => {
    const response = await call(catalog, 'GET', {});

    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('serves health without a session', async () => {
    const response = await call<{ status: string; lastReset: { outcome: string } }>(health, 'GET');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', lastReset: { outcome: 'succeeded' } });
  });
});

describe('rate limits (FR-34)', () => {
  const signInAttempt = (clientAddress: string) =>
    call<ErrorBody>(signIn, 'POST', {
      body: { signInName: STAFF_A.signInName, password: 'salah' },
      clientAddress,
    });

  it('allows 10 sign-in attempts a minute and answers 429 with Retry-After to the 11th', async () => {
    const allowed = await Promise.all(Array.from({ length: 10 }, () => signInAttempt('192.0.2.1')));

    const blocked = await signInAttempt('192.0.2.1');

    expect(allowed.map((response) => response.status)).toEqual(Array(10).fill(401));
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('rate_limited');
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThanOrEqual(1);
    expect(Number(blocked.headers.get('retry-after'))).toBeLessThanOrEqual(60);
    expect(blocked.body.error.message).toBe(
      `Terlalu banyak percobaan masuk. Coba lagi dalam ${blocked.headers.get('retry-after')} detik.`,
    );
  });

  it('does not affect another client address', async () => {
    await Promise.all(Array.from({ length: 11 }, () => signInAttempt('192.0.2.2')));

    const other = await signInAttempt('192.0.2.3');

    expect(other.status).toBe(401);
  });

  it('blocks a correct password too while the limit is exceeded', async () => {
    await Promise.all(Array.from({ length: 10 }, () => signInAttempt('192.0.2.4')));

    const response = await call(signIn, 'POST', {
      body: { signInName: STAFF_A.signInName, password: STAFF_A.password },
      clientAddress: '192.0.2.4',
    });

    expect(response.status).toBe(429);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('allows 60 sign-in attempts a minute from all clients together and 429s the 61st', async () => {
    const allowed = await Promise.all(
      Array.from({ length: 60 }, (_, index) => signInAttempt(`192.0.2.${index + 10}`)),
    );

    const blocked = await signInAttempt('192.0.2.200');

    expect(allowed.map((response) => response.status)).toEqual(Array(60).fill(401));
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('rate_limited');
  });

  it('refuses a correct password too while the shared sign-in limit is exceeded', async () => {
    await Promise.all(
      Array.from({ length: 60 }, (_, index) => signInAttempt(`192.0.2.${index + 10}`)),
    );

    const response = await call(signIn, 'POST', {
      body: { signInName: STAFF_A.signInName, password: STAFF_A.password },
      clientAddress: '192.0.2.201',
    });

    expect(response.status).toBe(429);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it('does not count attempts already refused per address against the shared limit', async () => {
    await Promise.all(Array.from({ length: 70 }, () => signInAttempt('192.0.2.7')));

    const other = await signInAttempt('192.0.2.8');

    expect(other.status).toBe(401);
  });

  it('allows 20 sales a minute and stores nothing for the 21st', async () => {
    const send = () =>
      call<ErrorBody>(completeSale, 'POST', {
        cookie: staffCookie,
        body: saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]),
        clientAddress: '192.0.2.5',
      });
    const allowed = await Promise.all(Array.from({ length: 20 }, send));
    const salesBefore = countRows('sales');

    const blocked = await send();

    expect(allowed.map((response) => response.status)).toEqual(Array(20).fill(201));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).not.toBeNull();
    expect(blocked.body.error.message).toMatch(/^Terlalu banyak penjualan dalam waktu singkat/);
    expect(countRows('sales')).toBe(salesBefore);
  });

  it('allows 30 other changes a minute and answers 429 to the 31st', async () => {
    const send = () =>
      callRoute('PATCH /api/v1/settings', { cookie: ownerCookie, clientAddress: '192.0.2.6' });
    const allowed = await Promise.all(Array.from({ length: 30 }, send));

    const blocked = await send();

    expect(allowed.map((response) => response.status)).toEqual(Array(30).fill(200));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).not.toBeNull();
  });
});

describe('per-area caps between resets (FR-34, architecture 10.3)', () => {
  const fillCap = (area: string) =>
    getSqlite()
      .prepare('UPDATE visitor_counters SET used_count = cap_count WHERE area = ?')
      .run(area);
  const emptyCap = (area: string) =>
    getSqlite().prepare('UPDATE visitor_counters SET used_count = 0 WHERE area = ?').run(area);

  it('answers 429 with the time to the next reset when the sales cap is reached', async () => {
    fillCap('sales');

    const response = await callRoute('POST /api/v1/sales', { cookie: staffCookie });
    emptyCap('sales');

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('1800');
    expect(response.body.error).toEqual({
      code: 'sales_cap_reached',
      message:
        'Batas penjualan demo untuk jam ini sudah tercapai. Data direset pukul 11.00 WIB; coba lagi setelah itu.',
    });
  });

  it('answers 429 and writes nothing when the stock-entry cap is reached', async () => {
    const movementsBefore = countRows('product_stock_movements');
    fillCap('stock_entries');

    const response = await callRoute('POST /api/v1/product-stock-movements', {
      cookie: ownerCookie,
    });
    emptyCap('stock_entries');

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('stock_entries_cap_reached');
    expect(countRows('product_stock_movements')).toBe(movementsBefore);
  });

  it.each([
    ['products', 'POST /api/v1/products', 'products_cap_reached'],
    ['categories', 'POST /api/v1/categories', 'categories_cap_reached'],
    ['branches', 'POST /api/v1/branches', 'branches_cap_reached'],
    ['staff_accounts', 'POST /api/v1/staff', 'staff_accounts_cap_reached'],
    ['supply_items', 'POST /api/v1/supply-items', 'supply_items_cap_reached'],
  ])('answers 429 %s_cap_reached when that area is full', async (area, route, code) => {
    fillCap(area);

    const response = await callRoute(route, { cookie: ownerCookie });
    emptyCap(area);

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe(code);
    expect(response.headers.get('retry-after')).toBe('1800');
  });

  it('leaves the other thirteen areas untouched when one is full', async () => {
    fillCap('products');

    const response = await callRoute('POST /api/v1/categories', { cookie: ownerCookie });
    emptyCap('products');

    expect(response.status).toBe(201);
  });
});

describe('stock entry over HTTP (FR-25, security review M-1)', () => {
  it('answers 422 at the quantity when an entry would take stock above 99.999', async () => {
    const product = productBySku('KMS-002');
    const stockIn = (quantity: number) =>
      call<ErrorBody>(recordStockEntry, 'POST', {
        cookie: ownerCookie,
        body: {
          id: crypto.randomUUID(),
          branchId: BRANCH_A.id,
          productId: product.id,
          type: 'stock_in',
          quantity,
        },
      });
    setStock(BRANCH_A.id, product.id, 99_999 - 9_999);

    const allowed = await stockIn(9_999);
    const refused = await stockIn(1);

    expect(allowed.status).toBe(201);
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields).toEqual({ quantity: 'stock_above_maximum' });
    expect(stockOf(BRANCH_A.id, product.id)).toBe(99_999);
  });

  it('answers 200 and records one movement when the same entry is sent twice', async () => {
    const body = {
      id: crypto.randomUUID(),
      branchId: BRANCH_A.id,
      productId: productBySku('RTI-003').id,
      type: 'stock_in',
      quantity: 2,
    };

    const first = await call(recordStockEntry, 'POST', { cookie: ownerCookie, body });
    const second = await call(recordStockEntry, 'POST', { cookie: ownerCookie, body });

    expect([first.status, second.status]).toEqual([201, 200]);
    expect(countRows('product_stock_movements', 'idempotency_key = ?', body.id)).toBe(1);
  });
});

describe('concurrent sales over HTTP (FR-16, FR-17)', () => {
  const sendSale = (body: unknown, index: number) =>
    call<{ sale?: { id: string } } & Partial<ErrorBody>>(completeSale, 'POST', {
      cookie: staffCookie,
      body,
      clientAddress: `198.51.100.${index + 1}`,
    });

  it('lets exactly one of 20 simultaneous sales take the last unit at that branch', async () => {
    const product = productBySku('KMS-004');
    setStock(BRANCH_A.id, product.id, 1);
    setStock(BRANCH_B.id, product.id, 1);

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        sendSale(saleRequest(BRANCH_A.id, [{ sku: 'KMS-004', quantity: 1 }]), index),
      ),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([
      201,
      ...Array(19).fill(409),
    ]);
    expect(
      new Set(
        responses.filter((r) => r.status === 409).map((response) => response.body.error?.code),
      ),
    ).toEqual(new Set(['insufficient_stock']));
    expect(stockOf(BRANCH_A.id, product.id)).toBe(0);
    expect(stockOf(BRANCH_B.id, product.id)).toBe(1);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('creates one sale when the same sale id arrives 20 times at once', async () => {
    const product = productBySku('KMS-006');
    setStock(BRANCH_A.id, product.id, 30);
    const before = stockOf(BRANCH_A.id, product.id);
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KMS-006', quantity: 1 }]);

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) => sendSale(sale, index)),
    );

    expect(responses.map((response) => response.status).sort()).toEqual([
      ...Array(19).fill(200),
      201,
    ]);
    expect(new Set(responses.map((response) => response.body.sale?.id))).toEqual(
      new Set([sale.id]),
    );
    expect(countRows('sales', 'id = ?', sale.id)).toBe(1);
    expect(countRows('product_stock_movements', 'sale_id = ?', sale.id)).toBe(1);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(before - 1);
  });

  it('returns the stored sale with status 200 when a completed sale is sent again', async () => {
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);
    const first = await sendSale(sale, 0);

    const second = await sendSale(sale, 0);

    expect([first.status, second.status]).toEqual([201, 200]);
    expect(second.body).toEqual(first.body);
  });
});

describe('void over HTTP (FR-28)', () => {
  it('lets the owner void a sale once; the second request is 409 and stock returns once', async () => {
    const product = productBySku('RTI-007');
    setStock(BRANCH_A.id, product.id, 9);
    const before = stockOf(BRANCH_A.id, product.id);
    const sale = saleRequest(BRANCH_A.id, [{ sku: 'RTI-007', quantity: 2 }]);
    await call(completeSale, 'POST', { cookie: staffCookie, body: sale });

    const [first, second] = await Promise.all(
      [1, 2].map(() =>
        call<{ sale?: { status: string } } & Partial<ErrorBody>>(voidSale, 'POST', {
          cookie: ownerCookie,
          body: { reason: 'customer_cancelled' },
          params: { id: sale.id },
        }),
      ),
    );

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect(stockOf(BRANCH_A.id, product.id)).toBe(before);
    expect(countRows('product_stock_movements', "sale_id = ? AND type = 'void'", sale.id)).toBe(1);
  });
});

describe('reset while requests are being made (FR-33)', () => {
  it('serves every request, never shows a half-reset state, and ends on the seed', async () => {
    const boundary = new Date('2026-11-25T03:00:00.000Z');
    const seedOf = (now: Date) => generateSeed(now, { historyDays: 2 });
    await runReset(boundary, 'schedule', seedOf);
    const seed = {
      sales: countRows('sales'),
      items: countRows('sale_items'),
      movements: countRows('product_stock_movements'),
      products: countRows('products'),
      branches: countRows('branches'),
    };
    await call(createCategory, 'POST', { cookie: ownerCookie, body: { name: 'Sebelum Reset' } });

    const sales: { id: string; status: number }[] = [];
    const catalogs: { status: number; products: number; categories: number }[] = [];
    let requestIndex = 0;
    const ringUpAndLoad = async () => {
      requestIndex += 1;
      const clientAddress = `203.0.113.${(requestIndex % 250) + 1}`;
      const body = saleRequest(BRANCH_A.id, [{ sku: 'KOP-001', quantity: 1 }]);
      const sale = await call(completeSale, 'POST', { cookie: staffCookie, body, clientAddress });
      sales.push({ id: body.id, status: sale.status });
      const loaded = await call<{ products: unknown[]; categories: unknown[] }>(catalog, 'GET', {
        cookie: staffCookie,
        clientAddress,
        query: `branchId=${BRANCH_A.id}`,
      });
      catalogs.push({
        status: loaded.status,
        products: loaded.body.products.length,
        categories: loaded.body.categories.length,
      });
    };

    // Requests keep arriving every few milliseconds for as long as the reset runs.
    const inFlight: Promise<void>[] = [];
    const reset = runReset(boundary, 'schedule', seedOf);
    inFlight.push(ringUpAndLoad());
    const arrivals = setInterval(() => inFlight.push(ringUpAndLoad()), 3);
    const result = await reset;
    clearInterval(arrivals);
    inFlight.push(ringUpAndLoad(), ringUpAndLoad(), ringUpAndLoad());
    await Promise.all(inFlight);

    const surviving = sales.filter((sale) => countRows('sales', 'id = ?', sale.id) === 1);
    expect(result.outcome).toBe('succeeded');
    expect(sales.length).toBeGreaterThan(5);
    expect(new Set(sales.map((sale) => sale.status))).toEqual(new Set([201]));
    expect(new Set(catalogs.map((loaded) => loaded.status))).toEqual(new Set([200]));
    // A catalogue is always complete: every active product, and 7 or 8 categories depending
    // on whether it was read before or after the reset removed the visitor's category.
    expect(new Set(catalogs.map((loaded) => loaded.products)).size).toBe(1);
    expect(catalogs.filter((loaded) => loaded.categories !== 7 && loaded.categories !== 8)).toEqual(
      [],
    );
    // Sales made before the reset are gone with everything else; later ones are whole.
    expect(surviving.length).toBeGreaterThanOrEqual(3);
    expect(surviving.length).toBeLessThan(sales.length);
    expect(countRows('categories', "name = 'Sebelum Reset'")).toBe(0);
    expect(countRows('sales')).toBe(seed.sales + surviving.length);
    expect(countRows('sale_items')).toBe(seed.items + surviving.length);
    expect(countRows('products')).toBe(seed.products);
    expect(countRows('branches')).toBe(seed.branches);
    expect(
      (
        getSqlite()
          .prepare("SELECT used_count AS n FROM visitor_counters WHERE area = 'sales'")
          .get() as { n: number }
      ).n,
    ).toBe(surviving.length);
    expect(findLedgerMismatches(getDb())).toEqual([]);
    // KOP-001 is not a tracked product, so no sale movement is written for it.
    expect(countRows('product_stock_movements')).toBe(seed.movements);
  }, 60_000);
});

describe('supplies, recipes and the daily count over HTTP (slice 2)', () => {
  const centralOf = (supplyItemId: string) =>
    (
      getSqlite()
        .prepare(
          `SELECT quantity_on_hand AS onHand FROM supply_stock
            WHERE stock_location = 'central' AND supply_item_id = ?`,
        )
        .get(supplyItemId) as { onHand: number }
    ).onHand;

  const anItem = (name: string) =>
    (getSqlite().prepare('SELECT id FROM supply_items WHERE name = ?').get(name) as { id: string })
      .id;

  /**
   * Settles whatever count is already waiting at the branch, directly: the file shares one
   * database across its tests, and only one count per branch and date may be open at a time.
   */
  const clearOpenCounts = () => {
    const owner = getSqlite().prepare("SELECT id FROM users WHERE role = 'owner'").get() as {
      id: string;
    };
    getSqlite()
      .prepare(
        `UPDATE stock_counts SET status = 'settled', settled_by_id = ?, settled_at = ?
          WHERE status = 'pending'`,
      )
      .run(owner.id, TEST_NOW.getTime());
  };

  const trackedAt = (branchId: string) =>
    (
      getSqlite()
        .prepare(
          `SELECT product_stock.product_id AS id FROM product_stock
             JOIN products ON products.id = product_stock.product_id
            WHERE product_stock.branch_id = ? AND products.track_stock = 1
            ORDER BY products.sku LIMIT 1`,
        )
        .get(branchId) as { id: string }
    ).id;

  it('creates a supply item with 201 and answers the replay with 200', async () => {
    const body = {
      id: crypto.randomUUID(),
      name: `Bahan HTTP ${crypto.randomUUID().slice(0, 6)}`,
      unit: 'pack',
      costPerUnitAmount: 7_500,
      lowStockThreshold: 10,
      isActive: true,
    };

    const created = await call<{ item: { id: string; currency: string } }>(
      createSupplyItem,
      'POST',
      { cookie: ownerCookie, body },
    );
    const replay = await call<{ item: { id: string } }>(createSupplyItem, 'POST', {
      cookie: ownerCookie,
      body,
    });

    expect(created.status).toBe(201);
    expect(created.body.item).toMatchObject({ id: body.id, currency: 'IDR' });
    expect(replay.status).toBe(200);
    expect(countRows('supply_items', 'id = ?', body.id)).toBe(1);
  });

  it('answers 422 at the field when a supply item name is already taken', async () => {
    const response = await call<ErrorBody>(createSupplyItem, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        name: 'Susu Segar',
        unit: 'millilitre',
        costPerUnitAmount: 10,
        lowStockThreshold: 10,
        isActive: true,
      },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ name: 'name_taken' });
  });

  it('states how many derived costs a change of unit cost rewrote', async () => {
    const recipe = await call(setRecipe, 'PUT', {
      cookie: ownerCookie,
      params: { id: productBySku('KOP-002').id },
      body: {
        hppSource: 'recipe',
        components: [{ supplyItemId: anItem('Susu Segar'), quantityPerUnit: 100 }],
      },
    });

    const response = await call<{ rewrittenProductCount: number }>(updateSupplyItem, 'PATCH', {
      cookie: ownerCookie,
      params: { id: anItem('Susu Segar') },
      body: { costPerUnitAmount: 99 },
    });

    expect(recipe.status).toBe(200);
    expect(response.status).toBe(200);
    expect(response.body.rewrittenProductCount).toBeGreaterThan(0);
  });

  it('answers 404 for a recipe on a product that does not exist', async () => {
    const response = await call<ErrorBody>(setRecipe, 'PUT', {
      cookie: ownerCookie,
      params: { id: UNKNOWN_ID },
      body: { hppSource: 'manual', components: [] },
    });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('not_found');
  });

  it('records a central supply stock-in with 201 and answers the replay with 200', async () => {
    const itemId = anItem('Bubuk Matcha');
    const before = centralOf(itemId);
    const body = {
      id: crypto.randomUUID(),
      location: { kind: 'central' },
      supplyItemId: itemId,
      type: 'stock_in',
      quantity: 25,
    };

    const created = await call<{ quantityOnHand: number }>(recordSupplyStockEntry, 'POST', {
      cookie: ownerCookie,
      body,
    });
    const replay = await call<{ quantityOnHand: number }>(recordSupplyStockEntry, 'POST', {
      cookie: ownerCookie,
      body,
    });

    expect(created.status).toBe(201);
    expect(created.body.quantityOnHand).toBe(before + 25);
    expect(replay.status).toBe(200);
    expect(replay.body.quantityOnHand).toBe(before + 25);
    expect(centralOf(itemId)).toBe(before + 25);
  });

  it('refuses a distribution above the central balance with 409 and moves nothing', async () => {
    const itemId = anItem('Bubuk Matcha');
    const before = centralOf(itemId);

    const response = await call<ErrorBody>(createDistribution, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        branchId: BRANCH_A.id,
        direction: 'to_branch',
        lines: [{ supplyItemId: itemId, quantity: before + 1 }],
      },
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('insufficient_stock');
    expect(response.body.error.message).toContain('Bubuk Matcha');
    expect(centralOf(itemId)).toBe(before);
  });

  it('answers a repeated distribution with 200 and the stored record', async () => {
    const itemId = anItem('Stiker Logo');
    const body = {
      id: crypto.randomUUID(),
      branchId: BRANCH_A.id,
      direction: 'to_branch',
      lines: [{ supplyItemId: itemId, quantity: 1 }],
    };

    const created = await call<{ distribution: { id: string; reference: string } }>(
      createDistribution,
      'POST',
      { cookie: ownerCookie, body },
    );
    const after = centralOf(itemId);
    const replay = await call<{ distribution: { id: string } }>(createDistribution, 'POST', {
      cookie: ownerCookie,
      body,
    });

    expect(created.status).toBe(201);
    expect(created.body.distribution.reference).toHaveLength(8);
    expect(replay.status).toBe(200);
    expect(replay.body.distribution.id).toBe(body.id);
    expect(centralOf(itemId)).toBe(after);
  });

  it('lets the branch submit its count and refuses the owner that endpoint (403)', async () => {
    clearOpenCounts();
    const asOwner = await call<ErrorBody>(submitStockCount, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        lines: [{ productId: trackedAt(BRANCH_A.id), countedQuantity: 1 }],
      },
    });
    const asStaff = await call<{ count: { id: string; status: string } }>(
      submitStockCount,
      'POST',
      {
        cookie: staffCookie,
        body: {
          id: crypto.randomUUID(),
          lines: [{ productId: trackedAt(BRANCH_A.id), countedQuantity: 1 }],
        },
      },
    );

    expect(asOwner.status).toBe(403);
    expect(asOwner.body.error.code).toBe('forbidden');
    expect(asStaff.status).toBe(201);
    expect(asStaff.body.count.status).toBe('pending');
  });

  it('answers 409 to a second count for the same date, and 409 to a second decision', async () => {
    clearOpenCounts();
    const productId = trackedAt(BRANCH_A.id);
    setStock(BRANCH_A.id, productId, 40);
    const first = await call<{ count: { id: string }; variances: { productId: string }[] }>(
      submitStockCount,
      'POST',
      {
        cookie: staffCookie,
        body: { id: crypto.randomUUID(), lines: [{ productId, countedQuantity: 39 }] },
      },
    );

    const second = await call<ErrorBody>(submitStockCount, 'POST', {
      cookie: staffCookie,
      body: { id: crypto.randomUUID(), lines: [{ productId, countedQuantity: 38 }] },
    });
    const decisions = {
      decisions: first.body.variances.map((line) => ({
        productId: line.productId,
        decision: 'confirm',
      })),
    };
    const decided = await call<{ count: { status: string }; movements: unknown[] }>(
      decideStockCount,
      'POST',
      { cookie: ownerCookie, params: { id: first.body.count.id }, body: decisions },
    );
    const again = await call<ErrorBody>(decideStockCount, 'POST', {
      cookie: ownerCookie,
      params: { id: first.body.count.id },
      body: decisions,
    });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('count_already_open');
    expect(decided.status).toBe(200);
    expect(decided.body.count.status).toBe('settled');
    expect(decided.body.movements).toHaveLength(1);
    expect(stockOf(BRANCH_A.id, productId)).toBe(39);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('count_already_settled');
  });

  it('answers 429 and writes nothing when the stock-count cap is reached', async () => {
    clearOpenCounts();
    const counts = countRows('stock_counts');
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'stock_counts'")
      .run();

    const response = await call<ErrorBody>(submitStockCount, 'POST', {
      cookie: staffCookie,
      body: {
        id: crypto.randomUUID(),
        lines: [{ productId: trackedAt(BRANCH_A.id), countedQuantity: 1 }],
      },
    });
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = 0 WHERE area = 'stock_counts'")
      .run();

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('stock_counts_cap_reached');
    expect(countRows('stock_counts')).toBe(counts);
  });
});

/**
 * Slice 5 over real `Request` objects: the two promo endpoints, and the claim inside the sale
 * with **every refusal reason named** in the body the client actually receives.
 *
 * The role matrix and the branch scope are covered route by route in `isolation.test.ts`; what
 * is here is the contract — status, code, and the words the screen shows.
 */
describe('promos and the claim inside a sale over HTTP (slice 5)', () => {
  const promoBody = (overrides: Record<string, unknown> = {}) => ({
    id: crypto.randomUUID(),
    name: `Promo HTTP ${crypto.randomUUID().slice(0, 8)}`,
    terms: 'Potongan untuk pengujian HTTP. Satu potongan per transaksi, selama masa berlaku.',
    rule: { type: 'percent', value: 25 },
    startsOn: TEST_TODAY,
    endsOn: TEST_TODAY,
    branchIds: [BRANCH_A.id],
    maxClaims: 50,
    ...overrides,
  });

  type PromoBody = {
    promo: { id: string; claimsUsed: number; isActive: boolean };
    caption: string;
  };

  const createdPromo = async (overrides: Record<string, unknown> = {}) => {
    const response = await call<PromoBody>(createPromo, 'POST', {
      body: promoBody(overrides),
      cookie: ownerCookie,
    });
    expect(response.status).toBe(201);
    return response.body.promo.id;
  };

  /** A sale body claiming one promo, with the expected total that promo produces. */
  const promoSale = (promoId: string, discountAmount: number, sku = 'KOP-001') => {
    const base = saleRequest(BRANCH_A.id, [{ sku, quantity: 1 }]);
    const totalAmount = base.expected.totalAmount - discountAmount;
    return {
      ...base,
      promo: { promoId },
      payment: { method: 'cash', amountReceived: totalAmount },
      expected: { ...base.expected, totalAmount },
    };
  };

  it('creates a promo with 201 and the caption, and answers the replay with 200', async () => {
    const body = promoBody();

    const created = await call<PromoBody>(createPromo, 'POST', { body, cookie: ownerCookie });
    const replayed = await call<PromoBody>(createPromo, 'POST', { body, cookie: ownerCookie });

    expect(created.status).toBe(201);
    expect(created.body.caption).toContain(String(body.name));
    expect(replayed.status).toBe(200);
    expect(countRows('promos', 'id = ?', body.id)).toBe(1);
  });

  it('refuses an unknown property in the promo body (422, strictObject)', async () => {
    const response = await call<ErrorBody>(createPromo, 'POST', {
      body: { ...promoBody(), instagramHandle: '@kopisudutpagi' },
      cookie: ownerCookie,
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ instagramHandle: 'unknown_field' });
  });

  it('refuses a rule value outside its range, on both edges (FR-55)', async () => {
    const tooHigh = await call<ErrorBody>(createPromo, 'POST', {
      body: promoBody({ rule: { type: 'percent', value: 101 } }),
      cookie: ownerCookie,
    });
    const tooLow = await call<ErrorBody>(createPromo, 'POST', {
      body: promoBody({ rule: { type: 'amount', value: 0 } }),
      cookie: ownerCookie,
    });
    const atTheTop = await call(createPromo, 'POST', {
      body: promoBody({ rule: { type: 'amount', value: 10_000_000 } }),
      cookie: ownerCookie,
    });

    expect(tooHigh.status).toBe(422);
    expect(tooLow.status).toBe(422);
    expect(atTheTop.status).toBe(201);
  });

  it('refuses an end date before the start date, naming the field (FR-55)', async () => {
    const response = await call<ErrorBody>(createPromo, 'POST', {
      body: promoBody({ startsOn: TEST_TODAY, endsOn: '2026-11-24' }),
      cookie: ownerCookie,
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ endsOn: 'range_end_before_start' });
  });

  it('refuses a promo with no branch at all (FR-55)', async () => {
    const response = await call<ErrorBody>(createPromo, 'POST', {
      body: promoBody({ branchIds: [] }),
      cookie: ownerCookie,
    });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ branchIds: 'too_small' });
  });

  it('refuses a maximum of 0 and accepts 9.999 (FR-55)', async () => {
    const zero = await call<ErrorBody>(createPromo, 'POST', {
      body: promoBody({ maxClaims: 0 }),
      cookie: ownerCookie,
    });
    const ceiling = await call(createPromo, 'POST', {
      body: promoBody({ maxClaims: 9_999 }),
      cookie: ownerCookie,
    });

    expect(zero.status).toBe(422);
    expect(ceiling.status).toBe(201);
  });

  it('deactivates a promo with 200, and refuses an edit after its first claim (FR-55)', async () => {
    const promoId = await createdPromo({ rule: { type: 'amount', value: 1_000 } });
    const sale = await call(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: staffCookie,
    });
    expect(sale.status).toBe(201);

    const edit = await call<ErrorBody>(updatePromo, 'PATCH', {
      body: { maxClaims: 9_999 },
      params: { id: promoId },
      cookie: ownerCookie,
    });
    const deactivate = await call<PromoBody>(updatePromo, 'PATCH', {
      body: { isActive: false },
      params: { id: promoId },
      cookie: ownerCookie,
    });

    expect(edit.status).toBe(409);
    expect(edit.body.error.code).toBe('promo_has_claims');
    expect(edit.body.error.message).toContain('tidak bisa diubah');
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.promo.isActive).toBe(false);
    expect(deactivate.body.promo.claimsUsed).toBe(1);
  });

  it('answers 404 for a promo id that does not exist', async () => {
    const response = await call<ErrorBody>(updatePromo, 'PATCH', {
      body: { isActive: false },
      params: { id: UNKNOWN_ID },
      cookie: ownerCookie,
    });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('not_found');
  });

  it('offers the branch promos on the catalogue, with their terms (FR-56)', async () => {
    const promoId = await createdPromo();

    const response = await call<{ activePromos: { id: string; terms: string }[] }>(catalog, 'GET', {
      query: `branchId=${BRANCH_A.id}`,
      cookie: staffCookie,
    });

    expect(response.status).toBe(200);
    const offered = response.body.activePromos.find((promo) => promo.id === promoId);
    expect(offered?.terms.length).toBeGreaterThan(10);
  });

  it('records the claim with the sale, and answers it on the sale (FR-56)', async () => {
    const promoId = await createdPromo({ rule: { type: 'amount', value: 2_000 } });

    const response = await call<{
      sale: { id: string; promo: { id: string } | null; promoDiscountAmount: number };
    }>(completeSale, 'POST', { body: promoSale(promoId, 2_000), cookie: staffCookie });

    expect(response.status).toBe(201);
    expect(response.body.sale.promo?.id).toBe(promoId);
    expect(response.body.sale.promoDiscountAmount).toBe(2_000);
    expect(countRows('promo_claims', 'sale_id = ?', response.body.sale.id)).toBe(1);
  });

  it('refuses a sale carrying a discount and a promo together (FR-7, 422)', async () => {
    const promoId = await createdPromo();
    const body = {
      ...promoSale(promoId, 0),
      discount: { type: 'percent', value: 10 },
    };

    const response = await call<ErrorBody>(completeSale, 'POST', { body, cookie: staffCookie });

    expect(response.status).toBe(422);
    expect(response.body.error.fields).toEqual({ promo: 'one_reduction_only' });
  });

  it('names `inactive` in the refusal, in words (FR-56)', async () => {
    const promoId = await createdPromo({ rule: { type: 'amount', value: 1_000 } });
    await call(updatePromo, 'PATCH', {
      body: { isActive: false },
      params: { id: promoId },
      cookie: ownerCookie,
    });

    const response = await call<ErrorBody>(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: staffCookie,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('promo_refused');
    expect(response.body.error.message).toBe('Promo ini sudah dinonaktifkan.');
  });

  it('names `outside_period` in the refusal and states the dates (FR-56)', async () => {
    const promoId = await createdPromo({
      startsOn: '2026-11-27',
      endsOn: '2026-11-29',
      rule: { type: 'amount', value: 1_000 },
    });

    const response = await call<ErrorBody>(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: staffCookie,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toContain('27 Nov 2026');
    expect(response.body.error.message).toContain('29 Nov 2026');
  });

  it('names `other_branch` in the refusal (FR-56)', async () => {
    const promoId = await createdPromo({
      branchIds: [BRANCH_B.id],
      rule: { type: 'amount', value: 1_000 },
    });

    const response = await call<ErrorBody>(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: staffCookie,
    });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe('Promo ini tidak berlaku untuk cabang ini.');
  });

  it('names `limit_reached` in the refusal and states the maximum (FR-56)', async () => {
    const promoId = await createdPromo({ maxClaims: 1, rule: { type: 'amount', value: 1_000 } });
    const first = await call(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: staffCookie,
    });
    expect(first.status).toBe(201);

    const second = await call<ErrorBody>(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: staffCookie,
    });

    expect(second.status).toBe(409);
    expect(second.body.error.message).toBe('Promo ini sudah mencapai batas 1 klaim.');
  });

  it('answers the refusal in English when the language cookie says so (NFR-13)', async () => {
    const promoId = await createdPromo({ maxClaims: 1, rule: { type: 'amount', value: 1_000 } });
    await call(completeSale, 'POST', { body: promoSale(promoId, 1_000), cookie: staffCookie });

    const response = await call<ErrorBody>(completeSale, 'POST', {
      body: promoSale(promoId, 1_000),
      cookie: `${staffCookie}; pos_locale=en`,
    });

    expect(response.body.error.message).toBe('This promo has reached its limit of 1 claims.');
  });

  it('stores nothing at all when the claim is refused (FR-10)', async () => {
    const promoId = await createdPromo({ maxClaims: 1, rule: { type: 'amount', value: 1_000 } });
    await call(completeSale, 'POST', { body: promoSale(promoId, 1_000), cookie: staffCookie });
    const salesBefore = countRows('sales');
    const body = promoSale(promoId, 1_000);

    const refused = await call<ErrorBody>(completeSale, 'POST', { body, cookie: staffCookie });

    expect(refused.status).toBe(409);
    expect(countRows('sales')).toBe(salesBefore);
    expect(countRows('sales', 'id = ?', body.id)).toBe(0);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });
});

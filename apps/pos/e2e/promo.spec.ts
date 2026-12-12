import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import type { Page } from '@playwright/test';
import { expect, openSession, pressStep, readCatalog, rupiah, test } from './support';

const DATABASE_PATH = path.join(tmpdir(), `takar-pos-e2e-${process.env.E2E_PORT ?? 4411}.db`);

/** Reads the e2e database directly, as `attendance-and-notes.spec.ts` does, for a fixture id. */
function readDatabase<T>(query: string, ...parameters: unknown[]): T[] {
  const database = new Database(DATABASE_PATH, { readonly: true });
  try {
    return database.prepare(query).all(...parameters) as T[];
  } finally {
    database.close();
  }
}

/**
 * **Slice 5's missing end-to-end spec.** Slices 2, 3 and 4 each have one; the promo journey
 * had unit and database coverage and `review.spec.ts` opens its screens, but the path a
 * person actually walks was untested.
 *
 * What is only true end to end, and therefore what is here: the owner's form really creates
 * a promo for one branch; the branch really sees it as active today; a sale at Kasir really
 * claims it and the discount really lands on the stored sale and on the receipt; the claim
 * really reaches the owner's claim report and the range report; and each of the four
 * refusals of FR-56 really comes back with its own reason named. Plus FR-7: a sale carries a
 * transaction discount **or** one promo claim, never both — enforced in the slip, in the
 * request schema and in the database, and checked here in the first two of those three.
 *
 * The promos these tests create are demo data in a demo database that is rebuilt from the
 * seed on the hour; the names say so.
 */

/** Today's business date in WIB, from the server — the browser runs in America/New_York. */
async function businessDateOf(page: Page): Promise<string> {
  const response = await page.request.get('/api/v1/catalog');
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { businessDate: string };
  expect(body.businessDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  return body.businessDate;
}

function addDays(businessDate: string, days: number): string {
  const moved = new Date(`${businessDate}T00:00:00.000Z`);
  moved.setUTCDate(moved.getUTCDate() + days);
  return moved.toISOString().slice(0, 10);
}

/**
 * Creates a promo through the owner's endpoint. The **form** is driven in the first test;
 * the refusal tests need a promo in a particular state, not another pass over the form.
 */
async function createPromo(
  owner: Page,
  fields: {
    name: string;
    terms?: string;
    rule?: { type: 'percent' | 'amount'; value: number };
    startsOn: string;
    endsOn: string;
    branchIds: string[];
    maxClaims?: number;
  },
): Promise<string> {
  const id = crypto.randomUUID();
  const response = await owner.request.post('/api/v1/promos', {
    headers: { Origin: new URL(owner.url()).origin, 'Content-Type': 'application/json' },
    data: {
      id,
      name: fields.name,
      terms:
        fields.terms ??
        'Data demo. Potongan berlaku untuk satu transaksi di cabang yang terdaftar (simulasi).',
      rule: fields.rule ?? { type: 'percent', value: 10 },
      startsOn: fields.startsOn,
      endsOn: fields.endsOn,
      branchIds: fields.branchIds,
      maxClaims: fields.maxClaims ?? 5,
    },
  });
  expect(response.status(), await response.text()).toBe(201);
  return id;
}

type SaleError = { error: { code: string; message: string } };

/**
 * Completes a sale through the endpoint, naming a promo.
 *
 * `expected.totalAmount` is the total **after** the promo discount, which is what the browser
 * sends, so a claim that must succeed has to predict it: `promoPercent` is the rule the promo
 * was created with. A refused promo is refused before that figure is looked at
 * (`preparePromoClaim` runs ahead of `calculateAndValidate`), so a refusal test may leave it.
 */
async function sellWithPromo(
  page: Page,
  options: {
    promoId: string | null;
    promoPercent?: number;
    discount?: { type: 'percent'; value: number } | null;
  },
): Promise<{ status: number; body: SaleError & { sale?: { promoDiscountAmount: number } } }> {
  const catalog = await readCatalog(page);
  const product = catalog.products.find((candidate) => !candidate.trackStock);
  expect(product, 'the seed holds an untracked product').toBeTruthy();
  const subtotal = product!.priceAmount;
  const reduction =
    options.promoPercent === undefined ? 0 : Math.round((subtotal * options.promoPercent) / 100);

  const response = await page.request.post('/api/v1/sales', {
    headers: { Origin: new URL(page.url()).origin, 'Content-Type': 'application/json' },
    data: {
      id: crypto.randomUUID(),
      items: [{ productId: product!.id, quantity: 1, unitPriceAmount: product!.priceAmount }],
      discount: options.discount ?? null,
      promo: options.promoId === null ? null : { promoId: options.promoId },
      payment: { method: 'cash', amountReceived: 1_000_000 },
      expected: {
        taxRatePercent: catalog.tax.enabled ? catalog.tax.ratePercent : null,
        totalAmount: subtotal - reduction,
      },
    },
  });
  return { status: response.status(), body: (await response.json()) as never };
}

test('the owner creates a promo, the branch claims it in a sale, and the claim reaches the report', async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const today = await businessDateOf(staff);
  const name = `Promo Pagi Demo ${Date.now()}`;

  /* ---- 1. The owner creates it, for Cabang Dago only, through the form (FR-55) ---- */
  await owner.goto('/promo');
  await owner.getByRole('link', { name: 'Buat promo' }).click();
  // `h1`, not a role lookup: the page heading and the form's own `h2` both read "Buat promo".
  await expect(owner.locator('h1')).toHaveText('Buat promo');
  await owner.getByLabel('Nama promo').fill(name);
  await owner
    .getByLabel('Syarat dan ketentuan')
    .fill('Data demo. Potongan 20% untuk satu transaksi di Cabang Dago, selama hari ini.');
  await owner.getByRole('radio', { name: 'Persen (%)' }).check();
  await owner.getByLabel('Nilai').fill('20');
  // The dates arrive pre-filled with the server's WIB business date, which is the point:
  // the browser's own zone must not decide what "today" is (FR-20).
  await expect(owner.getByLabel('Mulai')).toHaveValue(today);
  await expect(owner.getByLabel('Berakhir')).toHaveValue(today);
  await owner.getByRole('checkbox', { name: /Cabang Dago/ }).check();
  await owner.getByLabel('Maksimum klaim').fill('2');
  await owner.getByRole('button', { name: 'Simpan', exact: true }).click();

  await owner.waitForURL(/\/promo\/[0-9a-f-]{36}$/);
  const promoId = /\/promo\/([0-9a-f-]{36})$/.exec(owner.url())?.[1] ?? '';
  expect(promoId).toMatch(/^[0-9a-f-]{36}$/);
  await expect(owner.getByRole('heading', { level: 1 })).toContainText(name);
  // The definition list, not free text: the terms the owner typed also say "Potongan 20%".
  await expect(owner.locator('dt:text-is("Aturan") + dd')).toHaveText('Potongan 20%');
  const limitValue = owner.locator('dt:text-is("Maksimum klaim") + dd');
  await expect(limitValue).toHaveText('0 dari 2');
  // FR-57: the caption is offered to be copied out, and the page says nothing is published.
  await expect(
    owner.getByText('Aplikasi ini tidak memposting apa pun', { exact: false }),
  ).toBeVisible();
  await expect(owner.getByLabel('Teks promo siap salin')).toHaveValue(new RegExp(name));
  await expect(owner.getByText('Belum ada klaim untuk promo ini.')).toBeVisible();

  /* ---- 2. The branch sees it as active today, with its terms (FR-56) ---- */
  await staff.goto('/klaim-promo');
  await expect(staff.getByRole('heading', { level: 1 })).toContainText('Klaim Promo — Cabang Dago');
  const row = staff.locator('li', { hasText: name }).first();
  await expect(row).toContainText('Potongan 20%');
  await expect(row).toContainText('Klaim 0 dari 2');
  await expect(row).toContainText('Potongan 20% untuk satu transaksi di Cabang Dago');
  await expect(row.getByRole('link', { name: 'Pakai di Kasir' })).toBeVisible();
  await expect(
    staff.getByText('Aplikasi ini tidak memposting apa pun.', { exact: false }),
  ).toBeVisible();

  /* ---- 3. A sale claims it, and the discount lands on the slip (FR-56, FR-12) ---- */
  const catalog = await readCatalog(staff);
  const product = catalog.products.find((candidate) => !candidate.trackStock);
  expect(product).toBeTruthy();
  const subtotal = product!.priceAmount;
  const discount = Math.round((subtotal * 20) / 100);

  await staff.goto('/kasir');
  await staff
    .getByRole('button', {
      name: new RegExp(`^${product!.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, Rp`),
    })
    .click();
  await staff.getByRole('button', { name: 'Pakai promo' }).click();
  await expect(staff.getByRole('heading', { name: 'Promo aktif hari ini' })).toBeVisible();
  await staff.getByRole('radio', { name: new RegExp(name) }).check();
  await pressStep(staff, /^Terapkan promo|^Terapkan/);

  const block = staff.locator('.kasir-foot');
  await expect(block).toContainText(rupiah(subtotal - discount));
  await expect(staff.getByText(name).first()).toBeVisible();

  /* ---- 4. FR-7: the reduction slot is full, so the discount is no longer offered ---- */
  await expect(staff.getByRole('button', { name: 'Tambah diskon' })).toHaveCount(0);
  await expect(staff.getByRole('button', { name: 'Pakai promo' })).toHaveCount(0);

  /* ---- 5. The sale completes and the receipt names the promo ---- */
  await pressStep(staff, /^Bayar/);
  await staff.getByLabel('Uang diterima').pressSequentially(String(subtotal));
  await pressStep(staff, /^Selesaikan penjualan/);
  const saved = staff
    .getByText(/^Penjualan No\. [A-Z]+-\d{6}-\d{4} tersimpan\.$/)
    .filter({ visible: true });
  await expect(saved).toBeVisible();
  const saleNumber = /[A-Z]+-\d{6}-\d{4}/.exec(await saved.innerText())?.[0] ?? '';
  const receipt = staff.locator('[data-receipt]');
  await expect(receipt).toContainText(name);
  await expect(receipt).toContainText(rupiah(discount));
  await expect(receipt.locator('dl div', { hasText: 'Total' }).last()).toContainText(
    rupiah(subtotal - discount),
  );

  /* ---- 6. The claim reaches the owner: the promo's own report ---- */
  await owner.goto(`/promo/${promoId}`);
  await expect(owner.locator('dt:text-is("Maksimum klaim") + dd')).toHaveText('1 dari 2');
  const claimRow = owner.locator('table.data-table tbody tr', { hasText: 'Cabang Dago' }).first();
  await expect(claimRow).toContainText(rupiah(discount));
  await expect(owner.getByText('Belum ada klaim untuk promo ini.')).toHaveCount(0);
  // The promo is frozen now, and says why (FR-55).
  await expect(
    owner.getByText('Promo tidak bisa diubah setelah klaim pertama.', { exact: false }),
  ).toBeVisible();

  /* ---- 7. And the range report, as a promo discount given (FR-30, FR-59) ---- */
  await owner.goto(`/laporan?from=${today}&to=${today}`);
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Laporan');
  await expect(owner.locator('main')).toContainText(rupiah(discount));

  /* ---- 8. The transaction itself carries the promo discount, not a discount ---- */
  await owner.goto('/transaksi');
  await owner.getByLabel('Cari nomor penjualan').fill(saleNumber);
  await owner.getByRole('button', { name: 'Cari', exact: true }).click();
  await owner
    .getByRole('row', { name: new RegExp(saleNumber) })
    .getByRole('link')
    .click();
  const ownerReceipt = owner.locator('[data-receipt]');
  await expect(ownerReceipt).toContainText(name);
  await expect(ownerReceipt).toContainText(rupiah(discount));
});

test('a sale carries a transaction discount or one promo claim, never both (FR-7)', async ({
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const today = await businessDateOf(staff);
  const catalog = await readCatalog(staff);
  const promoId = await createPromo(owner, {
    name: `Promo FR-7 Demo ${Date.now()}`,
    startsOn: today,
    endsOn: today,
    branchIds: [catalog.branch.id],
  });

  /* ---- 1. In the slip: a discount fills the one slot, so no promo is offered ---- */
  const product = catalog.products.find((candidate) => !candidate.trackStock);
  expect(product).toBeTruthy();
  await staff.goto('/kasir');
  await staff
    .getByRole('button', {
      name: new RegExp(`^${product!.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, Rp`),
    })
    .click();
  await expect(staff.getByRole('button', { name: 'Pakai promo' })).toBeVisible();
  await staff.getByRole('button', { name: 'Tambah diskon' }).click();
  await staff.getByLabel('Nilai').fill('10');
  await pressStep(staff, /^Terapkan diskon|^Terapkan/);
  await expect(staff.getByRole('button', { name: 'Pakai promo' })).toHaveCount(0);
  await expect(staff.getByRole('button', { name: 'Tambah diskon' })).toHaveCount(0);
  // The panel said so in words before anything was chosen, which is flow 8 step 1b.
  await staff.reload();

  /* ---- 2. On the server: a body carrying both is refused, and stores nothing ---- */
  const refused = await sellWithPromo(staff, {
    promoId,
    discount: { type: 'percent', value: 10 },
  });

  expect(refused.status).toBe(422);
  expect(refused.body.error.code).toBe('validation_failed');

  /* ---- 3. The promo still has no claim, so the refusal really changed nothing ---- */
  await owner.goto(`/promo/${promoId}`);
  await expect(owner.getByText('Belum ada klaim untuk promo ini.')).toBeVisible();
});

test('a claim outside the promo period is refused, and states the period (FR-56)', async ({
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const today = await businessDateOf(staff);
  const catalog = await readCatalog(staff);
  const name = `Promo Kedaluwarsa Demo ${Date.now()}`;
  const promoId = await createPromo(owner, {
    name,
    startsOn: addDays(today, -3),
    endsOn: addDays(today, -1),
    branchIds: [catalog.branch.id],
  });

  // The branch does not see it at all: the list is the promos running **today**.
  await staff.goto('/klaim-promo');
  await expect(staff.locator('li', { hasText: name })).toHaveCount(0);

  const refused = await sellWithPromo(staff, { promoId });

  expect(refused.status).toBe(409);
  expect(refused.body.error.code).toBe('promo_refused');
  expect(refused.body.error.message).toContain('hanya berlaku');
  // The message names the period rather than guessing which end was missed.
  expect(refused.body.error.message).toMatch(/\d{1,2} \w+ \d{4} – \d{1,2} \w+ \d{4}/);
});

test('a claim at a branch the promo does not cover is refused by name (FR-56)', async ({
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const today = await businessDateOf(staff);
  const catalog = await readCatalog(staff);
  const name = `Promo Cabang Lain Demo ${Date.now()}`;

  // An active branch that is not the one this staff member works at, read from the database
  // rather than guessed from the page, so the fixture cannot silently become the own branch.
  const other = readDatabase<{ id: string; name: string }>(
    'SELECT id, name FROM branches WHERE is_active = 1 AND id <> ? LIMIT 1',
    catalog.branch.id,
  )[0];
  expect(other?.id).toMatch(/^[0-9a-f-]{36}$/);
  const branchIds = [other.id];

  const promoId = await createPromo(owner, {
    name,
    startsOn: today,
    endsOn: today,
    branchIds,
  });

  await staff.goto('/klaim-promo');
  await expect(staff.locator('li', { hasText: name })).toHaveCount(0);

  const refused = await sellWithPromo(staff, { promoId });

  expect(refused.status).toBe(409);
  expect(refused.body.error.code).toBe('promo_refused');
  expect(refused.body.error.message).toBe('Promo ini tidak berlaku untuk cabang ini.');
});

test('a claim on a deactivated promo is refused by name, and the branch stops seeing it (FR-56)', async ({
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const today = await businessDateOf(staff);
  const catalog = await readCatalog(staff);
  const name = `Promo Dinonaktifkan Demo ${Date.now()}`;
  const promoId = await createPromo(owner, {
    name,
    startsOn: today,
    endsOn: today,
    branchIds: [catalog.branch.id],
  });

  // While it is active, the branch sees it — otherwise the test below proves nothing.
  await staff.goto('/klaim-promo');
  await expect(staff.locator('li', { hasText: name }).first()).toBeVisible();

  /* The owner deactivates it from the promo page, with one explicit confirmation. */
  await owner.goto(`/promo/${promoId}`);
  await owner.getByRole('button', { name: 'Nonaktifkan promo' }).click();
  await owner.getByRole('button', { name: 'Nonaktifkan promo' }).last().click();
  await expect(owner.getByRole('status').filter({ hasText: 'disimpan' })).toBeVisible();

  await staff.goto('/klaim-promo');
  await expect(staff.locator('li', { hasText: name })).toHaveCount(0);

  const refused = await sellWithPromo(staff, { promoId });

  expect(refused.status).toBe(409);
  expect(refused.body.error.code).toBe('promo_refused');
  expect(refused.body.error.message).toBe('Promo ini sudah dinonaktifkan.');
});

test('a claim past the promo maximum is refused by name, and the list says why (FR-56)', async ({
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const today = await businessDateOf(staff);
  const catalog = await readCatalog(staff);
  const name = `Promo Batas Satu Demo ${Date.now()}`;
  const promoId = await createPromo(owner, {
    name,
    startsOn: today,
    endsOn: today,
    branchIds: [catalog.branch.id],
    maxClaims: 1,
  });

  /* The one claim the promo allows. */
  const first = await sellWithPromo(staff, { promoId, promoPercent: 10 });
  expect(first.status, JSON.stringify(first.body)).toBe(201);

  /* The second is refused, and the message names the limit. */
  const refused = await sellWithPromo(staff, { promoId });
  expect(refused.status).toBe(409);
  expect(refused.body.error.code).toBe('promo_refused');
  expect(refused.body.error.message).toBe('Promo ini sudah mencapai batas 1 klaim.');

  /* The branch still reads it, with the reason, and is offered no way to use it ---- */
  await staff.goto('/klaim-promo');
  const row = staff.locator('li', { hasText: name }).first();
  await expect(row).toContainText('Batas 1 klaim sudah tercapai');
  await expect(row.getByRole('link', { name: 'Pakai di Kasir' })).toHaveCount(0);

  /* And at Kasir the row is there but cannot be chosen. */
  const product = catalog.products.find((candidate) => !candidate.trackStock);
  await staff.goto('/kasir');
  await staff
    .getByRole('button', {
      name: new RegExp(`^${product!.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, Rp`),
    })
    .click();
  await staff.getByRole('button', { name: 'Pakai promo' }).click();
  await expect(staff.getByRole('radio', { name: new RegExp(name) })).toBeDisabled();

  /* The owner's claim report shows the one claim that did land. */
  await owner.goto(`/promo/${promoId}`);
  await expect(owner.locator('dt:text-is("Maksimum klaim") + dd')).toHaveText('1 dari 1');
  await expect(owner.getByText('Batas 1 klaim tercapai pada', { exact: false })).toBeVisible();
});

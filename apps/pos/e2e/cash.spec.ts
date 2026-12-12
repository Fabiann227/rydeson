import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { expect, openSession, readCatalog, rupiah, test } from './support';

/**
 * Slice 3's journey in the browser, against the production build: the branch records what it
 * spent, hands the day's cash over, and the owner confirms the figure the arithmetic gives.
 *
 * The outbox is read from the database file directly, because slice 3 appends to it and
 * **nothing reads it** — no endpoint, no page until slice 6 (ADR 0009). That the two rows
 * exist with `status = 'not_sent'` is the whole of the simulated WhatsApp integration, so the
 * test asserts it where it lives.
 */
const DATABASE_PATH = path.join(tmpdir(), `takar-pos-e2e-${process.env.E2E_PORT ?? 4411}.db`);

type OutboxRow = { event: string; label: string; status: string; text: string };

function outboxFor(depositId: string): OutboxRow[] {
  const database = new Database(DATABASE_PATH, { readonly: true });
  try {
    return database
      .prepare(
        `SELECT event, recipient_label AS label, status, message_text AS text
           FROM message_outbox WHERE reference_id = ? ORDER BY id`,
      )
      .all(depositId) as OutboxRow[];
  } finally {
    database.close();
  }
}

/**
 * The expense form's own "saved" announcement. `/pengeluaran` carries a second `role="status"`
 * since slice 4 — the staff note form in its footer (FR-52) — so the announcement is located
 * by what it says rather than by being the only one on the page.
 */
function expenseSaved(page: import('@playwright/test').Page) {
  return page.getByRole('status').filter({ hasText: 'tersimpan' });
}

/**
 * One completed cash sale at the branch of the session, through the real endpoint.
 *
 * The FR-50 arithmetic starts from the day's cash takings, and the seed only has takings for
 * the hours the shop has already traded: between 00.00 and 07.00 WIB a fresh demo has an
 * empty business date, and this test used to depend on the hour it ran at. Taking the
 * branch's cash itself makes the expected-cash figure the test's own doing, which is what it
 * is really asserting about.
 */
async function sellForCash(page: import('@playwright/test').Page, atLeast: number): Promise<void> {
  const catalog = await readCatalog(page);
  const candidates = catalog.products.filter(
    (product) => !product.trackStock || (product.stockOnHand ?? 0) >= 6,
  );
  expect(candidates.length).toBeGreaterThan(0);
  const product = candidates.reduce((best, next) =>
    next.priceAmount > best.priceAmount ? next : best,
  );
  const quantity = Math.min(6, Math.max(1, Math.ceil(atLeast / product.priceAmount)));
  const subtotal = product.priceAmount * quantity;
  const taxRatePercent = catalog.tax.enabled ? catalog.tax.ratePercent : null;
  const taxAmount = taxRatePercent === null ? 0 : Math.round((subtotal * taxRatePercent) / 100);
  const totalAmount = subtotal + taxAmount;

  const response = await page.request.post('/api/v1/sales', {
    headers: { Origin: new URL(page.url()).origin },
    data: {
      id: crypto.randomUUID(),
      branchId: catalog.branch.id,
      items: [{ productId: product.id, quantity, unitPriceAmount: product.priceAmount }],
      discount: null,
      payment: { method: 'cash', amountReceived: totalAmount },
      expected: { taxRatePercent, totalAmount },
    },
  });
  expect(response.status()).toBe(201);
}

/** The digits of the one amount inside the navy block with this label. */
async function blockAmount(page: import('@playwright/test').Page, label: string): Promise<number> {
  const block = page.locator('.bg-block', { hasText: label });
  await expect(block).toBeVisible();
  const text = await block.locator('p.pos-num').first().innerText();
  return Number(text.replace(/\D/g, ''));
}

test('the branch spends, deposits and the owner confirms the arithmetic', async ({ browser }) => {
  test.setTimeout(120_000);
  const staff = await openSession(browser, 'staff');
  const owner = await openSession(browser, 'owner');

  /* ---- 1. Two expenses at the branch of the session (FR-48, FR-49) ---- */
  await staff.goto('/pengeluaran');
  await expect(staff.getByRole('heading', { level: 1 })).toContainText('Pengeluaran — Cabang Dago');
  const pettyCashFigure = staff.locator('dt:text-is("Kas kecil cabang ini") + dd');
  const pettyCashBefore = Number((await pettyCashFigure.innerText()).replace(/\D/g, ''));
  expect(pettyCashBefore).toBeGreaterThan(0);

  await staff.getByLabel('Kategori').selectOption('transport');
  await staff.getByLabel('Jumlah', { exact: true }).fill('45000');
  await staff.getByRole('button', { name: 'Simpan pengeluaran' }).click();
  await expect(expenseSaved(staff)).toBeVisible();

  // The petty-cash refusal states the balance and the way out (flow 2 3a).
  await staff.getByLabel('Kategori').selectOption('repairs');
  await staff.getByLabel('Jumlah', { exact: true }).fill('50000000');
  await staff.getByRole('radio', { name: 'Dari kas kecil' }).check();
  await staff.getByRole('button', { name: 'Simpan pengeluaran' }).click();
  await expect(staff.getByText(/Kas kecil cabang ini hanya/)).toBeVisible();

  // The same expense inside the balance is accepted and moves the petty-cash figure.
  await staff.getByLabel('Jumlah', { exact: true }).fill('30000');
  await staff.getByRole('button', { name: 'Simpan pengeluaran' }).click();
  await expect(expenseSaved(staff)).toBeVisible();
  await staff.goto('/pengeluaran');
  const pettyCashAfter = Number((await pettyCashFigure.innerText()).replace(/\D/g, ''));
  expect(pettyCashAfter).toBe(pettyCashBefore - 30_000);
  // Both expenses are in today's list, and the branch is told it cannot change them.
  await expect(staff.getByText('Pengeluaran yang sudah dicatat hanya bisa diubah')).toBeVisible();

  /* ---- 2. The deposit, against the FR-50 arithmetic (FR-50, FR-51) ---- */
  // Comfortably more than the Rp 45.000 the branch just paid out of the till, so expected
  // cash is positive whatever the seed's business date already held.
  await sellForCash(staff, 150_000);
  await staff.goto('/setor-kas');
  await expect(staff.getByRole('heading', { level: 1 })).toContainText('Setor Kas — Cabang Dago');
  const expected = await blockAmount(staff, 'KAS YANG SEHARUSNYA DISETOR');
  expect(expected).toBeGreaterThan(0);

  const deposited = expected - 5_000;
  await staff.getByLabel('Jumlah yang disetor').fill(String(deposited));
  await expect(staff.getByText(/Kurang/)).toBeVisible();
  await expect(staff.getByText(rupiah(5_000))).toBeVisible();
  await staff.getByRole('button', { name: 'Kirim setoran' }).click();

  // Read-only afterwards, with its status (FR-51).
  await expect(staff.getByRole('status')).toContainText('sudah dikirim');
  await expect(staff.getByText('Menunggu konfirmasi')).toBeVisible();

  /* ---- 3. The owner's queue and decision (flow 3) ---- */
  await owner.goto('/dasbor');
  await expect(owner.getByRole('link', { name: /Setoran menunggu konfirmasi/ })).toBeVisible();
  await owner.getByRole('link', { name: /Setoran menunggu konfirmasi/ }).click();
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Setoran Kas');

  // The row this test's own deposit is on, found by its amount. "Oldest first" is a queue,
  // so the first Cabang Dago row is whichever seeded deposit is still waiting — before 09.00
  // WIB that is yesterday's, whose variance is 0, and the assertions below would be about a
  // deposit the test never made.
  await owner
    .locator('table.data-table tbody tr', { hasText: rupiah(deposited) })
    .getByRole('link', { name: /Buka setoran Cabang Dago/ })
    .first()
    .click();
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Setoran Cabang Dago');
  const depositId = (owner.url().split('/setoran-kas/')[1] ?? '').split('?')[0];
  expect(depositId).toMatch(/^[0-9a-f-]{36}$/);

  // The arithmetic the branch deposited against, recomputed here, and the signed variance.
  await expect(owner.getByRole('link', { name: 'Pengeluaran dari kasir' })).toBeVisible();
  expect(await blockAmount(owner, 'SELISIH')).toBe(5_000);
  await expect(owner.locator('.bg-block', { hasText: 'SELISIH' })).toContainText('Kurang');

  await owner.getByRole('button', { name: 'Konfirmasi setoran' }).click();
  await expect(owner.getByText('Konfirmasi setoran ini?')).toBeVisible();
  await owner.getByRole('button', { name: 'Konfirmasi setoran' }).click();
  await expect(owner.getByRole('status').first()).toContainText('Dikonfirmasi');

  /* ---- 4. The two outbox events exist, and neither was sent ---- */
  const messages = outboxFor(depositId);
  expect(messages.map((row) => row.event)).toEqual(['deposit_submitted', 'deposit_decided']);
  expect(messages.every((row) => row.status === 'not_sent')).toBe(true);
  expect(messages[0].label).toBe('Pemilik');
  expect(messages[1].label).toBe('Staf Cabang Dago');
  // A role and a branch name, never a telephone number (NFR-7).
  expect(messages.every((row) => !/\d{6}/.test(row.label))).toBe(true);

  /* ---- 5. The branch sees the owner's answer, and the figure reconciles ---- */
  await staff.goto('/setor-kas');
  await expect(staff.getByText(/Dikonfirmasi/)).toBeVisible();

  await owner.goto('/laporan');
  await expect(
    owner.getByRole('heading', { name: 'Pengeluaran dan hasil bersih', exact: true }),
  ).toBeVisible();
  // FR-59: the expense the branch recorded is inside the range figures, and the net result is
  // stated with the arithmetic that produced it.
  await expect(owner.getByText('Hasil bersih = laba kotor − pengeluaran.')).toBeVisible();
  await expect(owner.getByRole('heading', { name: 'Pengeluaran per kategori' })).toBeVisible();
  await expect(owner.locator('dt:text-is("Pengeluaran") + dd').first()).not.toHaveText('Rp 0');
});

test('the petty-cash ledger adds up to the balance the screen shows', async ({ browser }) => {
  const owner = await openSession(browser, 'owner');

  await owner.goto('/petty-cash');
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Petty Cash');
  await expect(owner.getByText('Saldo kas kecil = jumlah dari buku besarnya.')).toBeVisible();

  // One branch in scope: the navy block, the top-up form and the ledger with a running balance.
  const branchHref = await owner
    .getByRole('link', { name: 'Cabang Dago', exact: true })
    .first()
    .getAttribute('href');
  await owner.goto(branchHref ?? '/petty-cash');
  const before = await blockAmount(owner, 'SALDO KAS KECIL —');
  await owner.getByLabel('Jumlah', { exact: true }).fill('250000');
  await owner.getByRole('button', { name: 'Catat top-up' }).click();
  await expect(owner.getByRole('status').first()).toContainText('Saldo sekarang');

  await owner.reload();
  expect(await blockAmount(owner, 'SALDO KAS KECIL —')).toBe(before + 250_000);
  // The newest ledger row carries the new balance, so the page shows the sum it asserts.
  const firstRow = owner.locator('table.data-table tbody tr').first();
  await expect(firstRow).toContainText('Top-up');
  await expect(firstRow).toContainText(rupiah(before + 250_000));
});

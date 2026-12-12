import {
  expect,
  openSession,
  pressStep,
  readCatalog,
  rupiah,
  signInAs,
  test,
  type CatalogProduct,
} from './support';

/**
 * PRD flow 1 and flow 3 across two sessions: a cashier rings up a cash sale and sees the
 * receipt; the owner, on another device, sees that sale and voids it; the tracked item is
 * back in stock. End to end because it needs the browser's cart, the session of each role,
 * the sale transaction and the owner's pages wired together.
 */
function cell(product: CatalogProduct): RegExp {
  return new RegExp(`^${product.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, Rp`);
}

test('cashier completes a cash sale, the owner sees it, and a void restores the stock', async ({
  page,
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const saleCount = owner.locator('dl > div', { hasText: 'Jumlah transaksi' }).locator('dd');
  const saleCountBefore = Number((await saleCount.innerText()).replaceAll('.', ''));

  await signInAs(page, 'staff');
  await expect(page.getByText('Demo — data simulasi')).toBeVisible();

  const catalog = await readCatalog(page);
  const tracked = catalog.products.find(
    (product) => product.trackStock && (product.stockOnHand ?? 0) >= 2,
  );
  const untracked = catalog.products.filter((product) => !product.trackStock).slice(0, 2);
  if (!tracked || untracked.length < 2) {
    throw new Error('The seed must hold a tracked product in stock and two untracked ones');
  }
  const stockBefore = tracked.stockOnHand ?? 0;
  expect(catalog.tax.enabled, 'the seed has tax off').toBe(false);
  const total = 2 * untracked[0].priceAmount + untracked[1].priceAmount + tracked.priceAmount;
  const received = Math.ceil((total + 1) / 100_000) * 100_000;

  // Order: one product twice, two others once. No request leaves the browser for the cart.
  await page.getByRole('button', { name: cell(untracked[0]) }).click();
  await page.getByRole('button', { name: cell(untracked[0]) }).click();
  await page.getByRole('button', { name: cell(untracked[1]) }).click();
  await page.getByRole('button', { name: cell(tracked) }).click();
  const block = page.locator('.kasir-foot');
  await expect(block).toContainText(rupiah(total));

  // Payment by cash.
  await pressStep(page, /^Bayar/);
  await page.getByLabel('Uang diterima').pressSequentially(String(received));
  await expect(page.locator('#kasir-hasil-tunai')).toContainText('Kembalian');
  await expect(page.locator('#kasir-hasil-tunai')).toContainText(rupiah(received - total));
  await pressStep(page, /^Selesaikan penjualan/);

  // Receipt.
  // The line exists once per layout (phone and tablet); only one of them is shown.
  const saved = page
    .getByText(/^Penjualan No\. [A-Z]+-\d{6}-\d{4} tersimpan\.$/)
    .filter({ visible: true });
  await expect(saved).toBeVisible();
  const saleNumber = /[A-Z]+-\d{6}-\d{4}/.exec(await saved.innerText())?.[0] ?? '';
  const receipt = page.locator('[data-receipt]');
  await expect(receipt).toContainText('Kopi Sudut Pagi (Demo)');
  await expect(receipt).toContainText(saleNumber);
  await expect(receipt).toContainText('WIB');
  await expect(receipt).toContainText(untracked[0].name);
  await expect(receipt).toContainText(tracked.name);
  await expect(receipt.locator('dl div', { hasText: 'Total' }).last()).toContainText(rupiah(total));
  await expect(receipt.locator('dl div', { hasText: 'Tunai' })).toContainText(rupiah(received));
  await expect(receipt.locator('dl div', { hasText: 'Kembalian' })).toContainText(
    rupiah(received - total),
  );
  await expect(receipt).toContainText('Data simulasi — bukan bukti pembayaran yang sah');
  await expect(block).toContainText('Kembalian');
  await expect(block).toContainText(rupiah(received - total));

  // Stock of the tracked product went down by one, on the board and on the server.
  await expect(page.getByRole('button', { name: cell(tracked) })).toHaveAccessibleName(
    new RegExp(`, (stok|sisa) ${stockBefore - 1}$`),
  );

  // The owner sees it: dashboard count, history, detail.
  await owner.reload();
  await expect(saleCount).toHaveText(String(saleCountBefore + 1));
  await owner.goto('/transaksi');
  await owner.getByLabel('Cari nomor penjualan').fill(saleNumber);
  await owner.getByRole('button', { name: 'Cari', exact: true }).click();
  const row = owner.getByRole('row', { name: new RegExp(saleNumber) });
  await expect(row).toContainText(rupiah(total));
  await expect(row).toContainText('Tunai');
  await expect(row).toContainText('Selesai');
  await row.getByRole('link').click();
  const ownerReceipt = owner.locator('[data-receipt]');
  await expect(ownerReceipt).toContainText(saleNumber);
  await expect(ownerReceipt).toContainText('Staf Dago (Demo)');

  // Void needs a reason and one explicit confirmation.
  await owner.getByRole('button', { name: 'Batalkan penjualan' }).click();
  // Without a reason the button is `aria-disabled` but focusable, and says what is missing.
  await owner.getByRole('button', { name: 'Ya, batalkan penjualan' }).focus();
  await owner.keyboard.press('Enter');
  await expect(owner.getByText('Pilih alasan pembatalan lebih dulu.')).toBeVisible();
  await expect(ownerReceipt).not.toContainText('DIBATALKAN');
  await owner.getByRole('radio', { name: 'Salah barang' }).check();
  await owner.getByRole('button', { name: 'Ya, batalkan penjualan' }).click();
  await expect(owner.getByText(`Penjualan No. ${saleNumber} dibatalkan.`)).toBeVisible();
  await expect(ownerReceipt).toContainText('DIBATALKAN — Salah barang');
  await expect(owner.getByRole('button', { name: 'Batalkan penjualan' })).toHaveCount(0);

  // The stock is back, with the sale and the void both in the ledger; the count is back too.
  await owner.goto(`/monitor-stok/${catalog.branch.id}/${tracked.id}`);
  // The ledger is a table on wide screens and a list beside the stock table at this width.
  const movements = owner
    .getByRole('region', { name: 'Riwayat pergerakan' })
    .locator('li, tbody tr');
  await expect(movements.nth(0)).toContainText('Pembatalan');
  await expect(movements.nth(0)).toContainText('+1');
  await expect(movements.nth(0)).toContainText(saleNumber);
  await expect(movements.nth(1)).toContainText('Penjualan');
  await expect(movements.nth(1)).toContainText('−1');
  await expect(movements.nth(1)).toContainText(saleNumber);
  const afterVoid = await readCatalog(owner, catalog.branch.id);
  expect(afterVoid.products.find((product) => product.id === tracked.id)?.stockOnHand).toBe(
    stockBefore,
  );
  await owner.goto('/dasbor');
  await expect(saleCount).toHaveText(String(saleCountBefore));

  // The cashier still finds the receipt, now marked void.
  await page.goto('/riwayat');
  await expect(page.getByRole('row', { name: new RegExp(saleNumber) })).toContainText('Dibatalkan');

  await owner.context().close();
});

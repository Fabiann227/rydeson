import { expect, pressStep, readCatalog, rupiah, signInAs, test } from './support';

/**
 * PRD flow 7c after an hourly reset (FR-33): the refused sale is the first response that
 * tells the browser about the reset. Two handlers then reload the catalogue and reconcile
 * the order — the one for the refusal and the one for the reset — and whichever finishes
 * second finds nothing left to change. The cashier must still be told every change.
 *
 * Regression test for QA defect D-1 (06-qa-report.md). The reset cannot be triggered on a
 * test server, so the two server answers are substituted in the browser; everything the
 * test asserts is the sale screen's own behaviour.
 */
for (const slowReload of ['first', 'second'] as const) {
  test(`a sale refused right after a reset lists every change to the order (${slowReload} catalogue reload is the slow one)`, async ({
    page,
  }) => {
    await signInAs(page, 'staff');
    const catalog = await readCatalog(page);
    const [repriced, removed] = catalog.products.filter((product) => !product.trackStock);
    await page.getByRole('button', { name: new RegExp(`^${repriced.name}, Rp`) }).click();
    await page.getByRole('button', { name: new RegExp(`^${removed.name}, Rp`) }).click();

    const resetAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const afterReset = {
      ...catalog,
      products: catalog.products
        .filter((product) => product.id !== removed.id)
        .map((product) =>
          product.id === repriced.id
            ? { ...product, priceAmount: product.priceAmount + 1000 }
            : product,
        ),
    };
    await page.route('**/api/v1/sales', (route) =>
      route.fulfill({
        status: 409,
        contentType: 'application/json',
        headers: { 'X-Demo-Reset-At': resetAt },
        body: JSON.stringify({ error: { code: 'cart_outdated', message: 'Pesanan berubah.' } }),
      }),
    );
    let reloads = 0;
    await page.route('**/api/v1/catalog**', async (route) => {
      reloads += 1;
      if ((reloads === 1) === (slowReload === 'first')) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'X-Demo-Reset-At': resetAt },
        body: JSON.stringify(afterReset),
      });
    });

    await pressStep(page, /^Bayar/);
    await page.getByRole('button', { name: 'Uang pas' }).click();
    await pressStep(page, /^Selesaikan penjualan/);

    const alert = page.getByRole('alert').filter({ hasText: 'Penjualan belum tersimpan.' });
    await expect(alert).toContainText(`Harga ${repriced.name} berubah dari`);
    await expect(alert).toContainText(rupiah(repriced.priceAmount + 1000));
    await expect(alert).toContainText(
      `${removed.name} sudah tidak dijual dan dihapus dari pesanan.`,
    );
    await expect(page.getByText(/^Data demo baru saja direset pukul/)).toBeVisible();
    // The order now holds the remaining product at its current price.
    await expect(page.locator('.kasir-foot')).toContainText(rupiah(repriced.priceAmount + 1000));
    await expect(page.getByLabel(`Jumlah ${removed.name}`)).toHaveCount(0);
  });
}

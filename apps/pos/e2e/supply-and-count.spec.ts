import { expect, openSession, signInAs, test } from './support';

/**
 * Slice 2's two journeys in the browser, against the production build.
 *
 * 1. Flow 5: the owner sends ingredients from the central store to one branch, and the
 *    movement appears in the ledger under the reference both halves share.
 * 2. Flow 2 steps 1–2 with FR-47: the branch counts its shelves, the difference waits for the
 *    owner, and only the owner's confirmation moves the recorded stock.
 * 3. FR-45 and FR-43: a new ingredient reaches a recipe, the recipe derives the product's HPP,
 *    and a change of unit cost rewrites it.
 */
test('the owner distributes supplies and the ledger carries the one reference', async ({
  page,
}) => {
  await signInAs(page, 'owner');

  await page.goto('/monitor-stok/bahan');
  await expect(page.getByRole('heading', { level: 1, name: 'Monitor Stok' })).toBeVisible();
  await page.getByRole('link', { name: 'Distribusi baru' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Distribusi Baru' })).toBeVisible();

  const item = page.getByLabel('Bahan untuk baris 1');
  await item.selectOption({ index: 1 });
  const option = (await item.locator('option:checked').textContent()) ?? '';
  const itemName = option.split(' (')[0];
  await page.getByLabel('Jumlah untuk baris 1').fill('5');
  await page.getByRole('button', { name: 'Simpan distribusi' }).click();

  // The detail page states what moved, with the reference both halves share.
  await expect(page).toHaveURL(/\/distribusi\/[0-9a-f-]{36}$/);
  await expect(page.getByRole('status')).toContainText('Distribusi tersimpan');
  const heading = (await page.getByRole('heading', { level: 1 }).textContent()) ?? '';
  const reference = heading.replace('Distribusi', '').trim();
  expect(reference).toHaveLength(8);

  // The central store's own stock card shows the movement out, under that reference.
  await page.getByRole('link', { name: itemName, exact: true }).first().click();
  await expect(page.locator('#kartu-judul')).toContainText(itemName);
  await expect(page.locator('#kartu-judul')).toContainText('Pusat');
  await expect(page.getByRole('link', { name: `Distribusi ${reference}` }).first()).toBeVisible();
});

test('a branch count waits for the owner, and only a confirmation moves the stock', async ({
  browser,
}) => {
  // Fifteen fields are filled one by one, as a person counting a shelf would.
  test.setTimeout(180_000);
  const staff = await openSession(browser, 'staff');
  const owner = await openSession(browser, 'owner');

  await staff.goto('/stok-harian');
  await expect(staff.getByRole('heading', { level: 1 })).toContainText('Stok Harian');
  await expect(staff.getByText('Hitungan Anda tidak mengubah stok tercatat.')).toBeVisible();

  // Every row is counted as recorded, except the best-stocked one — the sheet puts the
  // lowest balances first, so the last row is the one with room for a difference.
  // The form's own table: the page also carries the variance table of the last settled count.
  const table = staff.locator('form table.data-table');
  const rows = await table.locator('tbody tr').count();
  expect(rows).toBeGreaterThan(1);
  const chosen = table.locator('tbody tr').nth(rows - 1);
  // The cell holds the name on the first line and the SKU on the second.
  const productName = (await chosen.locator('th').first().innerText()).split(/\r?\n/)[0].trim();
  const recordedOf = async (row: ReturnType<typeof table.locator>) =>
    Number(((await row.locator('td').first().textContent()) ?? '0').replace(/\D/g, ''));
  const recorded = await recordedOf(chosen);
  expect(recorded).toBeGreaterThan(1);

  for (let index = 0; index < rows; index += 1) {
    const row = table.locator('tbody tr').nth(index);
    const counted = await recordedOf(row);
    await row.locator('input').fill(String(index === rows - 1 ? counted - 1 : counted));
  }
  await staff.getByRole('button', { name: 'Kirim hitungan hari ini' }).click();

  // The submission changed no balance, and the difference is waiting.
  await expect(staff.getByRole('status').first()).toContainText('1 selisih menunggu konfirmasi');
  await staff.goto('/stok-harian');
  await expect(staff.getByText(/sudah dikirim pukul/)).toBeVisible();
  await expect(staff.locator('section[aria-labelledby="selisih-judul"]')).toContainText(
    productName,
  );

  // The owner finds it on the stock monitor and confirms it.
  await owner.goto('/monitor-stok');
  await expect(
    owner.getByRole('heading', { name: 'Selisih menunggu konfirmasi' }).first(),
  ).toBeVisible();
  // The seed leaves two other branches waiting, so the row of this branch is named.
  await owner
    .locator('section[aria-labelledby="selisih-menunggu"] li')
    .filter({ hasText: 'Dago' })
    .getByRole('link', { name: 'Buka hitungan' })
    .click();
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Hitungan stok');
  await owner.getByRole('button', { name: 'Konfirmasi semua' }).click();
  await owner.getByRole('button', { name: 'Simpan keputusan', exact: true }).click();
  await owner.getByRole('button', { name: 'Ya, simpan keputusan' }).click();
  await expect(owner.getByRole('status').first()).toContainText('sudah diselesaikan');

  // Only now has the recorded stock followed the count, and the branch sees the decision.
  await staff.goto('/stok-harian');
  await expect(staff.getByText(/Pemilik menyetujui 1 selisih/)).toBeVisible();
  const afterRow = staff
    .locator('form table.data-table tbody tr')
    .filter({ hasText: productName })
    .first();
  await expect(afterRow.locator('td').first()).toHaveText(String(recorded - 1));

  await staff.context().close();
  await owner.context().close();
});

test('an item the owner creates reaches a recipe, and its cost reaches the HPP', async ({
  page,
}) => {
  await signInAs(page, 'owner');
  const name = `Bahan Uji ${Date.now().toString().slice(-6)}`;

  // 1. A new ingredient, with a cost per unit.
  await page.goto('/bahan');
  await page.getByRole('link', { name: 'Tambah bahan' }).click();
  await page.getByLabel('Nama').fill(name);
  await page.getByLabel('Satuan', { exact: true }).selectOption('piece');
  await page.getByLabel('Biaya per satuan').fill('1500');
  await page.getByLabel('Batas stok menipis').fill('25');
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();

  // The detail page shows it, at 0 centrally and at every branch.
  await expect(page).toHaveURL(/\/bahan\/[0-9a-f-]{36}\?disimpan=1$/);
  await expect(page.getByRole('status')).toContainText(name);
  await expect(page.getByRole('heading', { name: 'Saldo per lokasi' })).toBeVisible();

  // 2. The same item in a product's recipe, with the HPP derived from it.
  await page.goto('/produk');
  const firstProduct = page.locator('tbody tr').first().getByRole('link').first();
  const href = await firstProduct.getAttribute('href');
  await page.goto(`${href}/resep`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Resep');
  await page.getByLabel('Bahan untuk baris 1').selectOption({ label: `${name} (pcs)` });
  await page.getByLabel('Jumlah per unit untuk baris 1').fill('2');
  // Rp 1.500 × 2, computed in the browser from the same rule the server uses.
  await expect(page.getByText('Rp 3.000').first()).toBeVisible();
  await page.getByRole('radio', { name: /Dihitung dari resep/ }).check();
  await page.getByRole('button', { name: 'Simpan resep' }).click();

  await expect(page.getByRole('status')).toContainText('Rp 3.000');
  // FR-43: the screen states which source is in force, in words.
  await expect(page.getByText('Yang berlaku sekarang: HPP dihitung dari resep.')).toBeVisible();

  // 3. A change of unit cost rewrites the derived HPP, and says how many products moved.
  await page.goto('/bahan');
  await page.getByRole('link', { name }).click();
  await page.getByLabel('Biaya per satuan').fill('2000');
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('HPP 1 produk');

  await page.goto(`${href}/resep`);
  await expect(page.getByText('Rp 4.000').first()).toBeVisible();
});

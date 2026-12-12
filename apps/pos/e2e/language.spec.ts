import { expect, readCatalog, rupiah, signInAs, test } from './support';

/**
 * Owner decision 3: Indonesian by default, English behind a visible switch, the choice kept
 * in a cookie; product names and rupiah amounts are the same in both languages.
 */
test('the sign-in page is Indonesian by default and switches to English and back', async ({
  page,
}) => {
  await page.goto('/masuk');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(
    page.getByRole('button', { name: 'Masuk sebagai Staf — Cabang Dago' }),
  ).toBeVisible();
  await expect(page.getByText('Demo — data simulasi')).toBeVisible();

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/\/masuk$/);
  await expect(page.getByRole('button', { name: 'Sign in as staff — Cabang Dago' })).toBeVisible();
  await expect(page.getByText('Demo — simulated data')).toBeVisible();
  await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // The choice is remembered across a reload.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.getByRole('button', { name: 'Bahasa Indonesia' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(
    page.getByRole('button', { name: 'Masuk sebagai Staf — Cabang Dago' }),
  ).toBeVisible();
});

test('switching language on the sale screen keeps the page, the order, names and amounts', async ({
  page,
  baseURL,
}) => {
  await signInAs(page, 'staff');
  const [product] = (await readCatalog(page)).products;
  await page.getByRole('button', { name: new RegExp(`^${product.name}, Rp`) }).click();
  const block = page.locator('.kasir-foot');
  await expect(block).toContainText('Total');
  await expect(block).toContainText(rupiah(product.priceAmount));
  await expect(page.getByRole('button', { name: /^Bayar/ })).toBeVisible();

  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveURL(/\/kasir$/);
  await expect(page.getByRole('button', { name: /^Pay/ })).toBeVisible();
  await expect(page.getByText('Demo — simulated data')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Transaction history' })).toBeVisible();
  // Same order, same seeded name, same rupiah format.
  await expect(
    page.getByRole('button', { name: new RegExp(`^${product.name}, Rp`) }),
  ).toBeVisible();
  await expect(block).toContainText(rupiah(product.priceAmount));

  // Server messages follow the language too; codes do not change.
  const response = await page.request.post('/api/v1/sales', {
    headers: { Origin: baseURL ?? '' },
    data: {},
  });
  expect(response.status()).toBe(422);
  expect((await response.json()).error).toMatchObject({
    code: 'validation_failed',
    message: 'Some entries are not right yet. Check them and send again.',
  });
});

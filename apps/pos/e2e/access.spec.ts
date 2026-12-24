import { expect, openSession, readCatalog, signInAs, test } from './support';

/**
 * Sign-in and the role guard (FR-1, FR-2) as a visitor meets them: redirects, the landing
 * page of each role, and what branch staff get on owner-only addresses. The per-endpoint
 * role matrix is covered below the browser, in `src/app/api/v1/api.test.ts`.
 */
const OWNER_ONLY_PAGES = [
  '/dasbor',
  '/laporan',
  '/produk',
  '/produk/baru',
  '/monitor-stok',
  '/monitor-stok/bahan',
  '/bahan',
  '/distribusi/baru',
  '/kelola-cabang',
  '/kelola-staff',
  '/catatan-karyawan',
  '/absensi-karyawan',
  '/pengaturan',
];

test('a visitor without a session is sent to the sign-in page', async ({ page }) => {
  // `/` is the public product page since 0.4.0; it has its own spec in landing.spec.ts.
  for (const path of ['/kasir', '/dasbor', '/riwayat']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/masuk$/);
  }
  await expect(page.getByText('Demo — data simulasi')).toBeVisible();
  await expect(page.getByText('staf.dago@example.com')).toBeVisible();
  await expect(page.getByText('pemilik@example.com')).toBeVisible();
});

test('wrong credentials are refused without saying which field was wrong', async ({ page }) => {
  await page.goto('/masuk');
  await page.getByText('Masuk dengan mengetik nama akun dan kata sandi').click();
  await page.getByLabel('Nama masuk').fill('staf.dago@example.com');
  await page.getByLabel('Kata sandi').fill('bukan-kata-sandi');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  // Next.js keeps its own empty route announcer with the same role.
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveText(
    'Gagal masuk. Nama akun atau kata sandi salah.',
  );
  await expect(page).toHaveURL(/\/masuk$/);
  await expect(page.getByLabel('Nama masuk')).toHaveValue('staf.dago@example.com');
});

test('the typed credentials of the owner account sign in to the dashboard', async ({ page }) => {
  await page.goto('/masuk');
  await page.getByText('Masuk dengan mengetik nama akun dan kata sandi').click();
  await page.getByLabel('Nama masuk').fill('pemilik@example.com');
  await page.getByLabel('Kata sandi').fill('demo-pemilik');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/dasbor$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Dasbor' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Navigasi utama' }).getByRole('link', { name: 'Laporan' }),
  ).toBeVisible();
});

test('branch staff land on the sale screen and are refused on owner-only pages', async ({
  page,
}) => {
  await signInAs(page, 'staff');
  const navigation = page.getByRole('navigation', { name: 'Navigasi cabang' });
  // The counter shell's seven destinations, in the order of 04-ui-plan.md 11.1. Klaim Promo
  // became a live link in slice 5, which completes the list the plan specifies.
  await expect(navigation.getByRole('link')).toHaveText([
    'Kasir',
    'Riwayat Transaksi',
    'Stok Harian',
    'Setor Kas',
    'Pengeluaran',
    'Klaim Promo',
    'Absensi',
  ]);

  for (const path of OWNER_ONLY_PAGES) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Halaman ini hanya untuk Pemilik' }),
    ).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText(/Penjualan bersih|Laba kotor/);
    await expect(page.getByRole('table')).toHaveCount(0);
  }
  await page.getByRole('link', { name: 'Kembali ke Kasir' }).click();
  await expect(page).toHaveURL(/\/kasir$/);
});

test('the owner is refused the one screen that belongs to the branch (architecture 8.5)', async ({
  page,
}) => {
  await signInAs(page, 'owner');

  await page.goto('/stok-harian');

  // The daily count is submitted by the branch and settled by the owner, never both, and the
  // refusal must not tell the owner to sign in as the owner.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Halaman ini hanya untuk staf cabang' }),
  ).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('masuk sebagai Pemilik');
});

test('a staff session cannot perform an owner action through the API', async ({
  page,
  baseURL,
}) => {
  await signInAs(page, 'staff');
  const response = await page.request.patch('/api/v1/settings', {
    headers: { Origin: baseURL ?? '' },
    data: { lowStockDefault: 9 },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({
    error: { code: 'forbidden', message: 'Akun ini tidak diizinkan melakukan tindakan tersebut.' },
  });
});

/**
 * Flow 1 7e and 04-ui-plan.md 12.1: an account deactivated mid-order is not the same event as
 * a session that simply expired. The notice must say the account is no longer valid for that
 * branch, and the order built on the device must not survive into the next session.
 */
test('an account deactivated mid-order says so, and the order on the device is discarded', async ({
  page,
  browser,
}) => {
  const owner = await openSession(browser, 'owner');
  const staff = await openSession(browser, 'staff');
  const { branch } = await readCatalog(staff);
  const account = {
    id: crypto.randomUUID(),
    displayName: 'Staf Uji Nonaktif (Demo)',
    signInName: `uji.nonaktif.${Date.now()}@example.com`,
    branchId: branch.id,
    password: 'demo-uji-nonaktif',
  };
  const created = await owner.request.post('/api/v1/staff', {
    headers: { Origin: new URL(owner.url()).origin },
    data: account,
  });
  expect(created.status()).toBe(201);

  await page.goto('/masuk');
  await page.getByText('Masuk dengan mengetik nama akun dan kata sandi').click();
  await page.getByLabel('Nama masuk').fill(account.signInName);
  await page.getByLabel('Kata sandi').fill(account.password);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL('**/kasir');

  const [product] = (await readCatalog(page)).products;
  await page.getByRole('button', { name: new RegExp(`^${product.name}, Rp`) }).click();
  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem('takar-pos.cart.v1')))
    .not.toBeNull();

  const disabled = await owner.request.patch(`/api/v1/staff/${account.id}`, {
    headers: { Origin: new URL(owner.url()).origin },
    data: { isActive: false },
  });
  expect(disabled.status()).toBe(200);

  await page.goto('/kasir');

  await expect(page).toHaveURL(/\/masuk\?alasan=sesi-tidak-valid$/);
  await expect(page.getByText('Akun ini sudah tidak berlaku untuk cabang tersebut.')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.localStorage.getItem('takar-pos.cart.v1')))
    .toBeNull();
});

test('signing out ends the session', async ({ page }) => {
  await signInAs(page, 'owner');
  await page.getByRole('button', { name: 'Akun' }).click();
  await page.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/masuk/);
  await expect(page.getByText('Anda sudah keluar.')).toBeVisible();
  await page.goto('/dasbor');
  await expect(page).toHaveURL(/\/masuk/);
});

/**
 * Security finding S-3: staff hold `sales.list` and `sales.view` for their own branch, so the
 * owner's ledger rendered for them — in the owner's shell, with the sixteen-menu index and a
 * "Batalkan" control the server would refuse. Their ledger is `/riwayat`.
 */
test('staff are sent to their own ledger instead of the owner shell, with no void control', async ({
  page,
}) => {
  await signInAs(page, 'staff');

  await page.goto('/transaksi');
  await expect(page).toHaveURL(/\/riwayat$/);
  await expect(page.getByRole('navigation', { name: 'Navigasi cabang' })).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText('Batalkan');

  const first = page.getByRole('table').getByRole('link').first();
  const saleHref = await first.getAttribute('href');
  const saleId = (saleHref ?? '').split('/').pop() ?? '';
  expect(saleId).not.toBe('');

  await page.goto(`/transaksi/${saleId}`);
  await expect(page).toHaveURL(new RegExp(`/riwayat/${saleId}$`));
  await expect(page.getByRole('main')).not.toContainText('Batalkan');
});

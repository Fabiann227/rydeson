import { expect, rupiah, signInAs, test } from './support';

/**
 * The public product page at `/` (since 0.4.0): readable without a session, labelled as a
 * demo, and every "try the demo" action leads to the sign-in page. The simulation on it runs
 * in the browser only; the sale it records never reaches the server.
 */

test('the product page is public, labelled as a demo, and leads to the sign-in page', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Aplikasi kasir untuk usaha dengan beberapa cabang',
  );
  await expect(page.getByText('Demo — data simulasi')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dibuat oleh RYDESON' })).toHaveAttribute(
    'href',
    'https://rydeson.tech',
  );

  await page.getByRole('main').getByRole('link', { name: 'Coba demo' }).first().click();
  await expect(page).toHaveURL(/\/masuk$/);
  await expect(page.getByText('staf.dago@example.com')).toBeVisible();
});

test('a sale in the simulated till lands on the simulated owner dashboard', async ({ page }) => {
  await page.goto('/');
  const products = page.getByRole('list', { name: 'Produk' });
  const dashboard = page.locator('#dasbor-simulasi');

  await page.getByRole('button', { name: 'Buah Batu' }).click();
  await products.getByRole('button', { name: /^Es Kopi Susu/ }).click();
  await products.getByRole('button', { name: /^Es Kopi Susu/ }).click();
  await products.getByRole('button', { name: /^Es Teh Manis/ }).click();
  await expect(page.locator('.landing-tray .pos-total')).toHaveText(rupiah(48_840));
  await page.getByRole('button', { name: 'Bayar' }).click();

  await expect(page.getByText(/^BBT-\d{6}-0001 tersimpan/)).toBeVisible();
  const buahBatu = dashboard.getByRole('row', { name: /^Cabang Buah Batu/ }).first();
  await expect(buahBatu.getByRole('cell').first()).toHaveText(rupiah(48_840));
  await expect(buahBatu.getByRole('cell').last()).toHaveText('1');
  await expect(page.getByRole('status').filter({ hasText: /\S/ })).toContainText(
    'Cabang Buah Batu kini',
  );
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the arriving sale shows at once instead of animating', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('list', { name: 'Produk' })
      .getByRole('button', { name: /^Es Teh Manis/ })
      .click();
    await page.getByRole('button', { name: 'Bayar' }).click();

    // Seconds, as the browser computes them: 0.9 and 0.32 normally, 0.01 ms when reduced.
    const durations = await page
      .locator('.landing-row-new, .landing-figure-new')
      .evaluateAll((elements) =>
        elements.map((element) => Number.parseFloat(getComputedStyle(element).animationDuration)),
      );

    expect(durations).toHaveLength(2);
    expect(Math.max(...durations)).toBeLessThan(0.001);
  });
});

test('the product page switches to English', async ({ page }) => {
  await page.goto('/');

  await page.getByRole('button', { name: 'English' }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'A point of sale for businesses with several branches',
  );
});

// Files in `public/` answer an anonymous visitor with a redirect to the sign-in page (the
// proxy denies unknown paths), so the page's pictures are imported and served from
// `/_next/static/media/`. A redirect here would be a broken picture on the live page.
test('every image on the product page answers without a session or a redirect', async ({
  page,
}) => {
  await page.goto('/');
  const sources = await page
    .locator('img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('src') ?? ''));

  const answers = await Promise.all(
    sources.map(async (source) => {
      const response = await page.request.get(source, { maxRedirects: 0 });
      return `${response.status()} ${source}`;
    }),
  );

  expect(sources.length).toBeGreaterThan(5);
  expect(answers.filter((answer) => !answer.startsWith('200 '))).toEqual([]);
});

test('a signed-in visitor still sees the product page, and its action opens their landing', async ({
  page,
}) => {
  await signInAs(page, 'staff');

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Aplikasi kasir untuk usaha dengan beberapa cabang',
  );
  await page.getByRole('main').getByRole('link', { name: 'Coba demo' }).first().click();

  await expect(page).toHaveURL(/\/kasir$/);
});

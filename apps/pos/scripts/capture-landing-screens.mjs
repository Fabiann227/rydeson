/**
 * Captures the three application screens the landing page shows (`src/features/landing/
 * screens.ts`) from a running production build, in both languages, and writes them as WebP
 * to `src/features/landing/screens/`. It walks the demo's primary journey as a visitor would: a cash sale
 * of three products as staff of Cabang Dago, then the owner's dashboard.
 *
 * Run it against a freshly started build, so the pictures show seeded data and nothing a
 * visitor typed:
 *
 *   node scripts/capture-landing-screens.mjs http://localhost:4410
 *
 * Needs the installed Google Chrome (as the end-to-end tests do) and `cwebp` on the PATH.
 * Each run adds two sales to the running demo; the hourly reset removes them.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const origin = process.argv[2];
if (!origin) {
  throw new Error('Pass the origin of a running production build, e.g. http://localhost:4410');
}

const OUTPUT = path.join(import.meta.dirname, '..', 'src', 'features', 'landing', 'screens');
const WORK = mkdtempSync(path.join(tmpdir(), 'takar-landing-'));
const QUALITY = '82';

const LABELS = {
  id: {
    staff: 'Masuk sebagai Staf — Cabang Dago',
    owner: 'Masuk sebagai Pemilik',
    pay: /^Bayar/,
    cash: 'Uang diterima',
    complete: /^Selesaikan penjualan/,
  },
  en: {
    staff: 'Sign in as staff — Cabang Dago',
    owner: 'Sign in as Owner',
    pay: /^Pay/,
    cash: 'Cash received',
    complete: /^Complete the sale/,
  },
};
/** In order of preference; a tracked product can be sold out late in the seeded day. */
const PRODUCTS = ['Es Kopi Susu', 'Croissant Mentega', 'Es Teh Manis', 'Nasi Goreng', 'Americano'];

async function shoot(page, name, locale) {
  const png = path.join(WORK, `${name}-${locale}.png`);
  await page.screenshot({ path: png });
  execFileSync('cwebp', [
    '-quiet',
    '-q',
    QUALITY,
    png,
    '-o',
    path.join(OUTPUT, `${name}-${locale}.webp`),
  ]);
}

/** The step button ignores activation for 300 ms after its label changes (see e2e/support.ts). */
async function pressStep(page, name) {
  await page.waitForTimeout(350);
  await page.getByRole('button', { name }).click();
}

async function capture(browser, locale) {
  const labels = LABELS[locale];
  const context = await browser.newContext({ viewport: { width: 1024, height: 768 } });
  const page = await context.newPage();

  await page.goto(`${origin}/masuk`);
  if (locale === 'en') {
    await page.getByRole('button', { name: 'English' }).click();
    await page.locator('html[lang="en"]').waitFor();
  }
  await page.getByRole('button', { name: labels.staff, exact: true }).click();
  await page.waitForURL('**/kasir');

  let added = 0;
  for (const product of PRODUCTS) {
    const tile = page.getByRole('button', { name: new RegExp(`^${product}, Rp`) });
    if (added < 3 && (await tile.getAttribute('aria-disabled')) !== 'true') {
      await tile.click();
      added += 1;
    }
  }
  // Each tap scrolls the board to the tile; the picture shows the board from its first row.
  await page
    .locator('.kasir-scroll')
    .first()
    .evaluate((board) => board.scrollTo(0, 0));
  await page.waitForLoadState('networkidle');
  await shoot(page, 'kasir', locale);

  await pressStep(page, labels.pay);
  await page.getByLabel(labels.cash).pressSequentially('100000');
  await pressStep(page, labels.complete);
  await page.locator('[data-receipt]').first().waitFor();
  await page.waitForLoadState('networkidle');
  await shoot(page, 'struk', locale);

  await context.clearCookies({ name: 'pos_session' });
  // Tall enough for the per-branch table, where the sale shows up in Cabang Dago's row.
  await page.setViewportSize({ width: 1280, height: 1440 });
  await page.goto(`${origin}/masuk`);
  await page.getByRole('button', { name: labels.owner, exact: true }).click();
  await page.waitForURL('**/dasbor');
  await page.waitForLoadState('networkidle');
  await shoot(page, 'dasbor', locale);

  await context.close();
}

const browser = await chromium.launch({ channel: 'chrome' });
try {
  for (const locale of ['id', 'en']) {
    await capture(browser, locale);
  }
} finally {
  await browser.close();
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`Wrote six screenshots to ${OUTPUT}`);

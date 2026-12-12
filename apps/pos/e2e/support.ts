import { test as base, expect, type Browser, type Page } from '@playwright/test';

/** The published demo accounts (README, "Demo accounts"). Public by design. */
type Role = 'staff' | 'owner';
const SIGN_IN_BUTTON: Record<Role, RegExp> = {
  staff: /^(Masuk sebagai Staf — Cabang Dago|Sign in as staff — Cabang Dago)$/,
  owner: /^(Masuk sebagai Pemilik|Sign in as Owner)$/,
};
const LANDING: Record<Role, string> = { staff: '/kasir', owner: '/dasbor' };

let lastAddress = 0;
/** A client address no other test uses: the server limits requests per address. */
function nextClientAddress(): string {
  lastAddress += 1;
  return `10.20.${Math.floor(lastAddress / 250)}.${(lastAddress % 250) + 1}`;
}

export const test = base.extend({
  // Playwright requires the destructured first argument, even when it is empty.
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ 'X-Forwarded-For': nextClientAddress() });
  },
});
export { expect };

export async function signInAs(page: Page, role: Role): Promise<void> {
  await page.goto('/masuk');
  await page.getByRole('button', { name: SIGN_IN_BUTTON[role] }).click();
  await page.waitForURL(`**${LANDING[role]}`);
}

/** A second visitor on another device: own cookies, own storage, own client address. */
export async function openSession(browser: Browser, role: Role): Promise<Page> {
  const context = await browser.newContext({
    extraHTTPHeaders: { 'X-Forwarded-For': nextClientAddress() },
  });
  const page = await context.newPage();
  await signInAs(page, role);
  return page;
}

/** Matches an amount as the application writes it: `Rp 25.000`, with any kind of space. */
export function rupiah(amount: number): RegExp {
  const digits = amount.toLocaleString('id-ID').replaceAll('.', '\\.');
  return new RegExp(`Rp\\s${digits}(?!\\.?\\d)`);
}

/**
 * Presses the cyan step button ("Bayar", "Selesaikan penjualan", "Transaksi baru"). The
 * button ignores activation for 300 ms after its label changes so that a double tap cannot
 * both open the payment and confirm it; a person is never that fast, a script is.
 */
export async function pressStep(page: Page, label: RegExp): Promise<void> {
  const button = page.getByRole('button', { name: label });
  await expect(button).toBeEnabled();
  await page.waitForTimeout(350);
  await button.click();
}

export type CatalogProduct = {
  id: string;
  sku: string;
  name: string;
  priceAmount: number;
  trackStock: boolean;
  stockOnHand: number | null;
};

/**
 * The catalogue as the sale screen loads it, read with the page's own session. Staff may
 * omit `branchId`; the owner must name a branch (api.md, `GET /api/v1/catalog`).
 */
export async function readCatalog(
  page: Page,
  branchId?: string,
): Promise<{
  branch: { id: string; code: string; name: string };
  tax: { enabled: boolean; ratePercent: number };
  products: CatalogProduct[];
}> {
  const query = branchId ? `?branchId=${branchId}` : '';
  const response = await page.request.get(`/api/v1/catalog${query}`);
  expect(response.status()).toBe(200);
  return response.json();
}

/** The branch the owner's Kasir opens at: the first one the chooser offers. */
export async function firstBranchId(owner: Page): Promise<string> {
  await owner.goto('/kasir');
  const href = await owner
    .getByRole('link', { name: /Cabang/ })
    .first()
    .getAttribute('href');
  const id = href?.split('cabang=')[1];
  expect(id).toBeTruthy();
  return id as string;
}

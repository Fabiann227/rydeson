import path from 'node:path';
import type { Browser, ConsoleMessage, Page } from '@playwright/test';
import { expect, signInAs, test } from './support';

/**
 * The frontend quality review of 04-ui-plan.md, run in the browser: every screen built so
 * far opened at the four planned widths in both languages, with a screenshot of each, and
 * three checks that only a rendered page can answer — no console error, no CSP violation, and
 * no horizontal scrolling of the page at 360 px.
 *
 * `/absensi` is in the list and the camera is never granted, so what the screenshots show is
 * the state a visitor who refuses the permission sees — the one FR-53 says must still work.
 *
 * Screenshots land in `test-results/` so they can be looked at; the assertions are what make
 * this a test rather than a gallery.
 */
const SHOTS = path.join(process.cwd(), 'test-results');
const WIDTHS = [360, 768, 1024, 1440] as const;

/**
 * One screen under review is a record, not an address: `/monitor-stok/hitungan/{id}` needs a
 * daily count that is still waiting for the owner.
 *
 * The seed writes one for Cabang Buah Batu and Cabang Antapani — except at the 00.00 WIB
 * reset, where the seed's own instant **is** the start of the business date and nothing can
 * be dated inside it yet (see the README's note on the empty business date). Rather than let
 * the review pass depend on the hour it runs at, it makes sure of the count itself, as Buah
 * Batu's staff account: `409 count_already_open` means the seed got there first, which is
 * just as good. Cabang Dago is deliberately untouched — `supply-and-count.spec.ts` submits
 * that branch's count and would meet its own refusal.
 */
async function ensurePendingCount(browser: Browser): Promise<void> {
  // The same origin the config starts the server on: the CSRF check compares `Origin` with
  // `APP_ORIGIN` and refuses anything else with 403.
  const origin = `http://localhost:${process.env.E2E_PORT ?? 4411}`;
  const context = await browser.newContext({
    baseURL: origin,
    extraHTTPHeaders: { 'X-Forwarded-For': '10.90.90.90' },
  });
  try {
    const signIn = await context.request.post('/api/v1/auth/sign-in', {
      headers: { Origin: origin },
      data: { signInName: 'staf.buahbatu@example.com', password: 'demo-buahbatu' },
    });
    expect(signIn.status()).toBe(200);

    const catalog = (await (await context.request.get('/api/v1/catalog')).json()) as {
      products: { id: string; trackStock: boolean; stockOnHand: number | null }[];
    };
    const tracked = catalog.products.filter(
      (product) => product.trackStock && (product.stockOnHand ?? 0) > 1,
    );
    expect(tracked.length).toBeGreaterThan(0);

    const submitted = await context.request.post('/api/v1/stock-counts', {
      headers: { Origin: origin },
      data: {
        id: crypto.randomUUID(),
        lines: tracked.slice(0, 3).map((product, index) => ({
          productId: product.id,
          // One line differs, so the count really is waiting for a decision.
          countedQuantity: index === 0 ? (product.stockOnHand ?? 1) - 1 : product.stockOnHand,
        })),
      },
    });
    expect([201, 409]).toContain(submitted.status());
  } finally {
    await context.close();
  }
}

type Screen = {
  name: string;
  /** A function for a screen whose address holds the id of a record the seed decides. */
  path: string | ((page: Page) => Promise<string>);
  role: 'staff' | 'owner' | 'anonymous';
  /** The not-found screen is reached by an address that is meant to answer 404. */
  expects404?: true;
};

/** The first `href` matching a pattern on a list page: how a detail screen finds its record. */
async function firstHref(page: Page, listPath: string, pattern: RegExp): Promise<string> {
  await page.goto(listPath);
  const hrefs = await page
    .locator('a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
  const found = hrefs.find((href) => pattern.test(href));
  if (!found) {
    throw new Error(`No link matching ${pattern} on ${listPath}`);
  }
  return found;
}

const SCREENS: Screen[] = [
  { name: 'beranda', path: '/', role: 'anonymous' },
  { name: 'masuk', path: '/masuk', role: 'anonymous' },
  { name: 'kasir', path: '/kasir', role: 'staff' },
  { name: 'riwayat', path: '/riwayat', role: 'staff' },
  { name: 'stok-harian', path: '/stok-harian', role: 'staff' },
  { name: 'pengeluaran', path: '/pengeluaran', role: 'staff' },
  { name: 'setor-kas', path: '/setor-kas', role: 'staff' },
  { name: 'absensi', path: '/absensi', role: 'staff' },
  { name: 'tidak-diizinkan', path: '/dasbor', role: 'staff' },
  { name: 'dasbor', path: '/dasbor', role: 'owner' },
  { name: 'laporan', path: '/laporan', role: 'owner' },
  { name: 'transaksi', path: '/transaksi', role: 'owner' },
  { name: 'produk', path: '/produk', role: 'owner' },
  { name: 'produk-baru', path: '/produk/baru', role: 'owner' },
  { name: 'produk-kategori', path: '/produk?tampilan=kategori', role: 'owner' },
  {
    name: 'produk-resep',
    path: async (page) => `${await firstHref(page, '/produk', /^\/produk\/[0-9a-f-]{36}$/)}/resep`,
    role: 'owner',
  },
  { name: 'bahan', path: '/bahan', role: 'owner' },
  { name: 'bahan-baru', path: '/bahan/baru', role: 'owner' },
  { name: 'monitor-stok', path: '/monitor-stok', role: 'owner' },
  { name: 'monitor-stok-bahan', path: '/monitor-stok/bahan', role: 'owner' },
  {
    name: 'monitor-stok-pusat',
    path: (page) => firstHref(page, '/monitor-stok/bahan', /^\/monitor-stok\/pusat\//),
    role: 'owner',
  },
  {
    name: 'hitungan-stok',
    path: (page) => firstHref(page, '/monitor-stok', /^\/monitor-stok\/hitungan\//),
    role: 'owner',
  },
  { name: 'distribusi-baru', path: '/distribusi/baru', role: 'owner' },
  { name: 'petty-cash', path: '/petty-cash', role: 'owner' },
  {
    name: 'petty-cash-cabang',
    path: (page) => firstHref(page, '/petty-cash', /^\/petty-cash\?cabang=/),
    role: 'owner',
  },
  { name: 'kelola-pengeluaran', path: '/kelola-pengeluaran', role: 'owner' },
  { name: 'setoran-kas', path: '/setoran-kas', role: 'owner' },
  {
    name: 'setoran-kas-putusan',
    path: (page) => firstHref(page, '/setoran-kas', /^\/setoran-kas\/[0-9a-f-]{36}$/),
    role: 'owner',
  },
  { name: 'kelola-cabang', path: '/kelola-cabang', role: 'owner' },
  { name: 'kelola-cabang-baru', path: '/kelola-cabang/baru', role: 'owner' },
  { name: 'catatan-karyawan', path: '/catatan-karyawan', role: 'owner' },
  { name: 'catatan-karyawan-belum', path: '/catatan-karyawan?status=unread', role: 'owner' },
  { name: 'absensi-karyawan', path: '/absensi-karyawan', role: 'owner' },
  {
    name: 'absensi-karyawan-cabang',
    path: (page) => firstHref(page, '/absensi-karyawan', /^\/absensi-karyawan\?cabang=/),
    role: 'owner',
  },
  { name: 'kelola-staff', path: '/kelola-staff', role: 'owner' },
  { name: 'kelola-staff-baru', path: '/kelola-staff/baru', role: 'owner' },
  // Slice 5's promo screens, and the staff claim screen. **They were never in this list.**
  // Slice 6 found that out: the sweep reads `SCREENS` and not the route registry, so a slice
  // that adds a screen has to add it here too, and slice 5 did not.
  { name: 'klaim-promo', path: '/klaim-promo', role: 'staff' },
  { name: 'promo', path: '/promo', role: 'owner' },
  { name: 'promo-baru', path: '/promo/baru', role: 'owner' },
  {
    name: 'promo-rincian',
    path: (page) => firstHref(page, '/promo', /^\/promo\/[0-9a-f-]{36}$/),
    role: 'owner',
  },
  // Slice 6.
  { name: 'kelola-data', path: '/kelola-data', role: 'owner' },
  { name: 'log-aktivitas', path: '/log-aktivitas', role: 'owner' },
  {
    name: 'log-aktivitas-cabang',
    path: (page) => firstHref(page, '/log-aktivitas', /^\/log-aktivitas\?cabang=/),
    role: 'owner',
  },
  { name: 'pengaturan', path: '/pengaturan', role: 'owner' },
  { name: 'pengaturan-pesan', path: '/pengaturan/pesan', role: 'owner' },
  { name: 'tidak-ditemukan', path: '/alamat-yang-tidak-ada', role: 'owner', expects404: true },
  { name: 'kasir-pilih-cabang', path: '/kasir', role: 'owner' },
];

/** Console errors and warnings the work must not produce, and every CSP refusal. */
function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message: ConsoleMessage) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      problems.push(`${message.type()}: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 400) {
      problems.push(`${response.status()}: ${response.url()}`);
    }
  });
  return problems;
}

async function switchTo(page: Page, locale: 'id' | 'en'): Promise<void> {
  if (locale === 'id') {
    return;
  }
  await page.goto('/masuk');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
}

test.beforeAll(async ({ browser }) => {
  await ensurePendingCount(browser);
});

for (const width of WIDTHS) {
  for (const locale of ['id', 'en'] as const) {
    test.describe(`every screen at ${width} px in ${locale}`, () => {
      test.use({ viewport: { width, height: width === 360 ? 740 : 900 } });

      test('renders, is free of console errors, and never scrolls sideways', async ({ page }) => {
        // One test opens every screen at one width in one language, so its budget grows with
        // the page set: 41 screens in slice 4, 49 in slice 6, against the 60-second default.
        test.setTimeout(360_000);
        const problems = watchConsole(page);
        await switchTo(page, locale);
        let signedInAs: string | null = null;

        for (const screen of SCREENS) {
          if (screen.role !== 'anonymous' && signedInAs !== screen.role) {
            if (signedInAs !== null) {
              await page.context().clearCookies({ name: 'pos_session' });
            }
            await signInAs(page, screen.role);
            signedInAs = screen.role;
          }
          const address = typeof screen.path === 'string' ? screen.path : await screen.path(page);
          await page.goto(address);
          await page.waitForLoadState('networkidle');
          if (screen.expects404) {
            // The address is meant not to exist: its 404 is the state under review.
            problems.length = 0;
          }

          // One h1 per page, and it is not empty.
          await expect(page.locator('h1')).toHaveCount(1);
          await expect(page.locator('h1')).not.toHaveText('');

          const overflow = await page.evaluate(() => ({
            scrollWidth: document.documentElement.scrollWidth,
            clientWidth: document.documentElement.clientWidth,
          }));
          expect(
            overflow.scrollWidth,
            `${screen.name} scrolls sideways at ${width} px`,
          ).toBeLessThanOrEqual(overflow.clientWidth + 1);

          await page.screenshot({
            path: path.join(SHOTS, `${screen.name}-${locale}-${width}.png`),
            fullPage: screen.name !== 'kasir',
          });
        }

        expect(problems, problems.join('\n')).toEqual([]);
      });
    });
  }
}

test.describe('text contrast on the sale screen at 1024 px', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('the search placeholder meets WCAG 1.4.3 against its field (NFR-5)', async ({ page }) => {
    await signInAs(page, 'staff');

    const measured = await page.evaluate(() => {
      const field = document.querySelector('input[type="search"]');
      if (!field) {
        return null;
      }
      // Paint the colour on a 1 px canvas and read the pixel back. Reading `fillStyle` instead
      // would be wrong: this browser hands `color(srgb ...)` and `oklab(...)` back unchanged,
      // with components in 0-1 rather than bytes, and `--pos-ground` is a `color-mix()`.
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const brush = canvas.getContext('2d')!;
      const srgb = (colour: string): number[] => {
        brush.clearRect(0, 0, 1, 1);
        brush.fillStyle = 'rgba(0, 0, 0, 0)';
        brush.fillStyle = colour;
        brush.fillRect(0, 0, 1, 1);
        const [red, green, blue, alpha] = brush.getImageData(0, 0, 1, 1).data;
        return [red, green, blue, alpha / 255];
      };
      // The placeholder's own alpha composited over the field, as a reader sees it.
      const over = (text: number[], ground: number[]) =>
        [0, 1, 2].map((index) => text[index] * text[3] + ground[index] * (1 - text[3]));
      const luminance = (rgb: number[]) => {
        const channel = (value: number) => {
          const part = value / 255;
          return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
      };
      // The field itself is transparent; the ground is the first painted ancestor.
      let painted: Element | null = field;
      let ground = [255, 255, 255, 1];
      while (painted) {
        const candidate = srgb(getComputedStyle(painted).backgroundColor);
        if (candidate[3] > 0) {
          ground = candidate;
          break;
        }
        painted = painted.parentElement;
      }
      const text = over(srgb(getComputedStyle(field, '::placeholder').color), ground);
      const [lighter, darker] = [luminance(text), luminance(ground)].sort((a, b) => b - a);
      return {
        ratio: (lighter + 0.05) / (darker + 0.05),
        fontSize: parseFloat(getComputedStyle(field).fontSize),
      };
    });

    expect(measured).not.toBeNull();
    expect(measured!.fontSize).toBeLessThan(24);
    expect(measured!.ratio).toBeGreaterThanOrEqual(4.5);
  });
});

test.describe('Kasir keyboard operation at 1024 px', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('the focus order follows the reading order and the board is one tab stop', async ({
    page,
  }) => {
    await signInAs(page, 'staff');
    const order: string[] = [];
    for (let step = 0; step < 26; step += 1) {
      await page.keyboard.press('Tab');
      order.push(
        await page.evaluate(() => {
          const active = document.activeElement as HTMLElement | null;
          if (!active) {
            return 'none';
          }
          const label =
            active.getAttribute('aria-label') ??
            active.textContent?.trim().slice(0, 28) ??
            active.tagName;
          return `${active.tagName}:${label}`;
        }),
      );
    }
    console.log(`focus order on /kasir: ${JSON.stringify(order, null, 2)}`);

    // The skip link is first and the board is reached as a single stop.
    expect(order[0]).toContain('Lewati ke pesanan');
    expect(order.some((entry) => entry.includes('Cari produk'))).toBe(true);
    const boardStops = order.filter((entry) => entry.includes(', Rp')).length;
    expect(boardStops).toBe(1);
  });
});

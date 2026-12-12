import { expect, pressStep, readCatalog, signInAs, test } from './support';

/**
 * Regression tests for two layout defects found in QA (06-qa-report.md, D-2 and D-3). They
 * need a rendered page: both are about which CSS rule wins at a given width.
 */
test.describe('sale screen narrower than 768 px with a mouse (narrow window, 200% zoom)', () => {
  test.use({ viewport: { width: 640, height: 360 } });

  test('the F9 hint does not sit on top of the step button label', async ({ page }) => {
    await signInAs(page, 'staff');
    const [product] = (await readCatalog(page)).products;
    await page.getByRole('button', { name: new RegExp(`^${product.name}, Rp`) }).click();
    await pressStep(page, /^Bayar/);

    const step = page.getByRole('button', { name: /^Selesaikan/ });
    await expect(step).toBeVisible();
    await expect(step.locator('kbd')).toBeHidden();
  });
});

test('the F9 hint is shown on the step button from 768 px with a mouse', async ({ page }) => {
  await signInAs(page, 'staff');

  await expect(page.getByRole('button', { name: /^Bayar/ }).locator('kbd')).toBeVisible();
});

test.describe('stand-alone text links on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('every control of the counter band is a 48 px target (NFR-5)', async ({ page }) => {
    await signInAs(page, 'staff');

    const band = page.locator('header.pos-shop-band');
    const controls = band.getByRole('link').or(band.getByRole('button'));
    const sizes: { name: string; width: number; height: number }[] = [];
    for (const control of await controls.all()) {
      const box = await control.boundingBox();
      if (!box) continue;
      sizes.push({
        name: (await control.getAttribute('aria-label')) ?? (await control.innerText()),
        width: box.width,
        height: box.height,
      });
    }

    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.filter((size) => size.width < 48 || size.height < 48)).toEqual([]);
  });

  test('every control of the office bar is a 44 px target (NFR-5)', async ({ page }) => {
    await signInAs(page, 'owner');

    const bar = page.locator('header').first();
    const controls = bar.getByRole('link').or(bar.getByRole('button'));
    const sizes: { name: string; width: number; height: number }[] = [];
    for (const control of await controls.all()) {
      const box = await control.boundingBox();
      if (!box) continue;
      sizes.push({
        name: (await control.getAttribute('aria-label')) ?? (await control.innerText()),
        width: box.width,
        height: box.height,
      });
    }

    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.filter((size) => size.width < 44 || size.height < 44)).toEqual([]);
  });

  test('the link from the dashboard to the report is at least 44 px tall', async ({ page }) => {
    await signInAs(page, 'owner');

    const box = await page.getByRole('link', { name: 'Buka laporan' }).boundingBox();

    expect(box?.height).toBeGreaterThanOrEqual(44);
  });

  test('the way back from an unknown address is at least 44 px tall', async ({ page }) => {
    await signInAs(page, 'staff');
    await page.goto('/alamat-yang-tidak-ada');

    const box = await page.getByRole('link', { name: 'Kembali ke Kasir' }).boundingBox();

    expect(box?.height).toBeGreaterThanOrEqual(44);
  });
});

/**
 * The Etalase restyle's ledgers use `table-layout: fixed` so their prose cells wrap instead of
 * pushing the page sideways. Fixed layout divides whatever width it is handed, so without a
 * floor under the table the columns shrank until the headings ran into one another: at 360 px
 * the activity log clipped 104 cells and the message outbox 215, with `WAKTU` touching `AKUN`
 * and `CATATAN TERKAIT` cut off at the sheet's edge. Nothing failed — the page still did not
 * scroll sideways, which is all the screen sweep asserts, and a screenshot is the only place
 * it showed. Found by looking, 2026-12-11.
 */
test.describe('the fixed ledgers on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  for (const path of ['/log-aktivitas', '/pengaturan/pesan']) {
    test(`${path} clips no cell, and scrolls inside its region rather than the page`, async ({
      page,
    }) => {
      await signInAs(page, 'owner');
      await page.goto(path);

      const seen = await page.evaluate(() => {
        const cells = Array.from(
          document.querySelectorAll('.data-table-fixed th, .data-table-fixed td'),
        );
        const region = document.querySelector('[role="region"][aria-label]');
        return {
          cells: cells.length,
          clipped: cells
            .filter((cell) => cell.scrollWidth > cell.clientWidth + 1)
            .map((cell) => `${cell.tagName} "${(cell.textContent ?? '').trim().slice(0, 24)}"`)
            .slice(0, 5),
          regionScrolls: region ? region.scrollWidth > region.clientWidth : null,
          pageScrollsSideways:
            document.documentElement.scrollWidth > document.documentElement.clientWidth,
        };
      });

      expect(seen.cells).toBeGreaterThan(0);
      expect(seen.clipped).toEqual([]);
      expect(seen.regionScrolls).toBe(true);
      expect(seen.pageScrollsSideways).toBe(false);
    });
  }
});

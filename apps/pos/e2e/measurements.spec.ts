import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, readCatalog, signInAs, test, type CatalogProduct } from './support';

/**
 * The three figures 04-ui-plan.md says it is not entitled to assume (sections 10.3, 13.2.12
 * and 19.3), measured in the browser against the production build and written to
 * `test-results/measurements.json` so the numbers in the hand-back are reproducible.
 */
const OUTPUT = path.join(process.cwd(), 'test-results', 'measurements.json');
const measurements: Record<string, unknown> = {};

function record(key: string, value: unknown): void {
  measurements[key] = value;
  writeFileSync(OUTPUT, `${JSON.stringify(measurements, null, 2)}\n`, 'utf8');
  console.log(`${key}: ${JSON.stringify(value)}`);
}

function cell(product: CatalogProduct): RegExp {
  return new RegExp(`^${product.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, Rp`);
}

test.describe('Kasir fits a tablet at 1024 x 768 (plan 13.2.12)', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('counts the order lines that fit before the slip scrolls', async ({ page }) => {
    await signInAs(page, 'staff');
    const catalog = await readCatalog(page);
    const products = catalog.products.slice(0, 8);
    for (const product of products) {
      await page.getByRole('button', { name: cell(product) }).click();
    }

    const fit = await page.evaluate(() => {
      const list = document.querySelector('.kasir-slip ul[aria-label]');
      const scroller = list?.parentElement as HTMLElement | null;
      const items = Array.from(list?.children ?? []) as HTMLElement[];
      if (!scroller) {
        return null;
      }
      const box = scroller.getBoundingClientRect();
      const visible = items.filter((item) => {
        const line = item.getBoundingClientRect();
        return line.top >= box.top - 1 && line.bottom <= box.bottom + 1;
      }).length;
      const block = document.querySelector('.kasir-foot') as HTMLElement | null;
      const blockBox = block?.getBoundingClientRect();
      return {
        lineCount: items.length,
        linesFullyVisible: visible,
        paneHeightPx: Math.round(box.height),
        contentHeightPx: scroller.scrollHeight,
        scrolls: scroller.scrollHeight > scroller.clientHeight + 1,
        firstLineHeightPx: items[0] ? Math.round(items[0].getBoundingClientRect().height) : null,
        payBlockVisible: Boolean(
          blockBox && blockBox.bottom <= window.innerHeight + 1 && blockBox.height > 0,
        ),
        payButtonVisible: (() => {
          const step = document.querySelector('[data-step]');
          if (!step) {
            return false;
          }
          const stepBox = step.getBoundingClientRect();
          return stepBox.height > 0 && stepBox.bottom <= window.innerHeight + 1;
        })(),
        documentScrolls: document.documentElement.scrollHeight > window.innerHeight + 1,
      };
    });

    record('kasirFitAt1024x768', fit);
    expect(fit?.payBlockVisible).toBe(true);
    expect(fit?.documentScrolls).toBe(false);
  });

  test('brings the line just added into view when more lines than fit are in the order', async ({
    page,
  }) => {
    await signInAs(page, 'staff');
    const catalog = await readCatalog(page);
    const products = catalog.products.slice(0, 8);
    for (const product of products) {
      await page.getByRole('button', { name: cell(product) }).click();
    }

    const last = products[products.length - 1];
    const line = page.locator('.kasir-slip li').filter({ hasText: last.name });
    await expect(line).toBeInViewport({ ratio: 0.9 });
  });
});

/** A mid-range phone profile: 4× CPU throttling over simulated 4G, as NFR-1 states. */
async function emulateMidRangePhone(page: import('@playwright/test').Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
    connectionType: 'cellular4g',
  });
}

const LCP_SCRIPT = `
  window.__lcp = null;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const candidate = entry;
      window.__lcp = {
        startTime: Math.round(candidate.startTime),
        size: candidate.size,
        tag: candidate.element ? candidate.element.tagName : null,
        id: candidate.element ? candidate.element.id : null,
        className: candidate.element ? String(candidate.element.className).slice(0, 80) : null,
        text: candidate.element ? (candidate.element.textContent || '').trim().slice(0, 60) : null,
        url: candidate.url || null,
      };
    }
  }).observe({ type: 'largest-contentful-paint', buffered: true });
`;

for (const width of [360, 1024] as const) {
  test.describe(`Kasir's largest contentful paint at ${width} px (plan 10.3)`, () => {
    test.use({ viewport: { width, height: width === 360 ? 740 : 768 } });

    test('names the element the browser chose and its time', async ({ page }) => {
      await signInAs(page, 'staff');
      await emulateMidRangePhone(page);
      await page.addInitScript(LCP_SCRIPT);
      await page.goto('/kasir');
      await page.waitForLoadState('networkidle');
      // LCP is only final once the page is backgrounded or interacted with.
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      await page.waitForTimeout(500);

      const lcp = await page.evaluate(() => (window as unknown as { __lcp: unknown }).__lcp);
      const transfer = await page.evaluate(() => {
        const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        const images = resources.filter((entry) => entry.initiatorType === 'img');
        const navigation = performance.getEntriesByType(
          'navigation',
        )[0] as PerformanceNavigationTiming;
        const sum = (list: PerformanceResourceTiming[]) =>
          list.reduce((total, entry) => total + (entry.transferSize || entry.encodedBodySize), 0);
        return {
          documentBytes: navigation.transferSize || navigation.encodedBodySize,
          resourceCount: resources.length,
          resourceBytes: sum(resources),
          imageCount: images.length,
          imageBytes: sum(images),
          totalBytes: (navigation.transferSize || navigation.encodedBodySize) + sum(resources),
        };
      });

      record(`kasirLcpAt${width}`, lcp);
      record(`kasirTransferAt${width}`, transfer);
      expect(lcp).not.toBeNull();
    });
  });
}

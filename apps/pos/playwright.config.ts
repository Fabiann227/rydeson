import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests run against the production build (`npm run build` first), started here
 * on its own port with a disposable database that the boot sequence seeds from scratch.
 * The hourly reset timer is off so a run that crosses the hour keeps its data.
 */
const port = Number(process.env.E2E_PORT ?? 4411);
const origin = `http://localhost:${port}`;

export default defineConfig({
  testDir: './e2e',
  // `test-results/` itself holds earlier review screenshots; Playwright empties its output folder.
  outputDir: './test-results/e2e',
  // One database is shared by the whole run, and the journeys change stock and sales.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: 'list',
  timeout: 60_000,
  use: {
    baseURL: origin,
    // The installed Chrome, so no browser download is needed.
    channel: 'chrome',
    viewport: { width: 1024, height: 768 },
    locale: 'id-ID',
    // The device's zone must not matter (FR-20), so the tests do not run in WIB.
    timezoneId: 'America/New_York',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/start.mjs',
    url: `${origin}/api/v1/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NODE_ENV: 'production',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      APP_ORIGIN: origin,
      // For this run only; never written anywhere.
      SESSION_SECRET: randomBytes(32).toString('hex'),
      DATABASE_PATH: path.join(tmpdir(), `takar-pos-e2e-${port}.db`),
      // Each test sends its own X-Forwarded-For, so rate limits never couple two tests.
      TRUSTED_PROXY_HOPS: '1',
      RESET_SCHEDULE_ENABLED: 'false',
      LOG_LEVEL: 'warn',
    },
  },
});

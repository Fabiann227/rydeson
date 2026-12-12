import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  BRANCH_A,
  call,
  setupTestDatabase,
  signInAsStaffA,
  STAFF_A,
  TEST_NOW,
  type TestDatabase,
} from '@/test/helpers';
import { POST as signIn } from './auth/sign-in/route';
import { GET as catalog } from './catalog/route';

/**
 * FR-3: a session ends after 4 hours without activity. The limit is the seal's own
 * lifetime, which iron-session measures on the system clock, so these tests move the
 * system clock and the application clock together.
 */
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

let database: TestDatabase;

function moveTimeTo(now: Date): void {
  vi.setSystemTime(now);
  database.clock.set(now);
}

beforeAll(async () => {
  database = await setupTestDatabase();
});

afterEach(() => {
  vi.useRealTimers();
  database.clock.set(TEST_NOW);
});

afterAll(() => {
  database.cleanup();
});

describe('session inactivity (FR-3)', () => {
  it('accepts a session left idle for just under 4 hours', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: TEST_NOW });
    const cookie = await signInAsStaffA();
    moveTimeTo(new Date(TEST_NOW.getTime() + 4 * HOUR_MS - 5 * MINUTE_MS));

    const response = await call(catalog, 'GET', { cookie, query: `branchId=${BRANCH_A.id}` });

    expect(response.status).toBe(200);
  });

  it('refuses a session left idle for more than 4 hours', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: TEST_NOW });
    const cookie = await signInAsStaffA();
    moveTimeTo(new Date(TEST_NOW.getTime() + 4 * HOUR_MS + 5 * MINUTE_MS));

    const response = await call<{ error: { code: string } }>(catalog, 'GET', {
      cookie,
      query: `branchId=${BRANCH_A.id}`,
    });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('unauthenticated');
  });

  it('keeps a session alive past 4 hours when it was used in between', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: TEST_NOW });
    const cookie = await signInAsStaffA();
    moveTimeTo(new Date(TEST_NOW.getTime() + 3 * HOUR_MS));
    const used = await call(catalog, 'GET', { cookie, query: `branchId=${BRANCH_A.id}` });
    const refreshedCookie = used.headers.getSetCookie()[0].split(';')[0];
    moveTimeTo(new Date(TEST_NOW.getTime() + 6 * HOUR_MS));

    const response = await call(catalog, 'GET', {
      cookie: refreshedCookie,
      query: `branchId=${BRANCH_A.id}`,
    });

    expect(response.status).toBe(200);
  });

  it('tells the browser to drop the cookie after 4 hours', async () => {
    const response = await call(signIn, 'POST', {
      body: { signInName: STAFF_A.signInName, password: STAFF_A.password },
      clientAddress: '198.51.100.77',
    });
    const maxAge = Number(/Max-Age=(\d+)/i.exec(response.headers.getSetCookie()[0])?.[1]);

    expect(maxAge).toBeGreaterThan(4 * 3600 - 120);
    expect(maxAge).toBeLessThanOrEqual(4 * 3600);
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DomainError } from '@/domain/errors';

/**
 * What a full window looks like when the limiter was created by another copy of the
 * library (Next.js bundles pages and route handlers separately): the same fields, but not
 * an instance of the `RateLimiterRes` this module could import.
 */
const foreignRejection = { msBeforeNext: 41_200, remainingPoints: 0, consumedPoints: 301 };
const consume = vi.hoisted(() => vi.fn<(key: string) => Promise<unknown>>());

vi.mock('rate-limiter-flexible', () => ({
  RateLimiterMemory: class {
    consume = consume;
  },
}));

const { consumeGlobalSignInLimit, consumeRateLimit, resetRateLimitsForTests } =
  await import('./rate-limit');

async function capture(action: () => Promise<void>): Promise<unknown> {
  try {
    await action();
  } catch (error) {
    return error;
  }
  throw new Error('Expected a rejection, but the call succeeded');
}

beforeEach(() => {
  resetRateLimitsForTests();
  consume.mockReset();
});

describe('a full window reported by another copy of the limiter library (security review L-1)', () => {
  it('becomes rate_limited with the wait rounded up to whole seconds', async () => {
    consume.mockRejectedValue(foreignRejection);

    const error = await capture(() => consumeRateLimit('reads', '203.0.113.10'));

    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({
      code: 'rate_limited',
      details: { kind: 'rate_limit', bucket: 'reads', retryAfterSeconds: 42 },
    });
  });

  it('becomes rate_limited for the shared sign-in limit too', async () => {
    consume.mockRejectedValue(foreignRejection);

    const error = await capture(() => consumeGlobalSignInLimit());

    expect(error).toMatchObject({
      code: 'rate_limited',
      details: { kind: 'rate_limit', bucket: 'signin', retryAfterSeconds: 42 },
    });
  });

  it('passes on a fault of the limiter itself unchanged', async () => {
    const fault = new Error('limiter store is broken');
    consume.mockRejectedValue(fault);

    const error = await capture(() => consumeRateLimit('reads', '203.0.113.10'));

    expect(error).toBe(fault);
  });

  it('lets an attempt within the limit through', async () => {
    consume.mockResolvedValue({ msBeforeNext: 60_000, remainingPoints: 299 });

    await expect(consumeRateLimit('reads', '203.0.113.10')).resolves.toBeUndefined();
  });
});

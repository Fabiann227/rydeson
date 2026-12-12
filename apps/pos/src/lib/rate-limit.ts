import 'server-only';
import { RateLimiterMemory } from 'rate-limiter-flexible';
import { DomainError, RATE_LIMIT_BUCKETS, type RateLimitBucket } from '@/domain/errors';
import { processSingleton } from './globals';

/**
 * Per-client limits in fixed 60-second windows (FR-34; `reads` added by the architecture
 * to protect the CPU). State is in memory, which is correct for exactly one instance.
 */
export const RATE_LIMITS: Record<RateLimitBucket, number> = {
  signin: 10,
  sales: 20,
  changes: 30,
  reads: 300,
};
/**
 * Sign-in attempts a minute from all clients together. Each attempt costs one password
 * hash on the server's only thread, so many addresses at their own limit must not add up.
 */
export const GLOBAL_SIGN_IN_LIMIT = 60;
const GLOBAL_SIGN_IN_KEY = 'all-clients';
const WINDOW_SECONDS = 60;

type Limiters = Record<RateLimitBucket, RateLimiterMemory> & { globalSignIn: RateLimiterMemory };
const limitersSingleton = processSingleton<Limiters>('rateLimiters');

function createLimiters(): Limiters {
  const entries = RATE_LIMIT_BUCKETS.map((bucket) => [
    bucket,
    new RateLimiterMemory({
      keyPrefix: bucket,
      points: RATE_LIMITS[bucket],
      duration: WINDOW_SECONDS,
    }),
  ]);
  return {
    ...(Object.fromEntries(entries) as Record<RateLimitBucket, RateLimiterMemory>),
    globalSignIn: new RateLimiterMemory({
      keyPrefix: 'signin-global',
      points: GLOBAL_SIGN_IN_LIMIT,
      duration: WINDOW_SECONDS,
    }),
  };
}

function getLimiters(): Limiters {
  let limiters = limitersSingleton.get();
  if (!limiters) {
    limiters = createLimiters();
    limitersSingleton.set(limiters);
  }
  return limiters;
}

/**
 * The limiter rejects with its result object when the window is full. It is recognised by
 * shape, not with `instanceof`: the limiters are process-wide, but Next.js bundles pages
 * and route handlers separately, so the object may come from another copy of the library
 * than the one this module imported.
 */
function millisecondsBeforeNext(rejection: unknown): number | null {
  const candidate = (rejection as { msBeforeNext?: unknown } | null)?.msBeforeNext;
  return typeof candidate === 'number' ? candidate : null;
}

async function consume(
  limiter: RateLimiterMemory,
  key: string,
  bucket: RateLimitBucket,
): Promise<void> {
  try {
    await limiter.consume(key);
  } catch (rejection) {
    const waitMs = millisecondsBeforeNext(rejection);
    if (waitMs === null) {
      throw rejection;
    }
    throw new DomainError('rate_limited', {
      details: {
        kind: 'rate_limit',
        bucket,
        retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
      },
    });
  }
}

/** Counts one attempt. Throws `rate_limited` with the wait time when the window is full. */
export async function consumeRateLimit(bucket: RateLimitBucket, clientKey: string): Promise<void> {
  await consume(getLimiters()[bucket], clientKey, bucket);
}

/**
 * Counts one sign-in attempt against the limit shared by every client. Called before any
 * password hashing; throws `rate_limited` (as a sign-in limit) when the window is full.
 */
export async function consumeGlobalSignInLimit(): Promise<void> {
  await consume(getLimiters().globalSignIn, GLOBAL_SIGN_IN_KEY, 'signin');
}

/** Tests start each case with empty windows. */
export function resetRateLimitsForTests(): void {
  limitersSingleton.set(undefined);
}

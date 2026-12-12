import { describe, expect, it } from 'vitest';
import {
  isPromoClaimable,
  isPromoEditable,
  MAX_PROMO_AMOUNT,
  promoDiscount,
  promoStatus,
  type Promo,
} from './promo';

/**
 * FR-55, FR-56, FR-7 as pure rules, each refusal reason **at its boundary**: the day before a
 * promo starts and the day it starts, the day it ends and the day after, the last claim and
 * the one after it. The server and the screen share these functions, so a boundary that moves
 * here moves in both.
 */
const TODAY = '2026-11-25';
const BRANCH = 'branch-dago';

const promo = (overrides: Partial<Promo> = {}): Promo => ({
  isActive: true,
  startsOn: '2026-11-20',
  endsOn: '2026-11-30',
  maxClaims: 100,
  branchIds: [BRANCH, 'branch-buah-batu'],
  ...overrides,
});

describe('promoDiscount (FR-12)', () => {
  it('takes a whole percentage of the subtotal', () => {
    expect(promoDiscount({ type: 'percent', value: 15 }, 53_000)).toBe(7_950);
  });

  it('rounds a percentage half up, as every other money rule does', () => {
    expect(promoDiscount({ type: 'percent', value: 15 }, 53_001)).toBe(7_950);
    expect(promoDiscount({ type: 'percent', value: 15 }, 53_010)).toBe(7_952);
  });

  it('takes a rupiah amount as it stands', () => {
    expect(promoDiscount({ type: 'amount', value: 5_000 }, 53_000)).toBe(5_000);
  });

  it('never gives away more than the subtotal', () => {
    expect(promoDiscount({ type: 'amount', value: 5_000 }, 3_000)).toBe(3_000);
    expect(promoDiscount({ type: 'amount', value: MAX_PROMO_AMOUNT }, 1)).toBe(1);
    expect(promoDiscount({ type: 'percent', value: 100 }, 18_000)).toBe(18_000);
  });

  it('gives nothing away on an empty order', () => {
    expect(promoDiscount({ type: 'amount', value: 5_000 }, 0)).toBe(0);
  });
});

describe('isPromoClaimable (FR-56)', () => {
  it('admits a claim inside the period, at a listed branch, below the maximum', () => {
    expect(isPromoClaimable(promo(), BRANCH, TODAY, 99)).toEqual({ ok: true });
  });

  it('names `inactive` for a deactivated promo, whatever else is true', () => {
    expect(isPromoClaimable(promo({ isActive: false }), BRANCH, TODAY, 0)).toEqual({
      ok: false,
      reason: 'inactive',
    });
  });

  it('names `outside_period` on the day before the promo starts, and admits the first day', () => {
    const subject = promo({ startsOn: '2026-11-25', endsOn: '2026-11-25' });

    expect(isPromoClaimable(subject, BRANCH, '2026-11-24', 0)).toEqual({
      ok: false,
      reason: 'outside_period',
    });
    expect(isPromoClaimable(subject, BRANCH, '2026-11-25', 0)).toEqual({ ok: true });
  });

  it('admits the last day and names `outside_period` on the day after', () => {
    const subject = promo({ startsOn: '2026-11-20', endsOn: '2026-11-25' });

    expect(isPromoClaimable(subject, BRANCH, '2026-11-25', 0)).toEqual({ ok: true });
    expect(isPromoClaimable(subject, BRANCH, '2026-11-26', 0)).toEqual({
      ok: false,
      reason: 'outside_period',
    });
  });

  it('names `other_branch` for a branch the promo does not list', () => {
    expect(isPromoClaimable(promo(), 'branch-antapani', TODAY, 0)).toEqual({
      ok: false,
      reason: 'other_branch',
    });
  });

  it('admits the last claim and names `limit_reached` for the one after it', () => {
    const subject = promo({ maxClaims: 3 });

    expect(isPromoClaimable(subject, BRANCH, TODAY, 2)).toEqual({ ok: true });
    expect(isPromoClaimable(subject, BRANCH, TODAY, 3)).toEqual({
      ok: false,
      reason: 'limit_reached',
    });
  });

  it('still names `limit_reached` if the count has somehow passed the maximum', () => {
    expect(isPromoClaimable(promo({ maxClaims: 3 }), BRANCH, TODAY, 4)).toEqual({
      ok: false,
      reason: 'limit_reached',
    });
  });

  it('names the deactivation before the period and the branch, so the owner reason wins', () => {
    const subject = promo({ isActive: false, startsOn: '2020-01-01', endsOn: '2020-01-02' });

    expect(isPromoClaimable(subject, 'branch-antapani', TODAY, 999)).toEqual({
      ok: false,
      reason: 'inactive',
    });
  });
});

describe('promoStatus (plan 13.25)', () => {
  const base = { isActive: true, startsOn: '2026-11-20', endsOn: '2026-11-30', maxClaims: 10 };

  it.each([
    [{ ...base, isActive: false }, 0, 'inactive'],
    [base, 10, 'limit_reached'],
    [{ ...base, startsOn: '2026-11-26' }, 0, 'not_started'],
    [base, 3, 'running'],
    [{ ...base, endsOn: '2026-11-24' }, 3, 'finished'],
  ] as const)('reads %o with %i claims as %s', (subject, claims, expected) => {
    expect(promoStatus(subject, TODAY, claims)).toBe(expected);
  });

  it('calls a deactivated promo that also filled up inactive, because that is what was done', () => {
    expect(promoStatus({ ...base, isActive: false }, TODAY, 10)).toBe('inactive');
  });
});

describe('isPromoEditable (FR-55)', () => {
  it('allows an edit while the promo has no claim', () => {
    expect(isPromoEditable(0)).toBe(true);
  });

  it('refuses an edit from the first claim onwards', () => {
    expect(isPromoEditable(1)).toBe(false);
    expect(isPromoEditable(9_999)).toBe(false);
  });
});

import { percentOf, type Rupiah } from './money';
import type { BusinessDate } from './time';

/**
 * The promo rules as pure functions (FR-55, FR-56, FR-7, architecture section 9).
 *
 * Slice 1 wrote the rule type and `promoDiscount` so `calculateSale` had its final shape
 * before promos existed. Slice 5 adds the claim decision, the status word and the limits the
 * request schema and the database CHECK both measure. Nothing here does I/O: the caption,
 * which needs the message catalogue, lives in `features/promos/caption.ts`.
 */
export const PROMO_RULE_TYPES = ['percent', 'amount'] as const;
export type PromoRuleType = (typeof PROMO_RULE_TYPES)[number];

export type PromoRule = { type: 'percent'; value: number } | { type: 'amount'; value: Rupiah };

/* -------------------------------------------------------------------------- */
/* Limits (FR-55). The same numbers are CHECKs on `promos` in the schema.     */
/* -------------------------------------------------------------------------- */

export const MIN_PROMO_NAME_LENGTH = 2;
export const MAX_PROMO_NAME_LENGTH = 60;
export const MIN_PROMO_TERMS_LENGTH = 10;
export const MAX_PROMO_TERMS_LENGTH = 500;
export const MIN_PROMO_PERCENT = 1;
export const MAX_PROMO_PERCENT = 100;
export const MIN_PROMO_AMOUNT = 1;
export const MAX_PROMO_AMOUNT = 10_000_000;
export const MIN_PROMO_CLAIMS = 1;
export const MAX_PROMO_CLAIMS = 9_999;

/** FR-12: the promo's discount, never more than the subtotal. */
export function promoDiscount(rule: PromoRule, subtotalAmount: Rupiah): Rupiah {
  const raw = rule.type === 'percent' ? percentOf(subtotalAmount, rule.value) : rule.value;
  return Math.min(raw, subtotalAmount);
}

/**
 * What the claim decision needs to know about a promo. Deliberately smaller than the stored
 * row: a pure function that only reads these four fields cannot be made to depend on, say,
 * who created the promo.
 */
export type Promo = {
  isActive: boolean;
  startsOn: BusinessDate;
  endsOn: BusinessDate;
  maxClaims: number;
  /** The branches the promo applies to (FR-55). Never empty. */
  branchIds: readonly string[];
};

/**
 * The four reasons a claim is refused, named exactly as architecture section 9 names them.
 * `outside_period` covers both ends of the period: a promo that has not started and one that
 * has finished are the same answer to the same question, and the message states the period
 * rather than guessing which end was missed.
 */
export const PROMO_REFUSAL_REASONS = [
  'inactive',
  'outside_period',
  'other_branch',
  'limit_reached',
] as const;
export type PromoRefusalReason = (typeof PROMO_REFUSAL_REASONS)[number];

export type PromoClaimDecision = { ok: true } | { ok: false; reason: PromoRefusalReason };

/**
 * FR-56: may this branch claim this promo on this business date, given how many claims it
 * already carries? The order of the checks is the order the reasons are worth hearing: a
 * deactivated promo is deactivated whatever the date, and a promo that is not for this branch
 * is not for this branch however many claims are left.
 *
 * `claims` is the count read inside the same transaction as the insert; the guarded insert in
 * `features/promos/repository.ts` is what makes the limit hold under concurrency, and this
 * function is what gives the refusal its name.
 */
export function isPromoClaimable(
  promo: Promo,
  branchId: string,
  today: BusinessDate,
  claims: number,
): PromoClaimDecision {
  if (!promo.isActive) {
    return { ok: false, reason: 'inactive' };
  }
  if (today < promo.startsOn || today > promo.endsOn) {
    return { ok: false, reason: 'outside_period' };
  }
  if (!promo.branchIds.includes(branchId)) {
    return { ok: false, reason: 'other_branch' };
  }
  if (claims >= promo.maxClaims) {
    return { ok: false, reason: 'limit_reached' };
  }
  return { ok: true };
}

/**
 * The status word the owner's table shows (04-ui-plan.md 13.25): all words, never a colour
 * alone. `inactive` wins over everything else because it is what the owner did, and
 * `limit_reached` over the period because it is why nothing more will happen.
 */
export const PROMO_STATUSES = [
  'inactive',
  'limit_reached',
  'not_started',
  'running',
  'finished',
] as const;
export type PromoStatus = (typeof PROMO_STATUSES)[number];

export function promoStatus(
  promo: Pick<Promo, 'isActive' | 'startsOn' | 'endsOn' | 'maxClaims'>,
  today: BusinessDate,
  claims: number,
): PromoStatus {
  if (!promo.isActive) {
    return 'inactive';
  }
  if (claims >= promo.maxClaims) {
    return 'limit_reached';
  }
  if (today < promo.startsOn) {
    return 'not_started';
  }
  return today > promo.endsOn ? 'finished' : 'running';
}

/** FR-55: a promo with at least one claim is frozen; only deactivation is still open. */
export function isPromoEditable(claims: number): boolean {
  return claims === 0;
}

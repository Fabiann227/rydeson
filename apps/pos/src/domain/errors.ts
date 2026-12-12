import type { PromoRefusalReason } from './promo';

/** The fourteen capped areas of architecture 10.3. One `visitor_counters` row each. */
export const COUNTER_AREAS = [
  'sales',
  'stock_entries',
  'products',
  'categories',
  'branches',
  'staff_accounts',
  'expenses',
  'deposits',
  'attendance',
  'notes',
  'promos',
  'promo_claims',
  'supply_items',
  'stock_counts',
] as const;
export type CounterArea = (typeof COUNTER_AREAS)[number];

/** `429 <area>_cap_reached`, one code per area, derived so a new area needs no new rule. */
export const CAP_ERROR_CODES = COUNTER_AREAS.map((area) => `${area}_cap_reached` as const);
export type CapErrorCode = (typeof CAP_ERROR_CODES)[number];

export function capErrorCode(area: CounterArea): CapErrorCode {
  return `${area}_cap_reached`;
}

/** Every error code the API can return. Status codes are mapped in `lib/http/errors.ts`. */
export const ERROR_CODES = [
  'malformed_request',
  'unauthenticated',
  'session_invalid',
  'invalid_credentials',
  'forbidden',
  'origin_rejected',
  'not_found',
  'payload_too_large',
  'validation_failed',
  'rate_limited',
  ...CAP_ERROR_CODES,
  'insufficient_stock',
  'cart_outdated',
  'sale_already_void',
  'sale_number_exhausted',
  'category_not_empty',
  'count_already_open',
  'count_already_settled',
  // Slice 3: cash (architecture 7.1).
  'expense_already_void',
  'deposit_already_open',
  'deposit_already_decided',
  'expected_cash_changed',
  // Slice 4: attendance and staff notes (architecture 7.1).
  'attendance_already_recorded',
  'clock_in_required',
  'note_already_read',
  // Slice 5: promos and the claim inside the sale (architecture 7.1).
  'promo_refused',
  'promo_has_claims',
  'branch_inactive',
  'branch_not_empty',
  'branch_protected',
  'account_protected',
  'service_unavailable',
  'internal_error',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const RATE_LIMIT_BUCKETS = ['signin', 'sales', 'changes', 'reads'] as const;
export type RateLimitBucket = (typeof RATE_LIMIT_BUCKETS)[number];

export type StockShortage = { productId: string; name: string; available: number };
/** The same sentence for a supply item: what it is called and what the location still has. */
export type SupplyShortage = { supplyItemId: string; name: string; available: number };
export type CartOutdatedReason =
  | { kind: 'product_missing' }
  | { kind: 'product_inactive'; name: string }
  | { kind: 'price_changed'; name: string; currentPriceAmount: number }
  | { kind: 'tax_changed' }
  | { kind: 'total_changed' };

export type BranchBlocker = 'sales' | 'staff' | 'stock' | 'cash';

/**
 * FR-49: the petty-cash balance a movement would take below zero, with the balance it holds
 * now, so the message can state it (flow 2 3a).
 */
export type PettyCashShortfall = { branchName: string; balanceAmount: number };

/**
 * Flow 3 3c: the FR-50 figure moved between the render and the decision. The new figures
 * travel with the error so the screen can show them without a second request.
 */
export type ExpectedCashMoved = {
  expectedCashAmount: number;
  varianceAmount: number;
};

/**
 * FR-53: the clock-in or clock-out already recorded for this staff account and shift. The
 * instant travels with the error so the refusal can state the first one's time.
 */
export type AttendanceAlreadyRecorded = {
  kind: 'attendance_recorded';
  attendanceKind: 'clock_in' | 'clock_out';
  recordedAt: Date;
};

/**
 * FR-56: why the claim was refused, by name, with the figures the message needs. The period
 * travels with it so `outside_period` can state the dates instead of guessing which end of
 * the promo the business date missed, and `maxClaims` so `limit_reached` can state the limit.
 */
export type PromoRefused = {
  kind: 'promo_refused';
  reason: PromoRefusalReason;
  promoName: string;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
};

export type ErrorDetails =
  | { kind: 'stock_shortage'; shortages: StockShortage[] }
  | { kind: 'supply_shortage'; shortages: SupplyShortage[] }
  | { kind: 'adjustment_below_zero'; name: string; available: number }
  | ({ kind: 'petty_cash_below_zero' } & PettyCashShortfall)
  | ({ kind: 'expected_cash_changed' } & ExpectedCashMoved)
  | AttendanceAlreadyRecorded
  | PromoRefused
  | { kind: 'cart_outdated'; reasons: CartOutdatedReason[] }
  | { kind: 'branch_not_empty'; blockers: BranchBlocker[] }
  | { kind: 'cap'; resetAt: Date; retryAfterSeconds: number }
  | { kind: 'rate_limit'; bucket: RateLimitBucket; retryAfterSeconds: number };

/**
 * A rule violation raised by a service. It knows nothing about HTTP; the API wrapper maps
 * the code to a status and renders the message in the request's language.
 */
export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly fields: Record<string, string> | undefined;
  readonly details: ErrorDetails | undefined;

  constructor(
    code: ErrorCode,
    options: { fields?: Record<string, string>; details?: ErrorDetails } = {},
  ) {
    super(code);
    this.name = 'DomainError';
    this.code = code;
    this.fields = options.fields;
    this.details = options.details;
  }
}

export function validationError(fields: Record<string, string>): DomainError {
  return new DomainError('validation_failed', { fields });
}

/** A record outside the actor's branch scope is answered exactly as a missing one (FR-41). */
export function notFound(): DomainError {
  return new DomainError('not_found');
}

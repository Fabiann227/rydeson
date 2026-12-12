/**
 * The simulated WhatsApp outbox's vocabulary (FR-64, architecture 10.4, ADR 0009).
 *
 * Seven events, each appended inside the transaction of the thing that caused it. The list
 * lives here so the features that append and the seed that writes the two seed-only events
 * share one spelling; the column's CHECK fixes the seven values in the database as well.
 *
 * Two of them, `daily_closing` and `no_clock_in`, are **seed-only**: they summarise a past
 * day, and nothing in a live request can produce one.
 */
export const OUTBOX_EVENTS = [
  'deposit_submitted',
  'deposit_decided',
  'daily_closing',
  'stock_variance_submitted',
  'transaction_voided',
  'promo_limit_reached',
  'no_clock_in',
] as const;
export type OutboxEvent = (typeof OUTBOX_EVENTS)[number];

/** What `reference_id` points at. A `snake_case` identifier, as the column's CHECK requires. */
export const OUTBOX_REFERENCE_KINDS = [
  'deposit',
  'stock_count',
  'sale',
  'promo',
  'business_date',
  'attendance_date',
] as const;
export type OutboxReferenceKind = (typeof OUTBOX_REFERENCE_KINDS)[number];

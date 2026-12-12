import 'server-only';
import { DomainError, type ErrorCode, type ErrorDetails } from '@/domain/errors';
import { formatDate, formatRupiah, formatSignedRupiah, formatTime } from '@/domain/format';
import { formatMessage, getMessages, type Locale, type Messages } from '@/messages';

/** The one place that decides which status an error code carries. */
export const ERROR_STATUS: Record<ErrorCode, number> = {
  malformed_request: 400,
  unauthenticated: 401,
  session_invalid: 401,
  invalid_credentials: 401,
  forbidden: 403,
  origin_rejected: 403,
  not_found: 404,
  insufficient_stock: 409,
  cart_outdated: 409,
  sale_already_void: 409,
  sale_number_exhausted: 409,
  category_not_empty: 409,
  count_already_open: 409,
  count_already_settled: 409,
  expense_already_void: 409,
  deposit_already_open: 409,
  deposit_already_decided: 409,
  expected_cash_changed: 409,
  attendance_already_recorded: 409,
  clock_in_required: 409,
  note_already_read: 409,
  promo_refused: 409,
  promo_has_claims: 409,
  branch_inactive: 409,
  branch_not_empty: 409,
  branch_protected: 409,
  account_protected: 409,
  payload_too_large: 413,
  validation_failed: 422,
  rate_limited: 429,
  sales_cap_reached: 429,
  stock_entries_cap_reached: 429,
  products_cap_reached: 429,
  categories_cap_reached: 429,
  branches_cap_reached: 429,
  staff_accounts_cap_reached: 429,
  expenses_cap_reached: 429,
  deposits_cap_reached: 429,
  attendance_cap_reached: 429,
  notes_cap_reached: 429,
  promos_cap_reached: 429,
  promo_claims_cap_reached: 429,
  supply_items_cap_reached: 429,
  stock_counts_cap_reached: 429,
  internal_error: 500,
  service_unavailable: 503,
};

export type ErrorBody = {
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
};

export type RenderedError = {
  status: number;
  body: ErrorBody;
  retryAfterSeconds: number | null;
};

function joinList(messages: Messages, parts: string[]): string {
  return parts.join(messages.errors.list_separator);
}

function renderMessage(
  messages: Messages,
  code: ErrorCode,
  details: ErrorDetails | undefined,
  requestId: string,
): string {
  const errors = messages.errors;
  switch (details?.kind) {
    case 'stock_shortage':
      return formatMessage(errors.insufficient_stock, {
        items: joinList(
          messages,
          details.shortages.map((shortage) =>
            formatMessage(errors.insufficient_stock_item, shortage),
          ),
        ),
      });
    case 'supply_shortage':
      return formatMessage(errors.insufficient_stock, {
        items: joinList(
          messages,
          details.shortages.map((shortage) =>
            formatMessage(errors.insufficient_stock_item, shortage),
          ),
        ),
      });
    case 'adjustment_below_zero':
      return formatMessage(errors.insufficient_stock_adjustment, details);
    case 'petty_cash_below_zero':
      return formatMessage(errors.insufficient_petty_cash, {
        branch: details.branchName,
        balance: formatRupiah(details.balanceAmount),
      });
    case 'expected_cash_changed':
      return formatMessage(errors.expected_cash_changed, {
        expected: formatRupiah(Math.abs(details.expectedCashAmount)),
        variance: formatSignedRupiah(details.varianceAmount),
      });
    case 'attendance_recorded':
      return formatMessage(errors[`attendance_already_${details.attendanceKind}`], {
        time: formatTime(details.recordedAt),
      });
    case 'promo_refused':
      // FR-56: the reason is named, and the message states the figure that names it — the
      // period for `outside_period`, the maximum for `limit_reached`.
      return formatMessage(errors[`promo_refused_${details.reason}`], {
        promo: details.promoName,
        from: formatDate(details.startsOn),
        to: formatDate(details.endsOn),
        n: details.maxClaims,
      });
    case 'cart_outdated':
      return formatMessage(errors.cart_outdated, {
        items: joinList(
          messages,
          details.reasons.map((reason) => {
            switch (reason.kind) {
              case 'product_missing':
                return errors.cart_outdated_product_missing;
              case 'product_inactive':
                return formatMessage(errors.cart_outdated_product_inactive, reason);
              case 'price_changed':
                return formatMessage(errors.cart_outdated_price_changed, {
                  name: reason.name,
                  price: formatRupiah(reason.currentPriceAmount),
                });
              case 'tax_changed':
                return errors.cart_outdated_tax_changed;
              case 'total_changed':
                return errors.cart_outdated_total_changed;
            }
          }),
        ),
      });
    case 'branch_not_empty':
      return formatMessage(errors.branch_not_empty, {
        blockers: joinList(
          messages,
          details.blockers.map((blocker) => messages.branchBlockers[blocker]),
        ),
      });
    case 'cap':
      return formatMessage(errors[code], { time: formatTime(details.resetAt) });
    case 'rate_limit':
      return formatMessage(errors[`rate_limited_${details.bucket}`], {
        seconds: details.retryAfterSeconds,
      });
    case undefined:
      return formatMessage(errors[code], { requestId, seconds: 60 });
  }
}

function retryAfter(details: ErrorDetails | undefined): number | null {
  return details?.kind === 'cap' || details?.kind === 'rate_limit'
    ? details.retryAfterSeconds
    : null;
}

/**
 * Turns anything thrown into the single error shape. A `DomainError` keeps its code;
 * everything else becomes `internal_error`, whose detail stays in the log.
 */
export function renderError(error: unknown, locale: Locale, requestId: string): RenderedError {
  const messages = getMessages(locale);
  const domainError = error instanceof DomainError ? error : new DomainError('internal_error');
  const body: ErrorBody = {
    error: {
      code: domainError.code,
      message: renderMessage(messages, domainError.code, domainError.details, requestId),
    },
  };
  if (domainError.code === 'validation_failed' && domainError.fields) {
    body.error.fields = domainError.fields;
  }
  return {
    status: ERROR_STATUS[domainError.code],
    body,
    retryAfterSeconds: retryAfter(domainError.details),
  };
}

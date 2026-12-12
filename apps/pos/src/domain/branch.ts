import type { BusinessDate } from './time';

/** The literal that names the central supply store; never a branch code (ADR 0008). */
export const CENTRAL_STOCK_LOCATION = 'central';

export const MIN_BRANCH_CODE_LENGTH = 2;
export const MAX_BRANCH_CODE_LENGTH = 8;
/** `CODE-YYMMDD-NNNN` refuses a counter above this (ADR 0011). */
export const MAX_SALE_SEQUENCE = 99_999;

const BRANCH_CODE_CHARACTERS = /^[A-Z0-9]+$/;

/** Branch codes are stored upper case; input in any case is accepted and normalised. */
export function normaliseBranchCode(input: string): string {
  return input.trim().toUpperCase();
}

export function isBranchCode(value: string): boolean {
  return (
    value.length >= MIN_BRANCH_CODE_LENGTH &&
    value.length <= MAX_BRANCH_CODE_LENGTH &&
    BRANCH_CODE_CHARACTERS.test(value) &&
    value !== CENTRAL_STOCK_LOCATION.toUpperCase()
  );
}

/**
 * FR-18, ADR 0011: `DAG-261126-0001` — the branch code, the WIB business date, and that
 * branch and date's counter, zero-padded to four digits and longer above 9.999.
 */
export function formatTransactionNumber(
  code: string,
  businessDate: BusinessDate,
  sequence: number,
): string {
  const compactDate = businessDate.slice(2).replaceAll('-', '');
  return `${code}-${compactDate}-${String(sequence).padStart(4, '0')}`;
}

/** The pattern a transaction-number search box must match before it is sent. */
export const TRANSACTION_NUMBER_PATTERN = /^[A-Z0-9]{2,8}-\d{6}-\d{4,5}$/;

/** Whole rupiah. A non-negative safe integer; never a fraction. */
export type Rupiah = number;

/**
 * Whole rupiah that may be negative: gross profit, net result, expected cash, a deposit
 * variance, a petty-cash delta (architecture 6.1 "Signed money").
 */
export type SignedRupiah = number;

export const CURRENCY = 'IDR';
export const MAX_PRICE_AMOUNT = 10_000_000;
export const MAX_CASH_RECEIVED_AMOUNT = 100_000_000;

/**
 * round(numerator ÷ denominator), half up, in integer arithmetic:
 * floor((2n + d) / 2d). The only place in the application that divides money.
 */
export function divideRoundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || numerator < 0) {
    throw new RangeError('numerator must be a non-negative safe integer');
  }
  if (!Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new RangeError('denominator must be a positive safe integer');
  }
  const scaledNumerator = 2 * numerator + denominator;
  const scaledDenominator = 2 * denominator;
  return (scaledNumerator - (scaledNumerator % scaledDenominator)) / scaledDenominator;
}

export function percentOf(amount: Rupiah, percent: number): Rupiah {
  return divideRoundHalfUp(amount * percent, 100);
}

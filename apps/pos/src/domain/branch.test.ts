import { describe, expect, it } from 'vitest';
import {
  CENTRAL_STOCK_LOCATION,
  formatTransactionNumber,
  isBranchCode,
  MAX_SALE_SEQUENCE,
  normaliseBranchCode,
  TRANSACTION_NUMBER_PATTERN,
} from './branch';

describe('branch codes (FR-38, ADR 0008)', () => {
  it('trims and uppercases what was typed', () => {
    expect(normaliseBranchCode('  dag ')).toBe('DAG');
    expect(normaliseBranchCode('bbt2')).toBe('BBT2');
  });

  it('accepts 2 to 8 letters and digits', () => {
    expect(isBranchCode('DA')).toBe(true);
    expect(isBranchCode('ABCD1234')).toBe(true);
    expect(isBranchCode('D')).toBe(false);
    expect(isBranchCode('ABCD12345')).toBe(false);
  });

  it('refuses anything but letters and digits', () => {
    expect(isBranchCode('DA-G')).toBe(false);
    expect(isBranchCode('DA G')).toBe(false);
    expect(isBranchCode('dag')).toBe(false);
  });

  it('refuses CENTRAL, so a code can never collide with the central store', () => {
    expect(isBranchCode('CENTRAL')).toBe(false);
    expect(CENTRAL_STOCK_LOCATION).toBe('central');
  });
});

describe('transaction numbers (FR-18, ADR 0011)', () => {
  it('is CODE-YYMMDD-NNNN', () => {
    expect(formatTransactionNumber('DAG', '2026-11-26', 1)).toBe('DAG-261126-0001');
    expect(formatTransactionNumber('BBT', '2026-01-05', 7)).toBe('BBT-260105-0007');
  });

  it('keeps four digits at the top of the four-digit range', () => {
    expect(formatTransactionNumber('DAG', '2026-11-26', 9_999)).toBe('DAG-261126-9999');
  });

  it('grows to five digits above 9.999 rather than wrapping', () => {
    expect(formatTransactionNumber('DAG', '2026-11-26', 10_000)).toBe('DAG-261126-10000');
    expect(formatTransactionNumber('DAG', '2026-11-26', MAX_SALE_SEQUENCE)).toBe(
      'DAG-261126-99999',
    );
  });

  it('stays inside the 14 to 21 characters the column allows', () => {
    const shortest = formatTransactionNumber('DA', '2026-11-26', 1);
    const longest = formatTransactionNumber('ABCD1234', '2026-11-26', MAX_SALE_SEQUENCE);

    expect(shortest).toHaveLength(14);
    expect(longest).toHaveLength(21);
  });

  it('matches the pattern a search box checks before sending', () => {
    expect(TRANSACTION_NUMBER_PATTERN.test('DAG-261126-0001')).toBe(true);
    expect(TRANSACTION_NUMBER_PATTERN.test('DAG-261126-10000')).toBe(true);
    expect(TRANSACTION_NUMBER_PATTERN.test('261126-0001')).toBe(false);
    expect(TRANSACTION_NUMBER_PATTERN.test('dag-261126-0001')).toBe(false);
  });
});

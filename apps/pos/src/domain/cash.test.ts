import { describe, expect, it } from 'vitest';
import {
  depositVariance,
  expectedCash,
  pettyCashAfter,
  pettyCashDelta,
  requiresSurplusReason,
  SURPLUS_TOLERANCE_AMOUNT,
} from './cash';
import { netResult } from './cost';

describe('expected cash and the deposit variance (FR-50, FR-51)', () => {
  it("reproduces the PRD's worked example", () => {
    const expected = expectedCash(1_250_000, 85_000);

    expect(expected).toBe(1_165_000);
    expect(depositVariance(1_160_000, expected)).toBe(-5_000);
  });

  it('is 0 on a day with no cash sales and no till expense', () => {
    expect(expectedCash(0, 0)).toBe(0);
    expect(depositVariance(0, 0)).toBe(0);
  });

  it('is negative when the till paid out more than it took in cash', () => {
    expect(expectedCash(50_000, 120_000)).toBe(-70_000);
    // Handing over nothing against a negative expectation is a surplus, not a shortfall.
    expect(depositVariance(0, -70_000)).toBe(70_000);
  });

  it('matches to the rupiah when the deposit is exact', () => {
    expect(depositVariance(1_165_000, expectedCash(1_250_000, 85_000))).toBe(0);
  });
});

describe('the surplus guard (flow 2 4b)', () => {
  it('accepts a deposit up to cash sales plus the tolerance without a reason', () => {
    expect(requiresSurplusReason(1_250_000, 1_250_000)).toBe(false);
    expect(requiresSurplusReason(1_250_000 + SURPLUS_TOLERANCE_AMOUNT, 1_250_000)).toBe(false);
  });

  it('asks for a reason one rupiah above the tolerance', () => {
    expect(requiresSurplusReason(1_250_000 + SURPLUS_TOLERANCE_AMOUNT + 1, 1_250_000)).toBe(true);
  });

  it('asks for a reason when nothing is handed over on a day that took cash', () => {
    expect(requiresSurplusReason(0, 1_250_000)).toBe(true);
  });

  it('asks for nothing when there were no cash sales and nothing is handed over', () => {
    expect(requiresSurplusReason(0, 0)).toBe(false);
  });
});

describe('the petty-cash balance (FR-49)', () => {
  it('adds a top-up and subtracts an expense', () => {
    expect(pettyCashAfter(500_000, 250_000)).toBe(750_000);
    expect(pettyCashAfter(500_000, -120_000)).toBe(380_000);
  });

  it('allows a movement that empties the balance exactly', () => {
    expect(pettyCashAfter(120_000, -120_000)).toBe(0);
  });

  it('refuses a movement that would go below zero', () => {
    expect(pettyCashAfter(100_000, -100_001)).toBe('below_zero');
    expect(pettyCashAfter(0, -1)).toBe('below_zero');
  });

  it('signs a ledger row by its kind', () => {
    expect(pettyCashDelta('top_up', 500_000)).toBe(500_000);
    expect(pettyCashDelta('expense', 85_000)).toBe(-85_000);
    expect(pettyCashDelta('expense_void', 85_000)).toBe(85_000);
  });
});

describe('the net result (FR-59)', () => {
  it('takes the range expenses off the gross profit', () => {
    expect(netResult(21_050, 8_000)).toBe(13_050);
  });

  it('may be negative', () => {
    expect(netResult(21_050, 30_000)).toBe(-8_950);
  });
});

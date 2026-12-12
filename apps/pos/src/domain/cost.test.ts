import { describe, expect, it } from 'vitest';
import {
  costOfGoods,
  formatMarginTenths,
  grossProfit,
  lineCost,
  marginTenths,
  netResult,
  recipeHpp,
} from './cost';

describe('cost of goods and margin (FR-58)', () => {
  it("reproduces the PRD's worked example", () => {
    const lines = [
      { hppAmount: 6_000, quantity: 2 },
      { hppAmount: 4_000, quantity: 3 },
    ];

    const cost = costOfGoods(lines);
    const profit = grossProfit(45_050, cost);

    expect(cost).toBe(24_000);
    expect(profit).toBe(21_050);
    expect(marginTenths(profit, 45_050)).toBe(467);
    expect(formatMarginTenths(marginTenths(profit, 45_050), ',')).toBe('46,7%');
    expect(formatMarginTenths(marginTenths(profit, 45_050), '.')).toBe('46.7%');
  });

  it('multiplies one line by its quantity', () => {
    expect(lineCost(7_200, 4)).toBe(28_800);
    expect(lineCost(0, 9)).toBe(0);
  });

  it('is 0 for no lines', () => {
    expect(costOfGoods([])).toBe(0);
  });

  it('rounds the margin half up at the tenth of a percent', () => {
    // 1 of 3 is 33,333…%, which is 333 tenths.
    expect(marginTenths(1, 3)).toBe(333);
    // 5 of 8 is 62,5%.
    expect(marginTenths(5, 8)).toBe(625);
    // 1 of 16 is 6,25%, which rounds half up to 6,3%.
    expect(marginTenths(1, 16)).toBe(63);
  });

  it('shows no margin rather than zero when net sales is 0', () => {
    expect(marginTenths(0, 0)).toBeNull();
    expect(marginTenths(-500, 0)).toBeNull();
    expect(formatMarginTenths(null, ',')).toBe('—');
  });

  it('reports a negative margin when a product sold below its cost', () => {
    const profit = grossProfit(10_000, 12_500);

    expect(profit).toBe(-2_500);
    expect(marginTenths(profit, 10_000)).toBe(-250);
    expect(formatMarginTenths(-250, ',')).toBe('-25,0%');
  });

  it('is exactly 100 percent when the cost is zero', () => {
    expect(marginTenths(grossProfit(8_000, 0), 8_000)).toBe(1_000);
    expect(formatMarginTenths(1_000, ',')).toBe('100,0%');
  });

  it('takes expenses off the gross profit for the net result (FR-59)', () => {
    expect(netResult(21_050, 5_000)).toBe(16_050);
    expect(netResult(1_000, 4_000)).toBe(-3_000);
  });
});

describe('recipe-derived HPP (FR-43)', () => {
  it('sums component quantity times unit cost', () => {
    expect(
      recipeHpp([
        { quantityPerUnit: 18, costPerUnitAmount: 150 },
        { quantityPerUnit: 120, costPerUnitAmount: 18 },
        { quantityPerUnit: 1, costPerUnitAmount: 900 },
      ]),
    ).toBe(18 * 150 + 120 * 18 + 900);
  });

  it('is 0 for a product with no components', () => {
    expect(recipeHpp([])).toBe(0);
  });
});

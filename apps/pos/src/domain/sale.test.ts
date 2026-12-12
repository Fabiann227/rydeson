import { describe, expect, it } from 'vitest';
import { divideRoundHalfUp, percentOf } from './money';
import {
  averageSale,
  calculateSale,
  cashShortfall,
  discountAmount,
  lineTotal,
  quickCashAmounts,
  subtotal,
  taxAmount,
  validateDiscount,
  validatePayment,
} from './sale';

const TAX_OFF = { enabled: false, ratePercent: 11 };
const TAX_11 = { enabled: true, ratePercent: 11 };

describe('divideRoundHalfUp', () => {
  it.each([
    [0, 100, 0],
    [49, 100, 0],
    [50, 100, 1],
    [51, 100, 1],
    [149, 100, 1],
    [150, 100, 2],
    [495_550, 100, 4_956],
    [1, 2, 1],
    [1, 3, 0],
    [2, 3, 1],
    [7, 7, 1],
  ])('rounds %i ÷ %i half up to %i', (numerator, denominator, expected) => {
    expect(divideRoundHalfUp(numerator, denominator)).toBe(expected);
  });

  it('stays exact at the largest amounts the application can produce', () => {
    // 50 lines × 99 × Rp 10.000.000, times 100 for a percentage.
    expect(divideRoundHalfUp(49_500_000_000 * 100, 100)).toBe(49_500_000_000);
  });

  it('rejects a negative numerator', () => {
    expect(() => divideRoundHalfUp(-1, 100)).toThrow(RangeError);
  });

  it('rejects a zero denominator', () => {
    expect(() => divideRoundHalfUp(1, 0)).toThrow(RangeError);
  });

  it('rejects a fractional numerator', () => {
    expect(() => divideRoundHalfUp(1.5, 100)).toThrow(RangeError);
  });
});

describe('percentOf', () => {
  it('rounds a half rupiah up', () => {
    expect(percentOf(45_050, 11)).toBe(4_956);
  });

  it('rounds just below a half down', () => {
    expect(percentOf(149, 1)).toBe(1);
  });

  it('returns 0 for 0 percent and the whole amount for 100 percent', () => {
    expect([percentOf(53_000, 0), percentOf(53_000, 100)]).toEqual([0, 53_000]);
  });
});

describe('lineTotal and subtotal (FR-11)', () => {
  it('multiplies unit price by quantity', () => {
    expect(lineTotal(18_000, 2)).toBe(36_000);
  });

  it('sums line totals', () => {
    expect(subtotal([36_000, 17_000])).toBe(53_000);
  });

  it('is 0 for no lines', () => {
    expect(subtotal([])).toBe(0);
  });
});

describe('validateDiscount (FR-7)', () => {
  it('accepts no discount', () => {
    expect(validateDiscount(53_000, null)).toEqual({ ok: true, value: undefined });
  });

  it.each([1, 100])('accepts %i percent', (value) => {
    expect(validateDiscount(53_000, { type: 'percent', value }).ok).toBe(true);
  });

  it.each([0, 101, -5])('rejects %i percent', (value) => {
    expect(validateDiscount(53_000, { type: 'percent', value })).toEqual({
      ok: false,
      code: 'discount_percent_out_of_range',
    });
  });

  it.each([1, 53_000])('accepts a rupiah amount of %i on a subtotal of 53.000', (value) => {
    expect(validateDiscount(53_000, { type: 'amount', value }).ok).toBe(true);
  });

  it.each([0, 53_001])('rejects a rupiah amount of %i on a subtotal of 53.000', (value) => {
    expect(validateDiscount(53_000, { type: 'amount', value })).toEqual({
      ok: false,
      code: 'discount_amount_out_of_range',
    });
  });

  it('rejects a fractional value', () => {
    expect(validateDiscount(53_000, { type: 'percent', value: 12.5 })).toEqual({
      ok: false,
      code: 'discount_not_integer',
    });
  });
});

describe('discountAmount (FR-12)', () => {
  it('is 0 without a discount', () => {
    expect(discountAmount(53_000, null)).toBe(0);
  });

  it('is the rupiah amount entered', () => {
    expect(discountAmount(53_000, { type: 'amount', value: 5_000 })).toBe(5_000);
  });

  it('is the rounded percentage of the subtotal', () => {
    expect(discountAmount(53_000, { type: 'percent', value: 15 })).toBe(7_950);
  });

  it('rounds a percentage half up', () => {
    // 15% of Rp 1.010 is 151,5.
    expect(discountAmount(1_010, { type: 'percent', value: 15 })).toBe(152);
  });

  it('equals the subtotal at 100 percent', () => {
    expect(discountAmount(53_000, { type: 'percent', value: 100 })).toBe(53_000);
  });
});

describe('taxAmount (FR-13)', () => {
  it('is 0 when tax is off', () => {
    expect(taxAmount(45_050, TAX_OFF)).toBe(0);
  });

  it('is the rounded rate on the taxable amount when tax is on', () => {
    expect(taxAmount(45_050, TAX_11)).toBe(4_956);
  });

  it('is 0 on a taxable amount of 0', () => {
    expect(taxAmount(0, TAX_11)).toBe(0);
  });
});

describe('calculateSale (FR-14)', () => {
  const workedExampleLines = [
    { unitPriceAmount: 18_000, quantity: 2 },
    { unitPriceAmount: 17_000, quantity: 1 },
  ];

  it("reproduces the PRD's worked example", () => {
    const totals = calculateSale({
      lines: workedExampleLines,
      reduction: { kind: 'discount', discount: { type: 'percent', value: 15 } },
      tax: TAX_11,
    });

    expect(totals).toEqual({
      lineTotals: [36_000, 17_000],
      subtotalAmount: 53_000,
      discountAmount: 7_950,
      promoDiscountAmount: 0,
      taxRatePercent: 11,
      taxAmount: 4_956,
      totalAmount: 50_006,
    });
  });

  it('gives change of Rp 49.994 from Rp 100.000 in the worked example', () => {
    const totals = calculateSale({
      lines: workedExampleLines,
      reduction: { kind: 'discount', discount: { type: 'percent', value: 15 } },
      tax: TAX_11,
    });

    expect(
      validatePayment(totals.totalAmount, { method: 'cash', amountReceived: 100_000 }),
    ).toEqual({ ok: true, value: { amountReceived: 100_000, changeAmount: 49_994 } });
  });

  it('adds no tax and records no rate when tax is off', () => {
    const totals = calculateSale({ lines: workedExampleLines, reduction: null, tax: TAX_OFF });

    expect(totals).toMatchObject({ taxRatePercent: null, taxAmount: 0, totalAmount: 53_000 });
  });

  it('totals 0 with a 100 percent discount, tax included', () => {
    const totals = calculateSale({
      lines: workedExampleLines,
      reduction: { kind: 'discount', discount: { type: 'percent', value: 100 } },
      tax: TAX_11,
    });

    expect(totals).toMatchObject({ discountAmount: 53_000, taxAmount: 0, totalAmount: 0 });
  });

  it('taxes the amount after a rupiah discount', () => {
    const totals = calculateSale({
      lines: workedExampleLines,
      reduction: { kind: 'discount', discount: { type: 'amount', value: 3_000 } },
      tax: TAX_11,
    });

    expect(totals).toMatchObject({ taxAmount: 5_500, totalAmount: 55_500 });
  });
});

describe('validatePayment (FR-9)', () => {
  it('accepts cash equal to the total with no change', () => {
    expect(validatePayment(50_006, { method: 'cash', amountReceived: 50_006 })).toEqual({
      ok: true,
      value: { amountReceived: 50_006, changeAmount: 0 },
    });
  });

  it('rejects cash below the total', () => {
    expect(validatePayment(50_006, { method: 'cash', amountReceived: 50_005 })).toEqual({
      ok: false,
      code: 'cash_below_total',
    });
  });

  it('accepts cash of exactly Rp 100.000.000', () => {
    expect(validatePayment(50_006, { method: 'cash', amountReceived: 100_000_000 }).ok).toBe(true);
  });

  it('rejects cash above Rp 100.000.000', () => {
    expect(validatePayment(50_006, { method: 'cash', amountReceived: 100_000_001 })).toEqual({
      ok: false,
      code: 'cash_above_maximum',
    });
  });

  it('rejects fractional cash', () => {
    expect(validatePayment(50_006, { method: 'cash', amountReceived: 60_000.5 })).toEqual({
      ok: false,
      code: 'cash_not_integer',
    });
  });

  it('pays QRIS (simulasi) with exactly the total and no change', () => {
    expect(validatePayment(50_006, { method: 'qris_sim' })).toEqual({
      ok: true,
      value: { amountReceived: 50_006, changeAmount: 0 },
    });
  });

  it('records a total of 0 as cash with Rp 0 received', () => {
    expect(validatePayment(0, { method: 'cash', amountReceived: 0 })).toEqual({
      ok: true,
      value: { amountReceived: 0, changeAmount: 0 },
    });
  });

  it('rejects QRIS for a total of 0', () => {
    expect(validatePayment(0, { method: 'qris_sim' })).toEqual({
      ok: false,
      code: 'zero_total_requires_cash',
    });
  });

  it('rejects cash other than 0 for a total of 0', () => {
    expect(validatePayment(0, { method: 'cash', amountReceived: 10_000 })).toEqual({
      ok: false,
      code: 'zero_total_requires_zero_cash',
    });
  });
});

describe('cashShortfall (flow 6a)', () => {
  it('is the missing amount when cash is short', () => {
    expect(cashShortfall(50_006, 50_000)).toBe(6);
  });

  it('is 0 when cash covers the total', () => {
    expect(cashShortfall(50_006, 100_000)).toBe(0);
  });
});

describe('quickCashAmounts (flow 6)', () => {
  it('offers the exact amount, then the next round banknote values', () => {
    expect(quickCashAmounts(50_006)).toEqual([50_006, 55_000, 60_000, 100_000]);
  });

  it('does not repeat the total when it is already round', () => {
    expect(quickCashAmounts(50_000)).toEqual([50_000, 60_000, 100_000]);
  });

  it('offers only Rp 0 and round values for a free sale', () => {
    expect(quickCashAmounts(0)[0]).toBe(0);
  });
});

describe('averageSale (FR-30)', () => {
  it('is 0 when there are no sales', () => {
    expect(averageSale(0, 0)).toBe(0);
  });

  it('rounds net ÷ count half up', () => {
    // 100.001 ÷ 2 = 50.000,5
    expect(averageSale(100_001, 2)).toBe(50_001);
  });

  it('rounds down below a half', () => {
    expect(averageSale(100_000, 3)).toBe(33_333);
  });
});

describe('a promo reduction (FR-7, FR-12)', () => {
  it('discounts by percentage and keeps the manual discount at zero', () => {
    const totals = calculateSale({
      lines: [{ unitPriceAmount: 20_000, quantity: 2 }],
      reduction: { kind: 'promo', promoId: 'p', rule: { type: 'percent', value: 25 } },
      tax: TAX_OFF,
    });

    expect(totals).toMatchObject({
      discountAmount: 0,
      promoDiscountAmount: 10_000,
      totalAmount: 30_000,
    });
  });

  it('never discounts more than the subtotal', () => {
    const totals = calculateSale({
      lines: [{ unitPriceAmount: 5_000, quantity: 1 }],
      reduction: { kind: 'promo', promoId: 'p', rule: { type: 'amount', value: 9_000 } },
      tax: TAX_OFF,
    });

    expect(totals).toMatchObject({ promoDiscountAmount: 5_000, totalAmount: 0 });
  });
});

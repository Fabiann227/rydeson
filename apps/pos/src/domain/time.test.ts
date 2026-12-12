import { describe, expect, it } from 'vitest';
import {
  addDays,
  businessDateBounds,
  businessDateOf,
  isBusinessDate,
  lastResetBoundary,
  nextResetAt,
  secondsUntil,
  validateReportRange,
} from './time';

describe('businessDateOf (FR-20)', () => {
  it('is still the same WIB date at 16.59 UTC (23.59 WIB)', () => {
    expect(businessDateOf(new Date('2026-11-25T16:59:59.999Z'))).toBe('2026-11-25');
  });

  it('is the next WIB date at 17.00 UTC (00.00 WIB)', () => {
    expect(businessDateOf(new Date('2026-11-25T17:00:00.000Z'))).toBe('2026-11-26');
  });

  it('crosses a month end in WIB', () => {
    expect(businessDateOf(new Date('2026-11-30T17:00:00.000Z'))).toBe('2026-12-01');
  });

  it('crosses a year end in WIB', () => {
    expect(businessDateOf(new Date('2026-12-31T18:30:00.000Z'))).toBe('2027-01-01');
  });
});

describe('businessDateBounds', () => {
  it('starts at 00.00 WIB and ends 24 hours later', () => {
    expect(businessDateBounds('2026-11-25')).toEqual({
      start: new Date('2026-11-24T17:00:00.000Z'),
      endExclusive: new Date('2026-11-25T17:00:00.000Z'),
    });
  });
});

describe('addDays', () => {
  it('moves across a month end', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
  });

  it('moves backwards across a leap day', () => {
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('isBusinessDate', () => {
  it.each(['2026-11-25', '2028-02-29'])('accepts %s', (value) => {
    expect(isBusinessDate(value)).toBe(true);
  });

  it.each(['2026-02-30', '2026-13-01', '25-11-2026', '2026-11-25T00:00:00Z', ''])(
    'rejects %s',
    (value) => {
      expect(isBusinessDate(value)).toBe(false);
    },
  );
});

describe('validateReportRange (FR-30)', () => {
  const today = '2026-11-25';

  it('accepts a single day', () => {
    expect(validateReportRange(today, today, today)).toEqual({ ok: true, value: [today] });
  });

  it('accepts exactly 60 dates', () => {
    const result = validateReportRange('2026-09-27', today, today);

    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.value.length).toBe(60);
  });

  it('rejects 61 dates', () => {
    expect(validateReportRange('2026-09-26', today, today)).toEqual({
      ok: false,
      code: 'range_too_long',
    });
  });

  it('rejects an end before the start', () => {
    expect(validateReportRange(today, '2026-11-24', today)).toEqual({
      ok: false,
      code: 'range_end_before_start',
    });
  });

  it('rejects a future end date', () => {
    expect(validateReportRange(today, '2026-11-26', today)).toEqual({
      ok: false,
      code: 'range_outside_history',
    });
  });

  it('rejects a start before the available history', () => {
    expect(validateReportRange('2026-09-25', '2026-09-30', today)).toEqual({
      ok: false,
      code: 'range_outside_history',
    });
  });

  it('accepts the first date that has history', () => {
    expect(validateReportRange('2026-09-26', '2026-09-26', today).ok).toBe(true);
  });

  it('rejects a malformed date', () => {
    expect(validateReportRange('2026-02-30', today, today)).toEqual({
      ok: false,
      code: 'range_invalid_date',
    });
  });
});

describe('reset boundaries (FR-32, FR-33)', () => {
  it('finds the top of the current hour', () => {
    expect(lastResetBoundary(new Date('2026-11-25T03:30:15.250Z'))).toEqual(
      new Date('2026-11-25T03:00:00.000Z'),
    );
  });

  it('keeps an instant that is exactly on the hour', () => {
    expect(lastResetBoundary(new Date('2026-11-25T03:00:00.000Z'))).toEqual(
      new Date('2026-11-25T03:00:00.000Z'),
    );
  });

  it('puts the next reset one hour after the last boundary', () => {
    expect(nextResetAt(new Date('2026-11-25T03:30:15.250Z'))).toEqual(
      new Date('2026-11-25T04:00:00.000Z'),
    );
  });

  it('counts whole seconds until a target, rounding up', () => {
    expect(
      secondsUntil(new Date('2026-11-25T04:00:00.000Z'), new Date('2026-11-25T03:59:58.500Z')),
    ).toBe(2);
  });
});

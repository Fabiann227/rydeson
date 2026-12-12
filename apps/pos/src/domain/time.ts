import { fail, ok, type Result } from './result';

/** Calendar date in WIB, `YYYY-MM-DD`. */
export type BusinessDate = string;

export const SHOP_TIME_ZONE = 'Asia/Jakarta';
/** WIB is UTC+7 all year; Indonesia has no daylight saving time. */
export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;
/** Complete business dates of history that exist before today (PRD section 10). */
export const HISTORY_DAYS = 60;
export const MAX_REPORT_RANGE_DAYS = 60;

const BUSINESS_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isBusinessDate(value: string): boolean {
  if (!BUSINESS_DATE_PATTERN.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** FR-20: the WIB calendar date of an instant. */
export function businessDateOf(instant: Date): BusinessDate {
  return new Date(instant.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

export function businessDateBounds(date: BusinessDate): { start: Date; endExclusive: Date } {
  const start = new Date(Date.parse(`${date}T00:00:00Z`) - WIB_OFFSET_MS);
  return { start, endExclusive: new Date(start.getTime() + DAY_MS) };
}

export function addDays(date: BusinessDate, days: number): BusinessDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(from: BusinessDate, to: BusinessDate): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** The first business date of the WIB calendar month a business date falls in. */
export function monthStartOf(date: BusinessDate): BusinessDate {
  return `${date.slice(0, 7)}-01`;
}

/** The first business date that has seeded history. */
export function earliestHistoryDate(today: BusinessDate): BusinessDate {
  return addDays(today, -HISTORY_DAYS);
}

/** FR-30: a report covers 1 to 60 business dates inside the available history. */
export function validateReportRange(
  from: BusinessDate,
  to: BusinessDate,
  today: BusinessDate,
): Result<BusinessDate[]> {
  if (!isBusinessDate(from) || !isBusinessDate(to)) {
    return fail('range_invalid_date');
  }
  if (to < from) {
    return fail('range_end_before_start');
  }
  if (to > today || from < earliestHistoryDate(today)) {
    return fail('range_outside_history');
  }
  const dayCount = daysBetween(from, to) + 1;
  if (dayCount > MAX_REPORT_RANGE_DAYS) {
    return fail('range_too_long');
  }
  return ok(Array.from({ length: dayCount }, (_, index) => addDays(from, index)));
}

/** Top of the current hour. Hour boundaries are the same instants in UTC and WIB. */
export function lastResetBoundary(now: Date): Date {
  return new Date(now.getTime() - (now.getTime() % HOUR_MS));
}

/** FR-32: the next hourly reset. */
export function nextResetAt(now: Date): Date {
  return new Date(lastResetBoundary(now).getTime() + HOUR_MS);
}

export function secondsUntil(target: Date, now: Date): number {
  return Math.max(1, Math.ceil((target.getTime() - now.getTime()) / 1000));
}

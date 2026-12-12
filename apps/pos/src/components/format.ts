import {
  formatClockTime,
  formatDate as formatBusinessDate,
  formatRupiah,
  formatSignedRupiah,
  formatTime,
  type Locale,
} from '@/domain/format';
import { formatMarginTenths } from '@/domain/cost';
import { businessDateOf, type BusinessDate } from '@/domain/time';

/**
 * The one module that formats values for display (04-ui-plan.md, section 8). It builds on
 * the domain formatters so the screen and the server write amounts and times the same way.
 * Components never format inline. Safe to import from client components.
 */

const NO_BREAK_SPACE = ' ';
const MINUS = '−';

const INTL_LOCALE: Record<Locale, string> = { id: 'id-ID', en: 'en-GB' };

/** `Rp 18.000`, with a non-breaking space so the amount never wraps after the prefix. */
export function money(amount: number): string {
  return formatRupiah(Math.abs(amount)).replace(' ', NO_BREAK_SPACE);
}

/** `− Rp 7.950` — a true minus sign, for discount lines. */
export function negativeMoney(amount: number): string {
  return `${MINUS}${NO_BREAK_SPACE}${money(amount)}`;
}

/**
 * `+ Rp 5.000` / `− Rp 5.000` / `Rp 0` — a signed amount with a true minus sign, for a
 * deposit variance and a petty-cash ledger delta. The word beside it ("Lebih" / "Kurang")
 * is what carries the meaning; the sign only reinforces it (04-ui-plan.md 13.6).
 */
export function signedMoney(amount: number): string {
  return formatSignedRupiah(amount).replaceAll(' ', NO_BREAK_SPACE);
}

/** `9.999` — integers with a period as the thousands separator, in both languages. */
export function quantity(value: number): string {
  return String(Math.abs(Math.trunc(value))).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Ledger only: `+24`, `−2`. */
export function signedQuantity(value: number): string {
  return `${value < 0 ? MINUS : '+'}${quantity(value)}`;
}

/** Digits as typed into an amount field, grouped: `100.000`. Empty stays empty. */
export function groupDigits(digits: string): string {
  return digits === '' ? '' : quantity(Number(digits));
}

/** `25 Nov 2026` */
export function date(businessDate: BusinessDate, locale: Locale): string {
  return formatBusinessDate(businessDate, locale);
}

/** `Rab` / `Wed` — the weekday of a business date. */
function weekday(businessDate: BusinessDate, locale: Locale): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${businessDate}T00:00:00Z`),
  );
}

/** `Rab, 25 Nov` — bars and per-day tables. */
export function weekdayDate(businessDate: BusinessDate, locale: Locale): string {
  const withoutYear = formatBusinessDate(businessDate, locale).replace(/ \d{4}$/, '');
  return `${weekday(businessDate, locale)}, ${withoutYear}`;
}

/** `Rab, 25 Nov 2026` */
export function weekdayDateLong(businessDate: BusinessDate, locale: Locale): string {
  return `${weekday(businessDate, locale)}, ${formatBusinessDate(businessDate, locale)}`;
}

/** `14.05 WIB` from an ISO instant or a Date. */
export function time(instant: string | Date): string {
  return formatTime(typeof instant === 'string' ? new Date(instant) : instant);
}

/** `14.05` — for places where the zone label is given once nearby. */
export function clockTime(instant: string | Date): string {
  return formatClockTime(typeof instant === 'string' ? new Date(instant) : instant);
}

/** `25 Nov 2026, 14.05 WIB` */
export function dateTime(instant: string | Date, locale: Locale): string {
  const value = typeof instant === 'string' ? new Date(instant) : instant;
  return `${formatBusinessDate(businessDateOf(value), locale)}, ${formatTime(value)}`;
}

/** `46,7%` in Indonesian, `46.7%` in English, `—` when there is no margin (FR-58). */
export function margin(tenths: number | null, locale: Locale): string {
  return formatMarginTenths(tenths, locale === 'id' ? ',' : '.');
}

/** The step the block amount takes down for very large totals (04-ui-plan.md, section 6). */
export function blockAmountSize(formatted: string): 'large' | 'medium' | 'small' {
  if (formatted.length > 15) {
    return 'small';
  }
  return formatted.length > 12 ? 'medium' : 'large';
}

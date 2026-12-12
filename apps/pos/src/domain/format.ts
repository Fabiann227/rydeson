import type { Rupiah, SignedRupiah } from './money';
import { WIB_OFFSET_MS, type BusinessDate } from './time';

export const LOCALES = ['id', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'id';

export function isLocale(value: unknown): value is Locale {
  return value === 'id' || value === 'en';
}

// Locale data rather than interface copy: abbreviated month names per language.
const SHORT_MONTHS: Record<Locale, readonly string[]> = {
  id: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** `Rp 18.000` in both languages: period thousands separator, no decimals. */
export function formatRupiah(amount: Rupiah): string {
  const digits = String(Math.abs(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${amount < 0 ? '-' : ''}Rp ${digits}`;
}

/**
 * `+ Rp 5.000`, `− Rp 5.000`, `Rp 0` — a signed figure with a true minus sign. Used for a
 * deposit variance and a petty-cash delta, where the sign carries the meaning (FR-51).
 */
export function formatSignedRupiah(amount: SignedRupiah): string {
  if (amount === 0) {
    return formatRupiah(0);
  }
  return `${amount < 0 ? '−' : '+'} ${formatRupiah(Math.abs(amount))}`;
}

/** `25 Nov 2026` */
export function formatDate(date: BusinessDate, locale: Locale = DEFAULT_LOCALE): string {
  const [year, month, day] = date.split('-');
  return `${Number(day)} ${SHORT_MONTHS[locale][Number(month) - 1]} ${year}`;
}

/** `14.05` — 24-hour WIB clock time without the zone label. */
export function formatClockTime(instant: Date): string {
  const wib = new Date(instant.getTime() + WIB_OFFSET_MS);
  const hours = String(wib.getUTCHours()).padStart(2, '0');
  const minutes = String(wib.getUTCMinutes()).padStart(2, '0');
  return `${hours}.${minutes}`;
}

/** `14.05 WIB` */
export function formatTime(instant: Date): string {
  return `${formatClockTime(instant)} WIB`;
}

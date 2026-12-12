import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from '../domain/format';
import { en } from './en';
import { id } from './id';

type Widen<T> = { readonly [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** The catalogue shape, taken from the Indonesian source so `en.ts` cannot drift. */
export type Messages = Widen<typeof id>;

const CATALOGUES: Record<Locale, Messages> = { id, en };

/** The cookie that remembers the visitor's language choice. */
export const LOCALE_COOKIE_NAME = 'pos_locale';
export const LOCALE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export { DEFAULT_LOCALE, isLocale, LOCALES, type Locale };

export function getMessages(locale: Locale): Messages {
  return CATALOGUES[locale];
}

/** An unknown or missing cookie value falls back to Indonesian. */
export function resolveLocale(value: string | undefined | null): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Fills `{name}` placeholders. A placeholder without a value is left visible, not blanked. */
export function formatMessage(
  template: string,
  values: Record<string, string | number> = {},
): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}

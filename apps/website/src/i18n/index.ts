import { id } from './id';
import { en } from './en';

export const locales = ['en', 'id'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

/** A value written in both site languages. */
export type Localized<T = string> = Record<Locale, T>;

export type Dictionary = typeof id;
const dictionaries: Record<Locale, Dictionary> = { id, en };

export function useTranslations(locale: Locale): Dictionary {
  return dictionaries[locale];
}

/** Pick the current language from a bilingual value. */
export function pick<T>(value: Localized<T>, locale: Locale): T {
  return value[locale];
}

/**
 * Every page exists once per locale, with a localised path. Add a route here and both language
 * versions, the navigation, and the language switcher stay in sync.
 */
export const routes = {
  home: { en: '/', id: '/id/' },
  about: { en: '/about/', id: '/id/tentang/' },
  services: { en: '/services/', id: '/id/layanan/' },
  projects: { en: '/projects/', id: '/id/proyek/' },
  contact: { en: '/contact/', id: '/id/kontak/' },
  contactSent: { en: '/contact/sent/', id: '/id/kontak/terkirim/' },
  contactNotSent: { en: '/contact/not-sent/', id: '/id/kontak/tidak-terkirim/' },
} as const satisfies Record<string, Localized>;

export type RouteKey = keyof typeof routes;

export function path(route: RouteKey, locale: Locale): string {
  return routes[route][locale];
}

export function projectPath(slug: string, locale: Locale): string {
  return `${routes.projects[locale]}${slug}/`;
}

export function servicePath(slug: string, locale: Locale): string {
  return `${routes.services[locale]}#${slug}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'id' ? 'en' : 'id';
}

export const htmlLang: Localized = { en: 'en', id: 'id' };
export const ogLocale: Localized = { en: 'en_US', id: 'id_ID' };

export function formatDate(date: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

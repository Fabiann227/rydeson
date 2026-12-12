'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_LOCALE, getMessages, type Locale, type Messages } from '@/messages';

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** Placed once in the root layout with the language read from the `pos_locale` cookie. */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** For client components: the current language. */
export function useLocale(): Locale {
  return useContext(LocaleContext);
}

/** For client components: the message catalogue in the current language. */
export function useMessages(): Messages {
  return getMessages(useContext(LocaleContext));
}

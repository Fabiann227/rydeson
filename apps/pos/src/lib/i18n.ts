import 'server-only';
import { cookies } from 'next/headers';
import {
  getMessages,
  LOCALE_COOKIE_NAME,
  resolveLocale,
  type Locale,
  type Messages,
} from '@/messages';

/** The language of the current page request: the `pos_locale` cookie, Indonesian by default. */
export async function getRequestLocale(): Promise<Locale> {
  return resolveLocale((await cookies()).get(LOCALE_COOKIE_NAME)?.value);
}

/** For Server Components: `const { locale, messages } = await getRequestMessages()`. */
export async function getRequestMessages(): Promise<{ locale: Locale; messages: Messages }> {
  const locale = await getRequestLocale();
  return { locale, messages: getMessages(locale) };
}

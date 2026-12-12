import { z } from 'zod';
import { getConfig } from '@/lib/config';
import { defineRoute } from '@/lib/http/api-handler';
import { LOCALE_COOKIE_MAX_AGE_SECONDS, LOCALE_COOKIE_NAME, LOCALES } from '@/messages';

const localeRequestSchema = z.strictObject({ locale: z.enum(LOCALES) });

/** Remembers the interface language in a cookie. Anyone may call it, signed in or not. */
export const POST = defineRoute({
  route: 'POST /api/v1/locale',
  access: 'public',
  limit: 'changes',
  body: localeRequestSchema,
  handler: ({ body }) => {
    const attributes = [
      `${LOCALE_COOKIE_NAME}=${body.locale}`,
      'Path=/',
      `Max-Age=${LOCALE_COOKIE_MAX_AGE_SECONDS}`,
      'SameSite=Lax',
      'HttpOnly',
      ...(getConfig().isSecureOrigin ? ['Secure'] : []),
    ];
    return { status: 204, setCookies: [attributes.join('; ')] };
  },
});

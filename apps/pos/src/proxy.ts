import { nextProxyCookies } from 'iron-session';
import { NextResponse, type NextRequest } from 'next/server';
import { getConfig } from '@/lib/config';
import {
  decidePageAccess,
  NOT_PERMITTED_PATH,
  SESSION_ENDED_QUERY,
  SIGN_IN_PATH,
} from '@/lib/route-policy';
import {
  needsRefresh,
  openSession,
  readSealedSession,
  refreshed,
  sessionCookieName,
  type SessionData,
} from '@/lib/session';

/**
 * Runs before every page request (not for `/api` or static files). It does three things:
 * sets the nonce-based Content-Security-Policy, redirects or refuses by the route policy,
 * and refreshes the session cookie. It shares no module state with render code: it uses
 * the cookie, the environment and pure functions only.
 */
function contentSecurityPolicy(nonce: string, isDevelopment: boolean, isSecureOrigin: boolean) {
  const directives = [
    `default-src 'self'`,
    // React needs eval in development only, for its debugging overlays.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? ` 'unsafe-eval'` : ''}`,
    isDevelopment ? `style-src 'self' 'unsafe-inline'` : `style-src 'self' 'nonce-${nonce}'`,
    `img-src 'self' data:`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    ...(isSecureOrigin ? ['upgrade-insecure-requests'] : []),
  ];
  return directives.join('; ');
}

async function readSession(request: NextRequest, now: Date): Promise<SessionData | null> {
  try {
    return await readSealedSession(request.cookies.get(sessionCookieName())?.value, now);
  } catch {
    // An unreadable cookie is the same as no session.
    return null;
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const config = getConfig();
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = contentSecurityPolicy(nonce, !config.isProduction, config.isSecureOrigin);

  const now = new Date();
  const session = await readSession(request, now);
  const decision = decidePageAccess(request.nextUrl.pathname, session?.role ?? null);

  if (decision === 'sign-in') {
    const target = request.nextUrl.clone();
    target.pathname = SIGN_IN_PATH;
    // Say "your session ended" only to someone who had one.
    target.search = request.cookies.has(sessionCookieName()) ? `?${SESSION_ENDED_QUERY}` : '';
    const redirect = NextResponse.redirect(target);
    redirect.headers.set('Content-Security-Policy', csp);
    return redirect;
  }

  // Next.js reads the nonce from the request's CSP header and applies it to its scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  let response: NextResponse;
  if (decision === 'not-permitted') {
    const target = request.nextUrl.clone();
    target.pathname = NOT_PERMITTED_PATH;
    target.search = '';
    // Verified on Next.js 16.4.6: a rewrite ignores a `status` option, so this page is
    // served with 200. It contains no owner data; the API answers 403 for the same role.
    response = NextResponse.rewrite(target, { request: { headers: requestHeaders } });
  } else {
    response = NextResponse.next({ request: { headers: requestHeaders } });
  }
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('Cache-Control', 'no-store');

  if (session && needsRefresh(session, now)) {
    const handle = await openSession(nextProxyCookies(request, response), now);
    await handle.save(refreshed(session, now));
  }
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|robots.txt).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};

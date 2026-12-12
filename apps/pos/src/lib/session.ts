import 'server-only';
import {
  getIronSession,
  unsealData,
  type CookieJar,
  type CookieStore,
  type IronSession,
  type SessionOptions,
} from 'iron-session';
import { z } from 'zod';
import { ROLES, type Role } from '@/domain/permissions';
import { getConfig } from './config';

/**
 * Sessions are a sealed, stateless cookie (ADR 0005): nothing is stored on the server, so
 * visitors sharing a demo account never affect each other and sessions survive resets.
 * iron-session does the sealing and the cookie handling; this module holds the settings
 * and the shape.
 */
export const SESSION_TTL_SECONDS = 4 * 60 * 60;
/** A request later than this after the last seal re-seals it: 4 hours of inactivity (FR-3). */
export const SESSION_REFRESH_AFTER_MS = 5 * 60 * 1000;
/** However active, a session ends this long after sign-in; refreshing never extends it. */
export const SESSION_ABSOLUTE_LIFETIME_MS = 24 * 60 * 60 * 1000;

const sessionDataSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(ROLES),
  issuedAt: z.number().int(),
  refreshedAt: z.number().int(),
});
export type SessionData = z.infer<typeof sessionDataSchema>;

/** What the sealed cookie identifies. The full actor is loaded per request: `lib/actor.ts`. */
export type SessionActor = { userId: string; role: Role };

export function sessionCookieName(): string {
  // The `__Host-` prefix needs HTTPS; it stops sibling subdomains setting the cookie.
  return getConfig().isSecureOrigin ? '__Host-pos_session' : 'pos_session';
}

export function sessionOptions(): SessionOptions {
  const config = getConfig();
  return {
    cookieName: sessionCookieName(),
    password: config.sessionSecret,
    ttl: SESSION_TTL_SECONDS,
    cookieOptions: {
      httpOnly: true,
      secure: config.isSecureOrigin,
      sameSite: 'lax',
      path: '/',
    },
  };
}

/** A cookie that is malformed or past the absolute lifetime is the same as no session. */
function parseSessionData(candidate: unknown, now: Date): SessionData | null {
  const parsed = sessionDataSchema.safeParse(candidate);
  if (!parsed.success || isPastAbsoluteLifetime(parsed.data, now)) {
    return null;
  }
  return parsed.data;
}

export function isPastAbsoluteLifetime(data: SessionData, now: Date): boolean {
  return now.getTime() - data.issuedAt > SESSION_ABSOLUTE_LIFETIME_MS;
}

export type SessionHandle = {
  data: SessionData | null;
  /** Seals a new or refreshed session into the response cookie. */
  save(data: SessionData): Promise<void>;
  destroy(): void;
};

/** Opens the session on any cookie carrier iron-session supports. */
export async function openSession(
  cookies: CookieStore | CookieJar,
  now: Date,
): Promise<SessionHandle> {
  const session: IronSession<SessionData> = await getIronSession<SessionData>(
    cookies,
    sessionOptions(),
  );
  return {
    data: parseSessionData(
      {
        userId: session.userId,
        role: session.role,
        issuedAt: session.issuedAt,
        refreshedAt: session.refreshedAt,
      },
      now,
    ),
    save: async (data) => {
      Object.assign(session, data);
      await session.save();
    },
    destroy: () => session.destroy(),
  };
}

/** Reads a sealed cookie value without a response to write to (used by the proxy). */
export async function readSealedSession(
  seal: string | undefined,
  now: Date,
): Promise<SessionData | null> {
  if (!seal) {
    return null;
  }
  const config = getConfig();
  const unsealed = await unsealData<unknown>(seal, {
    password: config.sessionSecret,
    ttl: SESSION_TTL_SECONDS,
  });
  return parseSessionData(unsealed, now);
}

export function newSessionData(actor: SessionActor, now: Date): SessionData {
  return {
    userId: actor.userId,
    role: actor.role,
    issuedAt: now.getTime(),
    refreshedAt: now.getTime(),
  };
}

export function needsRefresh(data: SessionData, now: Date): boolean {
  return now.getTime() - data.refreshedAt > SESSION_REFRESH_AFTER_MS;
}

export function refreshed(data: SessionData, now: Date): SessionData {
  return { ...data, refreshedAt: now.getTime() };
}

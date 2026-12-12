import 'server-only';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { can, type Permission, type Role } from '@/domain/permissions';
import { loadActor, type Actor } from './actor';
import { getClock } from './clock';
import { getConfig } from './config';
import { clientAddressKey } from './http/client-address';
import { logger } from './logger';
import { consumeRateLimit } from './rate-limit';
import {
  NOT_PERMITTED_PATH,
  SESSION_ENDED_QUERY,
  SESSION_INVALID_QUERY,
  SIGN_IN_PATH,
} from './route-policy';
import { openSession } from './session';

/**
 * Why a page request has no usable actor. The two are different events for the visitor:
 * a session that ran out keeps the order on the device, an account that was deactivated or
 * moved does not (flow 1 7e, 04-ui-plan.md 12.1), so they land on different notices.
 */
export type PageActorResult =
  { actor: Actor } | { actor: null; reason: 'no_session' | 'session_invalid' };

/**
 * The actor of the current page request, loaded from the database (ADR 0010), with the reason
 * when there is none. Never redirects.
 */
export async function readPageActor(): Promise<PageActorResult> {
  const session = await openSession(await cookies(), getClock().now());
  if (!session.data) {
    return { actor: null, reason: 'no_session' };
  }
  try {
    return { actor: loadActor(getDb(), session.data) };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'session_invalid') {
      return { actor: null, reason: 'session_invalid' };
    }
    throw error;
  }
}

/** The sign-in address to send a request without a usable actor to. */
export function signInPathFor(reason: 'no_session' | 'session_invalid'): string {
  return `${SIGN_IN_PATH}?${reason === 'session_invalid' ? SESSION_INVALID_QUERY : SESSION_ENDED_QUERY}`;
}

/** The actor of the current page request, or `null` for any reason. Never redirects. */
export async function getPageActor(): Promise<Actor | null> {
  return (await readPageActor()).actor;
}

async function consumePageRead(): Promise<void> {
  const clientKey = clientAddressKey(await headers(), getConfig().trustedProxyHops);
  try {
    await consumeRateLimit('reads', clientKey);
  } catch (error) {
    if (error instanceof DomainError && error.details?.kind === 'rate_limit') {
      redirect(
        `${NOT_PERMITTED_PATH}?alasan=terlalu-banyak&tunggu=${error.details.retryAfterSeconds}`,
      );
    }
    throw error;
  }
}

/**
 * The authority for page access. Every page under `(app)` calls this before its query:
 * no session → the sign-in page; an account that no longer holds the session → the sign-in
 * page saying the session is no longer valid; a role without the permission → the
 * not-permitted page. It also counts the render against the caller's `reads` limit.
 *
 * Each decision is logged (security finding S-5: page requests left no trace at all, so a
 * session sweeping every owner address was invisible afterwards). The permission names the
 * page group without carrying a record id, and `redirect` throws, so the line is written
 * before the decision is acted on.
 */
export async function requirePageSession(permission: Permission): Promise<Actor> {
  const result = await readPageActor();
  if (result.actor === null) {
    logger.info('page', { permission, decision: result.reason, role: null });
    redirect(signInPathFor(result.reason));
  }
  const actor = result.actor;
  if (!can(actor.role, permission)) {
    logger.info('page', { permission, decision: 'not-permitted', role: actor.role });
    redirect(NOT_PERMITTED_PATH);
  }
  logger.info('page', { permission, decision: 'allow', role: actor.role });
  await consumePageRead();
  return actor;
}

/**
 * Runs a page's query and renders the not-found page when the record is unknown or outside
 * the actor's branch scope — the same answer for both (FR-41). The call sits outside the
 * returned JSX on purpose: a rendering error inside JSX would not be caught by a `try`.
 */
export function loadOr404<T>(read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof DomainError && error.code === 'not_found') {
      notFound();
    }
    throw error;
  }
}

export type { Actor, Role };

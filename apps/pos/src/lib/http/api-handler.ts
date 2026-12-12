import 'server-only';
import { webCookies } from 'iron-session';
import type { z } from 'zod';
import { getDb } from '@/db/client';
import { DomainError, validationError, type RateLimitBucket } from '@/domain/errors';
import { isUuid } from '@/domain/ids';
import type { Role } from '@/domain/permissions';
import { nextResetAt } from '@/domain/time';
import { LOCALE_COOKIE_NAME, resolveLocale, type Locale } from '@/messages';
import { loadActor, type Actor } from '../actor';
import { getClock } from '../clock';
import { getConfig } from '../config';
import { readLastResetAt } from '../demo-state';
import { describeError, logger } from '../logger';
import { consumeRateLimit } from '../rate-limit';
import {
  needsRefresh,
  openSession,
  refreshed,
  type SessionData,
  type SessionHandle,
} from '../session';
import { clientAddressKey } from './client-address';
import { renderError } from './errors';
import { isJsonContentType, isSameOriginRequest } from './origin';
import { fieldErrorsFromZod } from './validation';

export const MAX_BODY_BYTES = 16 * 1024;

/** What a handler asks the wrapper to do with the session cookie. */
export type SessionChange = { kind: 'start'; data: SessionData } | { kind: 'end' };

/**
 * A downloadable answer, for the one route that serves a file rather than JSON (FR-60).
 *
 * `fileName` reaches a `Content-Disposition` header, so it must not be able to carry a
 * quote, a semicolon or a line break. `domain/csv.csvFileName` strips everything but digits,
 * letters and hyphens, and `assertSafeFileName` below refuses anything else that gets here,
 * so header injection is impossible by construction rather than by review.
 */
export type FileResult = { contentType: string; fileName: string; text: string };

export type RouteResult = {
  status: 200 | 201 | 204;
  body?: unknown;
  /** Set instead of `body` to answer with a file. */
  file?: FileResult;
  session?: SessionChange;
  /** Extra cookies, as complete `Set-Cookie` values. */
  setCookies?: string[];
};

export type RouteContext<TBody, TActor> = {
  actor: TActor;
  body: TBody;
  /** Path parameters, already checked to be UUIDs. */
  params: Record<string, string>;
  /** Query parameters. Validated by the handler with a schema, like every other input. */
  searchParams: URLSearchParams;
  locale: Locale;
  now: Date;
  requestId: string;
};

type RouteDefinition<TSchema extends z.ZodType | undefined, TActor> = {
  /** The route pattern, for the log. */
  route: string;
  /** Deny by default: a route must state who may call it, or it does not compile. */
  access: TActor extends Actor ? readonly Role[] : 'public';
  limit: RateLimitBucket | null;
  body?: TSchema;
  handler: (
    context: RouteContext<TSchema extends z.ZodType ? z.infer<TSchema> : undefined, TActor>,
  ) => RouteResult | Promise<RouteResult>;
};

type NextRouteContext = { params: Promise<Record<string, string | string[] | undefined>> };
export type RouteHandler = (request: Request, context: NextRouteContext) => Promise<Response>;

const cookieLocale = (request: Request): Locale => {
  const match = new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE_NAME}=([^;]+)`).exec(
    request.headers.get('cookie') ?? '',
  );
  return resolveLocale(match?.[1]);
};

/** The early answer for a request that declares its size; `readBodyText` enforces the limit. */
function assertBodySize(request: Request): void {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new DomainError('payload_too_large');
  }
}

/**
 * Reads the body chunk by chunk and stops at the first byte over the limit, so a body
 * without a `Content-Length` (chunked transfer) is never held in memory beyond the limit.
 */
async function readBodyText(request: Request): Promise<string> {
  if (!request.body) {
    return '';
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let receivedBytes = 0;
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return text + decoder.decode();
    }
    receivedBytes += value.byteLength;
    if (receivedBytes > MAX_BODY_BYTES) {
      // Not awaited: the answer must not wait for a sender that is still sending. A failed
      // cancel leaves nothing to clean up, because the request is refused either way.
      void reader.cancel().catch(() => undefined);
      throw new DomainError('payload_too_large');
    }
    text += decoder.decode(value, { stream: true });
  }
}

async function readJsonBody(request: Request): Promise<unknown> {
  const text = await readBodyText(request);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new DomainError('malformed_request');
  }
}

function assertCsrfSafe(request: Request): void {
  if (!isSameOriginRequest(request.headers, getConfig().appOrigin)) {
    throw new DomainError('origin_rejected');
  }
  if (!isJsonContentType(request.headers)) {
    throw new DomainError('malformed_request');
  }
}

/**
 * Authentication from the seal, then the actor from the database on every request (ADR 0010).
 * A missing, inactive or branch-inactive account answers `401 session_invalid`, never `403`,
 * so a deactivated staff session stops working at the next request (FR-40).
 *
 * A public route never carries an actor, so a stale cookie cannot make the language endpoint
 * or the health check fail.
 */
function authorise(access: readonly Role[] | 'public', session: SessionData | null): Actor | null {
  if (access === 'public') {
    return null;
  }
  if (!session) {
    throw new DomainError('unauthenticated');
  }
  if (!access.includes(session.role)) {
    throw new DomainError('forbidden');
  }
  return loadActor(getDb(), session);
}

async function readParams(context: NextRouteContext): Promise<Record<string, string>> {
  const raw = await context.params;
  const params: Record<string, string> = {};
  for (const [name, value] of Object.entries(raw ?? {})) {
    // An id that is not a UUID cannot name a record.
    if (typeof value !== 'string' || !isUuid(value)) {
      throw new DomainError('not_found');
    }
    params[name] = value;
  }
  return params;
}

function parseBody<TSchema extends z.ZodType>(schema: TSchema, raw: unknown): z.infer<TSchema> {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw validationError(fieldErrorsFromZod(parsed.error, raw));
  }
  return parsed.data;
}

async function applySessionChange(
  session: SessionHandle,
  change: SessionChange | undefined,
  now: Date,
): Promise<void> {
  if (change?.kind === 'start') {
    await session.save(change.data);
  } else if (change?.kind === 'end') {
    session.destroy();
  } else if (session.data && needsRefresh(session.data, now)) {
    await session.save(refreshed(session.data, now));
  }
}

function setStandardHeaders(headers: Headers, requestId: string, now: Date): void {
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Request-Id', requestId);
  headers.set('X-Demo-Next-Reset-At', nextResetAt(now).toISOString());
  const lastResetAt = readLastResetAt();
  if (lastResetAt) {
    headers.set('X-Demo-Reset-At', lastResetAt.toISOString());
  }
}

function jsonResponse(status: number, body: unknown, headers: Headers): Response {
  if (body === undefined) {
    return new Response(null, { status, headers });
  }
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

/** Digits, letters, hyphens and one dot before the extension. Nothing a header can parse. */
const SAFE_FILE_NAME = /^[0-9A-Za-z-]+\.[0-9A-Za-z]+$/;

function fileResponse(status: number, file: FileResult, headers: Headers): Response {
  if (!SAFE_FILE_NAME.test(file.fileName)) {
    throw new Error(`Unsafe download file name: ${file.fileName}`);
  }
  headers.set('Content-Type', file.contentType);
  headers.set('Content-Disposition', `attachment; filename="${file.fileName}"`);
  // The browser must not sniff a CSV into something it can run.
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(file.text, { status, headers });
}

/**
 * Builds a route handler. Every `/api/v1` endpoint goes through here, in this order:
 * request id → body size → Origin check (non-GET) → session → role → rate limit →
 * path parameters → body schema → handler → error mapping → headers → session refresh.
 */
export function defineRoute<TSchema extends z.ZodType | undefined = undefined>(
  definition: RouteDefinition<TSchema, Actor | null> & { access: 'public' },
): RouteHandler;
export function defineRoute<TSchema extends z.ZodType | undefined = undefined>(
  definition: RouteDefinition<TSchema, Actor> & { access: readonly Role[] },
): RouteHandler;
export function defineRoute(
  // The overloads give callers precise types; inside, the two shapes are handled alike.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- see comment above
  definition: RouteDefinition<any, any>,
): RouteHandler {
  return async (request, nextContext) => {
    const requestId = crypto.randomUUID();
    const startedAt = performance.now();
    const now = getClock().now();
    const locale = cookieLocale(request);
    const headers = new Headers();
    let role: Role | null = null;
    let status = 500;

    try {
      const isMutation = request.method !== 'GET' && request.method !== 'HEAD';
      assertBodySize(request);
      if (isMutation) {
        assertCsrfSafe(request);
      }
      const session = await openSession(webCookies(request, headers), now);
      const actor = authorise(definition.access, session.data);
      role = actor?.role ?? null;
      if (definition.limit) {
        const clientKey = clientAddressKey(request.headers, getConfig().trustedProxyHops);
        await consumeRateLimit(definition.limit, clientKey);
      }
      const params = await readParams(nextContext);
      const body = definition.body
        ? parseBody(definition.body, await readJsonBody(request))
        : undefined;

      const result: RouteResult = await definition.handler({
        actor,
        body,
        params,
        searchParams: new URL(request.url).searchParams,
        locale,
        now,
        requestId,
      });

      await applySessionChange(session, result.session, now);
      for (const cookie of result.setCookies ?? []) {
        headers.append('Set-Cookie', cookie);
      }
      status = result.status;
      setStandardHeaders(headers, requestId, now);
      return result.file
        ? fileResponse(status, result.file, headers)
        : jsonResponse(status, result.body, headers);
    } catch (error) {
      const rendered = renderError(error, locale, requestId);
      status = rendered.status;
      if (status >= 500) {
        logger.error('request_failed', {
          requestId,
          route: definition.route,
          ...describeError(error),
        });
      }
      if (status === 413) {
        // The rest of the oversized body is not wanted: end the connection after the answer.
        headers.set('Connection', 'close');
      }
      if (rendered.retryAfterSeconds !== null) {
        headers.set('Retry-After', String(rendered.retryAfterSeconds));
      }
      setStandardHeaders(headers, requestId, now);
      return jsonResponse(status, rendered.body, headers);
    } finally {
      logger.info('request', {
        requestId,
        method: request.method,
        route: definition.route,
        status,
        durationMs: Math.round(performance.now() - startedAt),
        role,
      });
    }
  };
}

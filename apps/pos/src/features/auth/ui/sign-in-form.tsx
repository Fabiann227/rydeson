'use client';

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CART_STORAGE_KEY, writeStorage } from '@/components/browser-storage';
import { useMessages } from '@/components/locale-provider';
import { apiRequest } from '@/lib/api-client';
import type { DemoAccountView, SignInResponse } from '../schema';
import { AccountRow } from './account-row';

type Credentials = { signInName: string; password: string };

/**
 * The sign-in screen's interactive part (04-ui-plan.md, 13.1): one tap per demo account,
 * grouped by role, plus a plain form behind a disclosure. Both send
 * `POST /api/v1/auth/sign-in` with `signInName`. The demo passwords are public by design
 * (FR-1). The server-rendered pieces of the page are passed in so the reading order on a
 * phone stays as planned.
 */
export function SignInForm({
  accounts,
  intro,
  arrivalNotice,
  discardOrder = false,
  demoNotice,
  footer,
}: {
  /** The published accounts, with the active flag and branch name read from the database. */
  accounts: DemoAccountView[];
  intro: ReactNode;
  /** "Session ended", "signed out" or "no longer valid", when the visitor arrived that way. */
  arrivalNotice: string | null;
  /** Flow 1 7e: the account is no longer valid, so the order on this device is thrown away. */
  discardOrder?: boolean;
  demoNotice: ReactNode;
  footer: ReactNode;
}) {
  const messages = useMessages();
  const text = messages.signIn;
  const signInNameId = useId();
  const passwordId = useId();
  const alertRef = useRef<HTMLParagraphElement>(null);
  const [signInName, setSignInName] = useState('');
  const [password, setPassword] = useState('');
  const [pendingFor, setPendingFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [blockedSeconds, setBlockedSeconds] = useState(0);

  // After a 429 the actions stay unavailable until the wait the server stated is over.
  useEffect(() => {
    if (blockedSeconds <= 0) {
      return;
    }
    const timer = window.setTimeout(() => setBlockedSeconds(0), blockedSeconds * 1000);
    return () => window.clearTimeout(timer);
  }, [blockedSeconds]);

  useEffect(() => {
    if (error) {
      alertRef.current?.focus();
    }
  }, [error]);

  useEffect(() => {
    if (discardOrder) {
      writeStorage(CART_STORAGE_KEY, null);
    }
  }, [discardOrder]);

  const blocked = blockedSeconds > 0;
  const pending = pendingFor !== null;

  async function signIn(source: string, credentials: Credentials) {
    if (pending || blocked) {
      return;
    }
    setPendingFor(source);
    setError(null);
    const result = await apiRequest<SignInResponse>('POST', '/api/v1/auth/sign-in', credentials);
    if (result.ok) {
      // A full navigation, so the new session cookie is used from the first request.
      window.location.assign(result.data.redirectTo);
      return;
    }
    setPendingFor(null);
    setBlockedSeconds(result.retryAfterSeconds ?? 0);
    setError(result.error.message || text.networkError);
  }

  const owners = accounts.filter((account) => account.role === 'owner');
  const staff = accounts.filter((account) => account.role === 'staff');
  const firstActiveStaff = staff.find((account) => account.isActive)?.signInName;

  const rowsOf = (group: DemoAccountView[]) =>
    group.map((account) => (
      <AccountRow
        key={account.signInName}
        account={account}
        primary={account.role === 'owner' || account.signInName === firstActiveStaff}
        busy={pendingFor === account.signInName}
        pending={pending}
        blocked={blocked}
        onSignIn={() =>
          signIn(account.signInName, {
            signInName: account.signInName,
            password: account.password,
          })
        }
      />
    ));

  return (
    <div className="signin-grid">
      <div className="signin-intro">{intro}</div>

      <section aria-labelledby="akun-demo" className="signin-roles">
        {arrivalNotice ? (
          <p role="status" className="notice mb-4">
            {arrivalNotice}
          </p>
        ) : null}
        {error ? (
          <p ref={alertRef} role="alert" tabIndex={-1} className="notice notice-error mb-4">
            {error}
          </p>
        ) : null}

        <h2 id="akun-demo" className="sr-only">
          {text.accounts}
        </h2>
        <div className="pos-sheet px-5">
          <h3 className="pos-label pt-4">{text.groupOwner}</h3>
          <ul>{rowsOf(owners)}</ul>
          <h3 className="pos-label pt-4">{text.groupStaff}</h3>
          <ul>{rowsOf(staff)}</ul>
          <p className="text-ink-muted max-w-prose py-4 text-sm">{text.suggestion}</p>
        </div>
      </section>

      <div className="signin-notice">{demoNotice}</div>

      <details className="signin-manual pt-2">
        <summary className="text-accent flex min-h-12 items-center font-bold underline underline-offset-4">
          {text.manualSummary}
        </summary>
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void signIn('form', { signInName, password });
          }}
          className="mt-2 grid max-w-sm gap-4 pb-2"
          noValidate
        >
          <div>
            <label htmlFor={signInNameId} className="mb-1 block font-semibold">
              {text.signInNameLabel}
            </label>
            <input
              id={signInNameId}
              name="signInName"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              className="field-input font-mono"
              value={signInName}
              onChange={(event) => setSignInName(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor={passwordId} className="mb-1 block font-semibold">
              {text.passwordLabel}
            </label>
            <input
              id={passwordId}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="field-input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button
            type="submit"
            className="btn btn-outline btn-lg"
            disabled={pending}
            aria-disabled={blocked || undefined}
            aria-busy={pendingFor === 'form' || undefined}
          >
            {pendingFor === 'form' ? text.submitting : text.submit}
          </button>
        </form>
      </details>

      <div className="signin-footer">{footer}</div>
    </div>
  );
}

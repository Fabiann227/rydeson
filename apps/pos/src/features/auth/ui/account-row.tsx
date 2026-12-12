'use client';

import { useMessages } from '@/components/locale-provider';
import { formatMessage } from '@/messages';
import type { DemoAccountView } from '../schema';

/**
 * One published demo account (04-ui-plan.md, 13.1 item 3): a title plus three facts and one
 * action, as a ruled list row — not a card. The deactivated account is the last row, with no
 * button, because it is the one place the inactive state is shown from outside the system.
 */
export function AccountRow({
  account,
  primary,
  busy,
  pending,
  blocked,
  onSignIn,
}: {
  account: DemoAccountView;
  /** The one action the plan marks as primary in its group. */
  primary: boolean;
  busy: boolean;
  /** True while any sign-in is in flight. */
  pending: boolean;
  /** True while the sign-in rate limit is in force. */
  blocked: boolean;
  onSignIn: () => void;
}) {
  const messages = useMessages();
  const text = messages.signIn;
  const isOwner = account.role === 'owner';
  const title = isOwner
    ? messages.roles.owner
    : formatMessage(text.staffAt, { branch: account.branchName ?? '' });

  return (
    <li
      className={`border-line flex flex-col gap-3 border-t py-4 ${
        account.isActive ? '' : 'text-ink-muted'
      }`}
    >
      <div className="min-w-0">
        <h4 className="font-bold">
          {title}
          {account.isActive ? null : (
            <span className="ml-2 font-bold">{messages.branches.inactive}</span>
          )}
        </h4>
        <p className="mt-1 max-w-prose text-sm">
          {isOwner ? text.ownerTry : account.isActive ? text.staffTry : text.accountInactive}
        </p>
        {/* The labels sit above their values below 640 px: a sign-in name is one long word
            and a two-column row would set the sheet's minimum width wider than a phone. */}
        <dl className="mt-3 space-y-2 text-sm sm:space-y-1">
          <div className="sm:flex sm:gap-4">
            <dt className="text-ink-muted sm:w-24 sm:shrink-0">{text.signInNameLabel}</dt>
            <dd className="min-w-0 font-mono break-words">{account.signInName}</dd>
          </div>
          <div className="sm:flex sm:gap-4">
            <dt className="text-ink-muted sm:w-24 sm:shrink-0">{text.passwordLabel}</dt>
            <dd className="min-w-0 font-mono break-words">{account.password}</dd>
          </div>
        </dl>
      </div>
      {account.isActive ? (
        <button
          type="button"
          className={`btn btn-lg w-full self-start sm:w-auto ${primary ? 'btn-primary' : 'btn-outline'}`}
          disabled={pending}
          aria-disabled={blocked || undefined}
          aria-busy={busy || undefined}
          onClick={onSignIn}
        >
          {busy
            ? text.submitting
            : isOwner
              ? text.signInAsOwner
              : formatMessage(text.signInAsStaff, { branch: account.branchName ?? '' })}
        </button>
      ) : null}
    </li>
  );
}

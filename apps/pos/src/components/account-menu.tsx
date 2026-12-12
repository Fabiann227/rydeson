'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Role } from '@/domain/permissions';
import { formatMessage } from '@/messages';
import { useMessages } from './locale-provider';
import { useSignOut } from './use-sign-out';

/**
 * "Akun" (04-ui-plan.md, 11.1 and 11.2): a disclosure holding who is signed in, the one
 * sentence explaining why the branch cannot be changed here, and the two actions that end the
 * session. A disclosure, not a dialog — nothing in this product traps focus. `Esc` closes it
 * and returns focus to the toggle.
 */
export function AccountMenu({
  role,
  displayName,
  branchName,
  branchCode,
  size,
}: {
  role: Role;
  displayName: string;
  branchName: string | null;
  branchCode: string | null;
  /** `lg` is the counter room's 48 px target; `md` is the office room's 44 px. */
  size: 'lg' | 'md';
}) {
  const messages = useMessages();
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const { signOut, pending, failed } = useSignOut();

  function close() {
    setOpen(false);
    toggleRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      close();
    }
  }

  return (
    <div className="relative" onKeyDown={onKeyDown}>
      <button
        ref={toggleRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        className={`btn btn-outline shadow-lift whitespace-nowrap ${size === 'lg' ? 'btn-lg' : ''}`}
        onClick={() => setOpen(!open)}
      >
        {messages.shell.account}
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="pos-card text-ink shadow-raised absolute top-full right-0 z-40 mt-2 w-72 p-4"
      >
        <p className="font-semibold">{displayName}</p>
        <p className="text-ink-muted text-sm">{messages.roles[role]}</p>
        <p className="text-ink-muted mt-2 text-sm">
          {role === 'staff' && branchName && branchCode
            ? formatMessage(messages.counter.staffBranchNote, {
                name: branchName,
                code: branchCode,
              })
            : messages.counter.ownerBranchNote}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            className="btn btn-outline"
            disabled={pending}
            onClick={() => signOut('switch-role')}
          >
            {messages.shell.switchRole}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            disabled={pending}
            onClick={() => signOut('sign-out')}
          >
            {messages.shell.signOut}
          </button>
        </div>
        {failed ? (
          <p role="alert" className="notice notice-error mt-3">
            {messages.shell.signOutFailed}
          </p>
        ) : null}
      </div>
    </div>
  );
}

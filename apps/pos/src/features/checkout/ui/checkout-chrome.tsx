'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import type { Role } from '@/domain/permissions';
import { formatMessage } from '@/messages';

/**
 * The confirmation row of mode `selesai` (04-ui-plan.md, 13.2.4), above the board: the sale
 * number, and the one line that makes the second journey happen — the hint that this sale can
 * now be seen from the owner's side.
 */
export function SavedRow({
  saleNumber,
  role,
  onSwitchRole,
  className,
}: {
  saleNumber: string;
  role: Role;
  onSwitchRole: () => void;
  className: string;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  return (
    <div className={`pos-card mx-4 mb-3 px-4 py-3 ${className}`}>
      <p data-sale-saved tabIndex={-1} className="text-success font-bold">
        {formatMessage(text.saleSaved, { number: saleNumber })}
      </p>
      <p className="text-sm">
        <strong className="text-sim font-bold">{messages.common.demoPrefix}</strong>{' '}
        {role === 'owner' ? (
          <>
            {text.hintOwner}{' '}
            <Link href="/dasbor" className="pos-link">
              {messages.nav.dashboard}
            </Link>
          </>
        ) : (
          <>
            {text.hintStaff}{' '}
            <button type="button" className="pos-link" onClick={onSwitchRole}>
              {messages.shell.switchRole}
            </button>
          </>
        )}
      </p>
    </div>
  );
}

/**
 * What the owner sees under Kasir's heading: which branch this sale lands in, and the way
 * back to the chooser. Changing branch with a non-empty order asks once, in place (13.2.7).
 */
export function OwnerBranchNotice({
  branchName,
  hasOrder,
  onLeave,
}: {
  branchName: string;
  hasOrder: boolean;
  /** Clears the order and returns to the branch chooser. */
  onLeave: () => void;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [asking, setAsking] = useState(false);

  return (
    <div className="max-w-prose">
      <p className="notice notice-sim">
        {formatMessage(text.sellingAsOwner, { branch: branchName })}
      </p>
      {asking ? (
        <InlineConfirm
          heading={text.changeBranchHeading}
          consequence={text.changeBranchConsequence}
          confirmLabel={text.changeBranchConfirm}
          busyLabel={messages.common.saving}
          onConfirm={onLeave}
          onCancel={() => {
            setAsking(false);
            triggerRef.current?.focus();
          }}
        />
      ) : (
        <button
          ref={triggerRef}
          type="button"
          className="btn btn-text btn-lg -ml-3"
          onClick={() => (hasOrder ? setAsking(true) : onLeave())}
        >
          {text.changeBranch}
        </button>
      )}
    </div>
  );
}

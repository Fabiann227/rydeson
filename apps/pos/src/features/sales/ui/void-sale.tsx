'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { callApi } from '@/components/client-api';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import { VOID_REASONS, type SaleStatus, type VoidReason } from '@/domain/sale';
import { formatMessage } from '@/messages';

/**
 * Void by the owner (FR-28), inline in the transaction detail and never a dialog: one
 * explicit confirmation that states the consequence — the branch the stock returns to and the
 * business date whose figures change — and needs a reason from the fixed list.
 */
export function VoidSale({
  saleId,
  saleNumber,
  status,
  branchName,
  businessDate,
}: {
  saleId: string;
  saleNumber: string;
  status: SaleStatus;
  branchName: string;
  /** The sale's business date, already formatted. */
  businessDate: string;
}) {
  const messages = useMessages();
  const text = messages.sales;
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<VoidReason | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function cancel() {
    setOpen(false);
    setReason(null);
    setError(null);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  async function confirm() {
    if (reason === null) {
      // The reason is already on screen, under the button that points at it.
      return;
    }
    setSaving(true);
    setError(null);
    const result = await callApi('POST', `/api/v1/sales/${saleId}/void`, { reason });
    setSaving(false);
    if (result.ok) {
      setOpen(false);
      setDone(formatMessage(text.voidDone, { number: saleNumber, branch: branchName }));
      router.refresh();
      return;
    }
    if (result.error.code === 'sale_already_void') {
      setOpen(false);
      setDone(result.error.message);
      router.refresh();
      return;
    }
    setError(result.error.message || text.voidFailed);
  }

  return (
    <div className="mt-6 print:hidden">
      <p role="status" className={done ? 'notice notice-success' : 'sr-only'}>
        {done ?? ''}
      </p>

      {status === 'completed' && !open && !done ? (
        <button
          ref={triggerRef}
          type="button"
          className="btn btn-danger-outline"
          onClick={() => setOpen(true)}
        >
          {text.voidTrigger}
        </button>
      ) : null}

      {status === 'completed' && open ? (
        <InlineConfirm
          heading={text.voidHeading}
          consequence={formatMessage(text.voidConsequence, {
            branch: branchName,
            date: businessDate,
          })}
          confirmLabel={text.voidConfirm}
          busyLabel={text.voiding}
          destructive
          busy={saving}
          error={error}
          blockedReason={reason === null ? text.voidChooseReason : null}
          onConfirm={confirm}
          onCancel={cancel}
        >
          <fieldset className="mt-3" disabled={saving}>
            <legend className="text-sm font-semibold">{text.voidReason}</legend>
            {VOID_REASONS.map((option) => (
              <label key={option} className="flex min-h-11 items-center gap-3">
                <input
                  type="radio"
                  name="alasan-batal"
                  value={option}
                  checked={reason === option}
                  onChange={() => {
                    setReason(option);
                    setError(null);
                  }}
                  className="accent-accent size-5"
                />
                {messages.voidReasons[option]}
              </label>
            ))}
          </fieldset>
        </InlineConfirm>
      ) : null}
    </div>
  );
}

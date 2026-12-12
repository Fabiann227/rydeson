'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { callApi } from '@/components/client-api';
import { date as formatDate, money, signedMoney } from '@/components/format';
import { FieldGroup, Choice } from '@/components/form-field';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import {
  DEPOSIT_REJECT_REASONS,
  type DepositDecision,
  type DepositRejectReason,
} from '@/domain/cash';
import type { Locale } from '@/domain/format';
import { formatMessage } from '@/messages';
import type { DepositResponse, DepositView } from '../schema';

/**
 * The owner's decision on one deposit (FR-51; 04-ui-plan.md 13.19).
 *
 * `expectedCashAmount` is the figure this page rendered and travels with the request. When a
 * void or a late expense has moved it since, the server answers `409 expected_cash_changed`
 * and the message states the new figure and the new variance; the page is then reloaded and
 * the decision must be made again (flow 3 3c). Rejecting needs a reason from the fixed list,
 * and the confirming button says so while none is chosen (flow 3 3b).
 */
export function DepositDecisionForm({
  deposit,
  expectedCashAmount,
  currentVarianceAmount,
  locale,
}: {
  deposit: DepositView;
  expectedCashAmount: number;
  currentVarianceAmount: number;
  locale: Locale;
}) {
  const messages = useMessages();
  const text = messages.deposits;
  const router = useRouter();
  const [decision, setDecision] = useState<DepositDecision>('confirm');
  const [reason, setReason] = useState<DepositRejectReason | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const blocked = decision === 'reject' && reason === null;

  async function confirm() {
    if (blocked) {
      return;
    }
    setSaving(true);
    setError(null);
    const result = await callApi<DepositResponse>('POST', `/api/v1/deposits/${deposit.id}/decide`, {
      decision,
      ...(decision === 'reject' && reason !== null ? { rejectReason: reason } : {}),
      expectedCashAmount,
    });
    setSaving(false);
    if (result.ok) {
      setOpen(false);
      setDone(
        formatMessage(text.decided, {
          status: messages.depositStatuses[result.data.deposit.status],
        }),
      );
      router.refresh();
      return;
    }
    if (
      result.error.code === 'deposit_already_decided' ||
      result.error.code === 'expected_cash_changed'
    ) {
      setOpen(false);
      setDone(result.error.message);
      router.refresh();
      return;
    }
    setError(result.error.message || messages.common.saveFailed);
  }

  if (deposit.status !== 'submitted') {
    return (
      <p role="status" className="notice">
        {done ?? text.simulatedMessage}
      </p>
    );
  }

  return (
    <div>
      <p role="status" className={done ? 'notice notice-success' : 'sr-only'}>
        {done ?? ''}
      </p>

      <div className="max-w-md">
        <p className="mb-1 text-sm font-semibold">{text.decisionLabel}</p>
        <Segmented
          legend={text.decisionLabel}
          name="keputusan"
          value={decision}
          disabled={saving}
          options={[
            { value: 'confirm', label: text.confirm },
            { value: 'reject', label: text.reject },
          ]}
          onChange={(next) => {
            setDecision(next);
            setError(null);
          }}
        />
      </div>

      {decision === 'reject' ? (
        <div className="mt-4 max-w-md">
          <FieldGroup legend={text.rejectReasonLabel}>
            {DEPOSIT_REJECT_REASONS.map((option) => (
              <Choice
                key={option}
                type="radio"
                name="alasan-tolak"
                checked={reason === option}
                disabled={saving}
                onChange={() => setReason(option)}
              >
                {messages.depositRejectReasons[option]}
              </Choice>
            ))}
          </FieldGroup>
        </div>
      ) : null}

      {open ? (
        <InlineConfirm
          heading={decision === 'confirm' ? text.confirmHeading : text.rejectHeading}
          consequence={formatMessage(
            decision === 'confirm' ? text.confirmConsequence : text.rejectConsequence,
            {
              amount: money(deposit.amount),
              date: formatDate(deposit.businessDate, locale),
              branch: deposit.branchName,
              variance: signedMoney(currentVarianceAmount),
            },
          )}
          confirmLabel={decision === 'confirm' ? text.confirmAction : text.rejectAction}
          busyLabel={messages.common.saving}
          destructive={decision === 'reject'}
          busy={saving}
          error={error}
          blockedReason={blocked ? text.rejectBlocked : null}
          onConfirm={confirm}
          onCancel={() => {
            setOpen(false);
            setError(null);
          }}
        />
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={`btn ${decision === 'confirm' ? 'btn-primary' : 'btn-danger-outline'}`}
            aria-disabled={blocked ? true : undefined}
            aria-describedby={blocked ? 'setoran-terhalang' : undefined}
            onClick={() => (blocked ? undefined : setOpen(true))}
          >
            {decision === 'confirm' ? text.confirmAction : text.rejectAction}
          </button>
          {blocked ? (
            <p id="setoran-terhalang" className="text-ink-muted text-sm">
              {text.rejectBlocked}
            </p>
          ) : null}
        </div>
      )}
      <p className="text-ink-muted mt-4 max-w-prose text-sm">{text.simulatedMessage}</p>
    </div>
  );
}

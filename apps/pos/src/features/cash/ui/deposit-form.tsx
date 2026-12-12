'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField, MoneyInput } from '@/components/form-field';
import { signedMoney } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import {
  depositVariance,
  MAX_DEPOSIT_AMOUNT,
  MAX_EXPENSE_NOTE_LENGTH,
  MAX_REASON_LENGTH,
  requiresSurplusReason,
  MIN_REASON_LENGTH,
} from '@/domain/cash';
import { formatMessage } from '@/messages';
import type { DepositResponse, ExpectedCashBreakdown } from '../schema';

/**
 * Kirim setoran (FR-50, FR-51; 04-ui-plan.md 13.6). The amount, the live variance with the
 * word that carries its meaning, and — when the surplus guard applies — the reason that must
 * be written before the button becomes available (flow 2 4b).
 *
 * `expectedCashAmount` travels with the request: it is the figure this page rendered. If a
 * sale was voided or an expense recorded since, the server answers `409` and the message says
 * what the figure became, so nothing is stored against an arithmetic nobody saw.
 */
export function DepositForm({ expected }: { expected: ExpectedCashBreakdown }) {
  const messages = useMessages();
  const text = messages.deposits;
  const router = useRouter();
  const depositId = useRef<string | null>(null);
  const [digits, setDigits] = useState('');
  const [note, setNote] = useState('');
  const [surplusReason, setSurplusReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const amount = digits === '' ? 0 : Number(digits);
  const variance = depositVariance(amount, expected.expectedCashAmount);
  const needsReason = requiresSurplusReason(amount, expected.cashSalesAmount);
  const reasonTooShort = surplusReason.trim().length < MIN_REASON_LENGTH;
  const blocked = needsReason && reasonTooShort;
  const varianceWord = variance === 0 ? text.match : variance < 0 ? text.short : text.over;

  function touch() {
    depositId.current = null;
    setAmountError(null);
    setFormError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (amount > MAX_DEPOSIT_AMOUNT) {
      setAmountError(text.amountHelp);
      return;
    }
    if (blocked) {
      return;
    }
    depositId.current ??= crypto.randomUUID();
    setSaving(true);
    const result = await callApi<DepositResponse>('POST', '/api/v1/deposits', {
      id: depositId.current,
      amount,
      note,
      ...(needsReason ? { surplusReason: surplusReason.trim() } : {}),
      expectedCashAmount: expected.expectedCashAmount,
    });
    setSaving(false);
    if (result.ok) {
      depositId.current = null;
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4">
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <FormField
        id="setoran-jumlah"
        label={text.amountLabel}
        help={text.amountHelp}
        error={amountError}
      >
        <MoneyInput
          id="setoran-jumlah"
          digits={digits}
          disabled={saving}
          invalid={Boolean(amountError)}
          describedBy={describedBy('setoran-jumlah', true, Boolean(amountError))}
          onDigits={(next) => {
            setDigits(next);
            touch();
          }}
        />
      </FormField>

      <p aria-live="polite" className="pos-num">
        <span className="font-semibold">{varianceWord}</span>{' '}
        {formatMessage(text.variance, { amount: signedMoney(variance) })}
      </p>

      {needsReason ? (
        <FormField id="setoran-alasan" label={text.surplusLabel} help={text.surplusHelp}>
          <textarea
            id="setoran-alasan"
            className="field-input"
            rows={3}
            maxLength={MAX_REASON_LENGTH}
            value={surplusReason}
            disabled={saving}
            aria-describedby={describedBy('setoran-alasan', true, false)}
            onChange={(event) => {
              setSurplusReason(event.target.value);
              touch();
            }}
          />
        </FormField>
      ) : null}

      <FormField id="setoran-catatan" label={text.noteLabel}>
        <input
          id="setoran-catatan"
          type="text"
          className="field-input"
          maxLength={MAX_EXPENSE_NOTE_LENGTH}
          value={note}
          disabled={saving}
          onChange={(event) => {
            setNote(event.target.value);
            touch();
          }}
        />
      </FormField>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving}
          aria-disabled={blocked ? true : undefined}
          aria-describedby={blocked ? 'setoran-terhalang' : undefined}
        >
          {saving ? messages.common.saving : text.submit}
        </button>
        {blocked ? (
          <p id="setoran-terhalang" className="text-ink-muted text-sm">
            {text.surplusBlocked}
          </p>
        ) : (
          <p className="text-ink-muted text-sm">{text.fromSession}</p>
        )}
      </div>
    </form>
  );
}

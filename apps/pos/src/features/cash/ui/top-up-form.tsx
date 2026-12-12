'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField, MoneyInput } from '@/components/form-field';
import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { MAX_EXPENSE_AMOUNT, MAX_EXPENSE_NOTE_LENGTH } from '@/domain/cash';
import { formatMessage } from '@/messages';
import type { PettyCashTopUpResponse } from '../schema';

/**
 * FR-49: the owner puts money into one branch's petty cash (04-ui-plan.md 13.18). Money only
 * ever leaves petty cash as an expense, so this form has no direction: the one control is the
 * amount, and the balance after it is stated when it is saved.
 */
export function TopUpForm({ branchId, branchName }: { branchId: string; branchName: string }) {
  const messages = useMessages();
  const text = messages.pettyCash;
  const router = useRouter();
  const entryId = useRef<string | null>(null);
  const [digits, setDigits] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function touch() {
    entryId.current = null;
    setAmountError(null);
    setFormError(null);
    setSaved(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = digits === '' ? null : Number(digits);
    if (amount === null || amount < 1 || amount > MAX_EXPENSE_AMOUNT) {
      setAmountError(text.errorAmount);
      return;
    }
    entryId.current ??= crypto.randomUUID();
    setSaving(true);
    const result = await callApi<PettyCashTopUpResponse>('POST', '/api/v1/petty-cash-entries', {
      id: entryId.current,
      branchId,
      amount,
      note,
    });
    setSaving(false);
    if (result.ok) {
      entryId.current = null;
      setDigits('');
      setNote('');
      setSaved(
        formatMessage(text.saved, {
          amount: money(amount),
          balance: money(result.data.balanceAmount),
        }),
      );
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-md space-y-4">
      <h3 className="text-base font-semibold">{`${text.formHeading} — ${branchName}`}</h3>
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <FormField
        id="topup-jumlah"
        label={text.amountLabel}
        help={text.amountHelp}
        error={amountError}
      >
        <MoneyInput
          id="topup-jumlah"
          digits={digits}
          disabled={saving}
          invalid={Boolean(amountError)}
          describedBy={describedBy('topup-jumlah', true, Boolean(amountError))}
          onDigits={(next) => {
            setDigits(next);
            touch();
          }}
        />
      </FormField>

      <FormField id="topup-catatan" label={text.noteLabel}>
        <input
          id="topup-catatan"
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

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? messages.common.saving : text.submit}
      </button>
    </form>
  );
}

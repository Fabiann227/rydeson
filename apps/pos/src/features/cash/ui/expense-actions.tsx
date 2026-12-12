'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField, MoneyInput } from '@/components/form-field';
import { date as formatDate, money } from '@/components/format';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import type { Locale } from '@/domain/format';
import {
  EXPENSE_CATEGORIES,
  MAX_EXPENSE_AMOUNT,
  MAX_EXPENSE_NOTE_LENGTH,
  MAX_REASON_LENGTH,
  MIN_REASON_LENGTH,
  type ExpenseCategory,
} from '@/domain/cash';
import { formatMessage } from '@/messages';
import type { ExpenseResponse, ExpenseView } from '../schema';

/**
 * The owner's two actions on one recorded expense (FR-48; 04-ui-plan.md 13.20): edit it in
 * place, or void it behind an `InlineConfirm` that states the consequence — a voided expense
 * stops counting towards the expected cash of its branch and date.
 *
 * The amount and the source of an expense paid from petty cash are not offered at all, and
 * the reason why is on screen: its ledger row is append-only, so the correction is a void and
 * a new expense. The server refuses the same change with `petty_cash_locked`.
 */
export function ExpenseActions({ expense, locale }: { expense: ExpenseView; locale: Locale }) {
  const messages = useMessages();
  const text = messages.expenses;
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [mode, setMode] = useState<'closed' | 'edit' | 'void'>('closed');
  const [category, setCategory] = useState<ExpenseCategory>(expense.category);
  const [digits, setDigits] = useState(String(expense.amount));
  const [note, setNote] = useState(expense.note);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const fromPettyCash = expense.source === 'petty_cash';
  const amount = digits === '' ? null : Number(digits);

  function close() {
    setMode('closed');
    setError(null);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  }

  async function save() {
    if (!fromPettyCash && (amount === null || amount < 1 || amount > MAX_EXPENSE_AMOUNT)) {
      setError(text.errorAmount);
      return;
    }
    setSaving(true);
    setError(null);
    const result = await callApi<ExpenseResponse>('PATCH', `/api/v1/expenses/${expense.id}`, {
      category,
      note,
      ...(fromPettyCash ? {} : { amount }),
    });
    setSaving(false);
    if (result.ok) {
      setMode('closed');
      setDone(formatMessage(text.updated, { amount: money(result.data.expense.amount) }));
      router.refresh();
      return;
    }
    setError(result.error.message || messages.common.saveFailed);
  }

  async function voidExpense() {
    if (reason.trim().length < MIN_REASON_LENGTH) {
      return;
    }
    setSaving(true);
    setError(null);
    const result = await callApi<ExpenseResponse>('POST', `/api/v1/expenses/${expense.id}/void`, {
      reason: reason.trim(),
    });
    setSaving(false);
    if (result.ok) {
      setMode('closed');
      setDone(formatMessage(text.voided, { amount: money(expense.amount) }));
      router.refresh();
      return;
    }
    if (result.error.code === 'expense_already_void') {
      setMode('closed');
      setDone(result.error.message);
      router.refresh();
      return;
    }
    setError(result.error.message || messages.common.saveFailed);
  }

  if (expense.status === 'void') {
    return (
      <span className="text-ink-muted text-sm">
        {expense.voidedBy === null || expense.voidReason === null
          ? messages.common.none
          : expense.voidReason}
      </span>
    );
  }

  return (
    // `relative` on purpose: the live region below is `sr-only`, which is absolutely
    // positioned, and this cell sits inside a horizontally scrolling table. Without a
    // positioned ancestor the hidden element is placed against the page instead of the
    // scroller and makes the whole document scroll sideways at 360 px.
    <div className="relative">
      <p role="status" className={done ? 'notice notice-success' : 'sr-only'}>
        {done ?? ''}
      </p>

      {mode === 'closed' && done === null ? (
        <span className="flex flex-wrap gap-2">
          <button
            ref={triggerRef}
            type="button"
            className="btn btn-text"
            onClick={() => setMode('edit')}
          >
            {text.edit}
          </button>
          <button type="button" className="btn btn-text" onClick={() => setMode('void')}>
            {text.void}
          </button>
        </span>
      ) : null}

      {mode === 'edit' ? (
        <div className="border-line mt-2 border-t pt-3">
          <h3 className="font-bold">{text.editHeading}</h3>
          <div className="mt-2 space-y-3">
            <FormField id={`ubah-kategori-${expense.id}`} label={text.categoryLabel}>
              <select
                id={`ubah-kategori-${expense.id}`}
                className="field-input"
                value={category}
                disabled={saving}
                onChange={(event) => setCategory(event.target.value as ExpenseCategory)}
              >
                {EXPENSE_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {messages.expenseCategories[option]}
                  </option>
                ))}
              </select>
            </FormField>

            {fromPettyCash ? (
              <p className="notice notice-warning">{text.pettyCashLocked}</p>
            ) : (
              <FormField
                id={`ubah-jumlah-${expense.id}`}
                label={text.amountLabel}
                help={text.amountHelp}
              >
                <MoneyInput
                  id={`ubah-jumlah-${expense.id}`}
                  digits={digits}
                  disabled={saving}
                  describedBy={describedBy(`ubah-jumlah-${expense.id}`, true, false)}
                  onDigits={setDigits}
                />
              </FormField>
            )}

            <FormField id={`ubah-catatan-${expense.id}`} label={text.noteLabel}>
              <input
                id={`ubah-catatan-${expense.id}`}
                type="text"
                className="field-input"
                maxLength={MAX_EXPENSE_NOTE_LENGTH}
                value={note}
                disabled={saving}
                onChange={(event) => setNote(event.target.value)}
              />
            </FormField>

            {error ? (
              <p role="alert" className="notice notice-error">
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-primary" disabled={saving} onClick={save}>
                {saving ? messages.common.saving : text.editSubmit}
              </button>
              <button type="button" className="btn btn-outline" disabled={saving} onClick={close}>
                {messages.common.neverMind}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {mode === 'void' ? (
        <InlineConfirm
          heading={text.voidHeading}
          consequence={formatMessage(text.voidConsequence, {
            date: formatDate(expense.businessDate, locale),
            branch: expense.branchName,
          })}
          confirmLabel={text.voidConfirm}
          busyLabel={messages.common.saving}
          destructive
          busy={saving}
          error={error}
          blockedReason={reason.trim().length < MIN_REASON_LENGTH ? text.voidBlocked : null}
          onConfirm={voidExpense}
          onCancel={close}
        >
          <div className="mt-3">
            <FormField
              id={`batal-alasan-${expense.id}`}
              label={text.voidReasonLabel}
              help={text.voidReasonHelp}
            >
              <input
                id={`batal-alasan-${expense.id}`}
                type="text"
                className="field-input"
                maxLength={MAX_REASON_LENGTH}
                value={reason}
                disabled={saving}
                aria-describedby={describedBy(`batal-alasan-${expense.id}`, true, false)}
                onChange={(event) => setReason(event.target.value)}
              />
            </FormField>
          </div>
        </InlineConfirm>
      ) : null}
    </div>
  );
}

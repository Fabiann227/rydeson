'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField, MoneyInput } from '@/components/form-field';
import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import {
  EXPENSE_CATEGORIES,
  EXPENSE_SOURCES,
  MAX_EXPENSE_AMOUNT,
  MAX_EXPENSE_NOTE_LENGTH,
  pettyCashAfter,
  type ExpenseCategory,
  type ExpenseSource,
} from '@/domain/cash';
import { formatMessage } from '@/messages';
import type { ExpenseResponse } from '../schema';

/**
 * Record an expense (FR-48, FR-49; 04-ui-plan.md 13.5). The same form serves the branch's own
 * screen and the owner's, which adds a branch select — plan 13.20 asks for exactly that.
 *
 * The petty-cash refusal is stated **before** sending when the balance is known, with the
 * balance and the way out ("choose From the till"); the server refuses it again under the
 * guarded update, which is the authority.
 */
export function ExpenseForm({
  branches,
  branchId,
  pettyCashBalanceAmount,
  dateLabel,
}: {
  /** The branches the owner may record for; empty on the staff screen. */
  branches: { id: string; name: string }[];
  /** The branch of the session, on the staff screen. */
  branchId: string | null;
  /** The petty-cash balance of that branch, when exactly one branch is in play. */
  pettyCashBalanceAmount: number | null;
  /** Today, already formatted: the field is read-only and the clock is the server's. */
  dateLabel: string;
}) {
  const messages = useMessages();
  const text = messages.expenses;
  const router = useRouter();
  const expenseId = useRef<string | null>(null);
  const [branch, setBranch] = useState(branchId ?? '');
  const [category, setCategory] = useState<ExpenseCategory | ''>('');
  const [digits, setDigits] = useState('');
  const [source, setSource] = useState<ExpenseSource>('till');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const amount = digits === '' ? null : Number(digits);
  const wouldGoBelowZero =
    source === 'petty_cash' &&
    amount !== null &&
    pettyCashBalanceAmount !== null &&
    pettyCashAfter(pettyCashBalanceAmount, -amount) === 'below_zero';

  /** A changed expense is a new expense: it must not reuse the id of a failed attempt. */
  function touch() {
    expenseId.current = null;
    setFieldErrors({});
    setFormError(null);
    setSaved(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    if (branches.length > 0 && branch === '') {
      problems.branchId = text.errorBranch;
    }
    if (category === '') {
      problems.category = text.errorCategory;
    }
    if (amount === null || amount < 1 || amount > MAX_EXPENSE_AMOUNT) {
      problems.amount = text.errorAmount;
    } else if (wouldGoBelowZero && pettyCashBalanceAmount !== null) {
      problems.amount = formatMessage(text.errorPettyCash, {
        balance: money(pettyCashBalanceAmount),
      });
    }
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      return;
    }

    expenseId.current ??= crypto.randomUUID();
    setSaving(true);
    const result = await callApi<ExpenseResponse>('POST', '/api/v1/expenses', {
      id: expenseId.current,
      ...(branches.length > 0 ? { branchId: branch } : {}),
      category,
      amount,
      source,
      note,
    });
    setSaving(false);
    if (result.ok) {
      expenseId.current = null;
      setDigits('');
      setNote('');
      setCategory('');
      setSaved(formatMessage(text.saved, { amount: money(result.data.expense.amount) }));
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4">
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <div>
        <p className="mb-1 text-sm font-semibold">{text.dateLabel}</p>
        <p className="pos-num">{dateLabel}</p>
        <p className="text-ink-muted mt-1 text-sm">{text.intro}</p>
      </div>

      {branches.length > 0 ? (
        <FormField id="pengeluaran-cabang" label={text.branchLabel} error={fieldErrors.branchId}>
          <select
            id="pengeluaran-cabang"
            className="field-input"
            value={branch}
            disabled={saving}
            aria-invalid={fieldErrors.branchId ? true : undefined}
            onChange={(event) => {
              setBranch(event.target.value);
              touch();
            }}
          >
            <option value="">{text.branchPlaceholder}</option>
            {branches.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}

      <FormField id="pengeluaran-kategori" label={text.categoryLabel} error={fieldErrors.category}>
        <select
          id="pengeluaran-kategori"
          className="field-input"
          value={category}
          disabled={saving}
          aria-invalid={fieldErrors.category ? true : undefined}
          onChange={(event) => {
            setCategory(event.target.value as ExpenseCategory);
            touch();
          }}
        >
          <option value="">{text.categoryPlaceholder}</option>
          {EXPENSE_CATEGORIES.map((option) => (
            <option key={option} value={option}>
              {messages.expenseCategories[option]}
            </option>
          ))}
        </select>
      </FormField>

      <FormField
        id="pengeluaran-jumlah"
        label={text.amountLabel}
        help={text.amountHelp}
        error={fieldErrors.amount}
      >
        <MoneyInput
          id="pengeluaran-jumlah"
          digits={digits}
          invalid={Boolean(fieldErrors.amount)}
          disabled={saving}
          describedBy={describedBy('pengeluaran-jumlah', true, Boolean(fieldErrors.amount))}
          onDigits={(next) => {
            setDigits(next);
            touch();
          }}
        />
      </FormField>

      <div>
        <p className="mb-1 text-sm font-semibold" id="pengeluaran-sumber">
          {text.sourceLabel}
        </p>
        <Segmented
          legend={text.sourceLabel}
          name="sumber"
          value={source}
          disabled={saving}
          options={EXPENSE_SOURCES.map((option) => ({
            value: option,
            label: messages.expenseSources[option],
          }))}
          onChange={(next) => {
            setSource(next);
            touch();
          }}
        />
        {pettyCashBalanceAmount !== null ? (
          <p className="text-ink-muted mt-1 text-sm">
            {text.pettyCashHere}: <span className="pos-num">{money(pettyCashBalanceAmount)}</span>
          </p>
        ) : null}
      </div>

      <FormField id="pengeluaran-catatan" label={text.noteLabel} help={text.noteHelp}>
        <input
          id="pengeluaran-catatan"
          type="text"
          className="field-input"
          maxLength={MAX_EXPENSE_NOTE_LENGTH}
          value={note}
          disabled={saving}
          aria-describedby={describedBy('pengeluaran-catatan', true, false)}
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

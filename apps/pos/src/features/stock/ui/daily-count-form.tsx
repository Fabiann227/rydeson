'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy } from '@/components/form-field';
import { date as formatDate, quantity, signedQuantity } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import type { Locale } from '@/domain/format';
import { MAX_COUNTED_QUANTITY, isVarianceTooLarge, variance } from '@/domain/stock';
import { formatMessage } from '@/messages';
import type { DailyCountResponse, DailyCountRow } from '../schema';

/**
 * The branch's count sheet (04-ui-plan.md 13.4): one row per tracked product, the recorded
 * quantity beside a field for what is on the shelf, and the difference computed live.
 *
 * The rule is stated before the work, not after it fails: the sheet changes no stock. The
 * submit button stays focusable while counts are missing and says how many are left, rather
 * than being disabled without a reason (WCAG 3.3.1, plan §12.1).
 */
export function DailyCountForm({
  branchId,
  businessDate,
  rows,
  locale,
}: {
  branchId: string;
  businessDate: string;
  rows: DailyCountRow[];
  locale: Locale;
}) {
  const messages = useMessages();
  const text = messages.dailyCount;
  const router = useRouter();
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const countId = useState(() => crypto.randomUUID())[0];

  const missing = rows.filter((row) => (counts[row.productId] ?? '') === '').length;

  function set(productId: string, raw: string) {
    setCounts((current) => ({ ...current, [productId]: raw.replace(/\D/g, '').slice(0, 4) }));
    setFieldErrors((current) => {
      const next = { ...current };
      delete next[productId];
      return next;
    });
    setFormError(null);
  }

  function varianceOf(row: DailyCountRow): number | null {
    const raw = counts[row.productId] ?? '';
    return raw === '' ? null : variance(Number(raw), row.recordedQuantity);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    for (const row of rows) {
      const raw = counts[row.productId] ?? '';
      if (raw === '' || Number(raw) > MAX_COUNTED_QUANTITY) {
        problems[row.productId] = text.errorCounted;
        continue;
      }
      if (isVarianceTooLarge(variance(Number(raw), row.recordedQuantity))) {
        problems[row.productId] = text.errorVarianceTooLarge;
      }
    }
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      setFormError(missing > 0 ? formatMessage(text.missing, { n: missing }) : null);
      return;
    }
    setSaving(true);
    const result = await callApi<DailyCountResponse>('POST', '/api/v1/stock-counts', {
      id: countId,
      branchId,
      lines: rows.map((row) => ({
        productId: row.productId,
        countedQuantity: Number(counts[row.productId]),
      })),
    });
    setSaving(false);
    if (result.ok) {
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  return (
    <form onSubmit={submit} noValidate>
      {formError ? (
        <p role="alert" className="notice notice-error mb-4">
          {formError}
        </p>
      ) : null}

      {/* The four-column sheet from 768 px; one block per item below it. */}
      <table className="data-table max-md:hidden">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnProduct}</th>
            <th scope="col" className="is-number">
              {text.columnRecorded}
            </th>
            <th scope="col">{text.columnCounted}</th>
            <th scope="col" className="is-number">
              {text.columnVariance}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const inputId = `hitungan-${row.productId}`;
            const difference = varianceOf(row);
            return (
              <tr key={row.productId}>
                <th scope="row">
                  {row.name}
                  <span className="text-ink-muted block font-mono text-sm font-normal">
                    {row.sku}
                  </span>
                </th>
                <td className="is-number pos-num">{quantity(row.recordedQuantity)}</td>
                <td>
                  <label htmlFor={inputId} className="sr-only">
                    {formatMessage(text.countedLabel, { name: row.name })}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className="field-input pos-num h-12 w-24"
                    value={counts[row.productId] ?? ''}
                    disabled={saving}
                    aria-invalid={fieldErrors[row.productId] ? true : undefined}
                    aria-describedby={describedBy(
                      inputId,
                      false,
                      Boolean(fieldErrors[row.productId]),
                    )}
                    onChange={(event) => set(row.productId, event.target.value)}
                  />
                  {fieldErrors[row.productId] ? (
                    <p id={`${inputId}-galat`} className="text-danger mt-1 text-sm font-bold">
                      {fieldErrors[row.productId]}
                    </p>
                  ) : null}
                </td>
                <td aria-live="polite" className="is-number pos-num">
                  {difference === null ? '' : signedQuantity(difference)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
        {rows.map((row) => {
          const inputId = `hitungan-kecil-${row.productId}`;
          const difference = varianceOf(row);
          return (
            <li key={row.productId} className="border-line min-h-24 border-b py-2">
              <p className="font-semibold">{row.name}</p>
              <p className="text-ink-muted font-mono text-sm">{row.sku}</p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="pos-num text-sm">
                  {formatMessage(text.recordedInline, { n: quantity(row.recordedQuantity) })}
                </span>
                <span>
                  <label htmlFor={inputId} className="sr-only">
                    {formatMessage(text.countedLabel, { name: row.name })}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    className="field-input pos-num h-12 w-24"
                    value={counts[row.productId] ?? ''}
                    disabled={saving}
                    aria-invalid={fieldErrors[row.productId] ? true : undefined}
                    onChange={(event) => set(row.productId, event.target.value)}
                  />
                </span>
              </div>
              <p aria-live="polite" className="pos-num mt-1 text-sm">
                {difference === null ? '' : `${text.columnVariance}: ${signedQuantity(difference)}`}
              </p>
              {fieldErrors[row.productId] ? (
                <p className="text-danger mt-1 text-sm font-bold">{fieldErrors[row.productId]}</p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving}
          aria-disabled={missing > 0 ? true : undefined}
          aria-describedby={missing > 0 ? 'hitungan-sisa' : undefined}
        >
          {saving ? messages.common.saving : text.submit}
        </button>
        {missing > 0 ? (
          <p id="hitungan-sisa" className="text-ink-muted text-sm">
            {formatMessage(text.missing, { n: missing })}
          </p>
        ) : (
          <p className="text-ink-muted text-sm">{formatDate(businessDate, locale)}</p>
        )}
      </div>
    </form>
  );
}

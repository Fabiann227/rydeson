'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField } from '@/components/form-field';
import { quantity as formatQuantity } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import { MAX_SUPPLY_ENTRY_QUANTITY, type DistributionDirection } from '@/domain/supply';
import { formatMessage } from '@/messages';
import type { DistributionSheet, DistributionView } from '../schema';

type Row = { key: string; supplyItemId: string; digits: string };

const emptyRow = (): Row => ({ key: crypto.randomUUID(), supplyItemId: '', digits: '' });

/**
 * Distribusi Baru (04-ui-plan.md 13.17): the destination, the direction, and one row per
 * item with the source balance beside it and what is left after the line, computed live.
 *
 * The whole-or-nothing rule is stated before the work: one line above the source balance
 * refuses the distribution and moves nothing. The request carries a client-made id, so a
 * retry after a lost answer records one distribution.
 */
export function DistributionForm({ sheet }: { sheet: DistributionSheet }) {
  const messages = useMessages();
  const text = messages.distribution;
  const router = useRouter();
  const [branchId, setBranchId] = useState(sheet.branches[0]?.id ?? '');
  const [direction, setDirection] = useState<DistributionDirection>('to_branch');
  const [rows, setRows] = useState<Row[]>([emptyRow()]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const requestId = useState(() => crypto.randomUUID())[0];

  const itemsById = new Map(sheet.items.map((item) => [item.id, item]));

  function sourceQuantity(supplyItemId: string): number | null {
    const item = itemsById.get(supplyItemId);
    if (!item) {
      return null;
    }
    return direction === 'to_branch'
      ? item.centralQuantity
      : (item.branchQuantities[branchId] ?? 0);
  }

  function update(key: string, change: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
    setFieldErrors({});
    setFormError(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    const filled = rows.filter((row) => row.supplyItemId !== '' || row.digits !== '');
    if (filled.length === 0) {
      setFormError(text.errorEmpty);
      return;
    }
    if (branchId === '') {
      setFormError(text.errorBranch);
      return;
    }
    const seen = new Set<string>();
    for (const row of filled) {
      const amount = row.digits === '' ? 0 : Number(row.digits);
      if (row.supplyItemId === '') {
        problems[row.key] = text.chooseItem;
        continue;
      }
      if (seen.has(row.supplyItemId)) {
        problems[row.key] = text.errorDuplicate;
      }
      seen.add(row.supplyItemId);
      if (amount < 1 || amount > MAX_SUPPLY_ENTRY_QUANTITY) {
        problems[row.key] = text.errorQuantity;
        continue;
      }
      const available = sourceQuantity(row.supplyItemId) ?? 0;
      if (amount > available) {
        problems[row.key] = formatMessage(text.errorAboveSource, {
          name: itemsById.get(row.supplyItemId)?.name ?? '',
          n: formatQuantity(available),
        });
      }
    }
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      return;
    }

    setSaving(true);
    const result = await callApi<{ distribution: DistributionView }>(
      'POST',
      '/api/v1/distributions',
      {
        id: requestId,
        branchId,
        direction,
        lines: filled.map((row) => ({
          supplyItemId: row.supplyItemId,
          quantity: Number(row.digits),
        })),
      },
    );
    setSaving(false);
    if (result.ok) {
      router.push(`/distribusi/${result.data.distribution.id}`);
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  if (sheet.branches.length === 0) {
    return <p>{text.noActiveBranches}</p>;
  }
  if (sheet.items.length === 0) {
    return <p>{text.noSupplyItems}</p>;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <div className="max-w-sm">
        <FormField id="distribusi-cabang" label={text.branch}>
          <select
            id="distribusi-cabang"
            className="field-input"
            value={branchId}
            disabled={saving}
            onChange={(event) => setBranchId(event.target.value)}
          >
            {sheet.branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name} ({branch.code})
              </option>
            ))}
          </select>
        </FormField>
        <p className="text-ink-muted mt-1 text-sm">{text.inactiveBranchNote}</p>
      </div>

      <Segmented
        legend={text.directionGroup}
        name="distribusi-arah"
        value={direction}
        disabled={saving}
        onChange={(next) => {
          setDirection(next);
          setFieldErrors({});
        }}
        options={[
          { value: 'to_branch' as DistributionDirection, label: text.toBranch },
          { value: 'to_central' as DistributionDirection, label: text.toCentral },
        ]}
      />

      <fieldset className="border-line border-t pt-3">
        <legend className="pos-label">{text.listHeading}</legend>
        <ul>
          {rows.map((row, index) => {
            const available = sourceQuantity(row.supplyItemId);
            const amount = row.digits === '' ? null : Number(row.digits);
            const remaining = available === null || amount === null ? null : available - amount;
            const itemId = `baris-bahan-${row.key}`;
            const amountId = `baris-jumlah-${row.key}`;
            return (
              <li key={row.key} className="border-line border-b py-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-56 flex-1">
                    <label htmlFor={itemId} className="mb-1 block text-sm font-semibold">
                      {formatMessage(text.itemLabel, { n: index + 1 })}
                    </label>
                    <select
                      id={itemId}
                      className="field-input"
                      value={row.supplyItemId}
                      disabled={saving}
                      onChange={(event) => update(row.key, { supplyItemId: event.target.value })}
                    >
                      <option value="">{text.chooseItem}</option>
                      {sheet.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({messages.supplyUnits[item.unit]})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={amountId} className="mb-1 block text-sm font-semibold">
                      {formatMessage(text.quantityLabel, { n: index + 1 })}
                    </label>
                    <input
                      id={amountId}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      className="field-input pos-num w-24"
                      value={row.digits}
                      disabled={saving}
                      aria-invalid={fieldErrors[row.key] ? true : undefined}
                      aria-describedby={describedBy(amountId, false, Boolean(fieldErrors[row.key]))}
                      onChange={(event) =>
                        update(row.key, {
                          digits: event.target.value.replace(/\D/g, '').slice(0, 4),
                        })
                      }
                    />
                  </div>
                  {rows.length > 1 ? (
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={saving}
                      onClick={() =>
                        setRows((current) => current.filter((item) => item.key !== row.key))
                      }
                    >
                      {formatMessage(text.removeRowNamed, { n: index + 1 })}
                    </button>
                  ) : null}
                </div>
                <p aria-live="polite" className="text-ink-muted mt-1 text-sm">
                  {available === null
                    ? ''
                    : remaining === null
                      ? `${text.columnSource}: ${formatQuantity(available)}`
                      : formatMessage(text.sourceLine, {
                          n: formatQuantity(available),
                          remaining: remaining < 0 ? '0' : formatQuantity(remaining),
                        })}
                </p>
                {fieldErrors[row.key] ? (
                  <p id={`${amountId}-galat`} className="text-danger mt-1 text-sm font-bold">
                    {fieldErrors[row.key]}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="mt-3">
          <button
            type="button"
            className="btn btn-outline"
            disabled={saving}
            onClick={() => setRows((current) => [...current, emptyRow()])}
          >
            {text.addRow}
          </button>
        </p>
      </fieldset>

      <p className="text-ink-muted max-w-prose text-sm">{text.note}</p>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? messages.common.saving : text.save}
      </button>
    </form>
  );
}

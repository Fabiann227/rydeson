'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { TableScroll } from '@/components/data-views';
import { useMessages } from '@/components/locale-provider';
import { formatMessage } from '@/messages';
import type { SettingsView } from '../schema';

type Row = SettingsView['branchTaxes'][number];
type Draft = { enabled: boolean; ratePercent: string };

/**
 * Per-branch tax (FR-36, ADR 0008): four branches compared on two settings, so a table. One
 * button saves the table; each changed row is one `PATCH /api/v1/branches/{id}`, which is
 * where the tax setting lives now — it is not a business-wide setting any more.
 */
export function BranchTaxTable({ rows }: { rows: Row[] }) {
  const messages = useMessages();
  const text = messages.settings;
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries(
      rows.map((row) => [
        row.branchId,
        { enabled: row.enabled, ratePercent: String(row.ratePercent) },
      ]),
    ),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function update(branchId: string, patch: Partial<Draft>) {
    setDrafts((current) => ({ ...current, [branchId]: { ...current[branchId], ...patch } }));
    setSaved(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    for (const row of rows) {
      const draft = drafts[row.branchId];
      const rate = Number(draft.ratePercent);
      if (!Number.isInteger(rate) || rate < 1 || rate > 25) {
        setSaving(false);
        setError(text.errorRate);
        return;
      }
      if (draft.enabled === row.enabled && rate === row.ratePercent) {
        continue;
      }
      const result = await callApi('PATCH', `/api/v1/branches/${row.branchId}`, {
        taxEnabled: draft.enabled,
        taxRatePercent: rate,
      });
      if (!result.ok) {
        setSaving(false);
        setError(result.error.message || messages.common.saveFailed);
        return;
      }
    }
    setSaving(false);
    setSaved(text.taxSaved);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate>
      <p role="status" className={saved ? 'notice notice-success mb-3' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {error ? (
        <p role="alert" className="notice notice-error mb-3">
          {error}
        </p>
      ) : null}
      <TableScroll label={text.taxPerBranch}>
        <table className="data-table">
          <caption className="sr-only">{text.taxPerBranch}</caption>
          <thead>
            <tr>
              <th scope="col">{text.columnBranch}</th>
              <th scope="col">{text.columnTax}</th>
              <th scope="col">{text.columnRate}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.branchId}>
                <th scope="row">
                  {row.name}
                  <span className="text-ink-muted block font-mono text-sm font-normal">
                    {row.code}
                  </span>
                </th>
                <td>
                  <label className="flex min-h-11 items-center gap-2">
                    <input
                      type="checkbox"
                      checked={drafts[row.branchId].enabled}
                      disabled={saving}
                      onChange={() =>
                        update(row.branchId, { enabled: !drafts[row.branchId].enabled })
                      }
                      className="accent-accent size-5"
                    />
                    <span className="sr-only">
                      {formatMessage(text.taxEnabledFor, { branch: row.name })}
                    </span>
                  </label>
                </td>
                <td>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={formatMessage(text.taxRateFor, { branch: row.name })}
                    disabled={saving}
                    className="field-input pos-num max-w-20"
                    value={drafts[row.branchId].ratePercent}
                    onChange={(event) =>
                      update(row.branchId, {
                        ratePercent: event.target.value.replace(/\D/g, '').slice(0, 2),
                      })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableScroll>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? messages.common.saving : text.saveTax}
        </button>
        <p className="text-ink-muted text-sm">{text.taxNote}</p>
      </div>
    </form>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { callApi } from '@/components/client-api';
import { quantity, signedQuantity } from '@/components/format';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import type { VarianceDecision } from '@/domain/stock';
import { formatMessage } from '@/messages';
import type { CountDecisionResponse, StockCountLineView } from '../schema';

/**
 * The owner's decision on each variance (FR-47, 04-ui-plan.md 13.15): one choice per line,
 * then one inline confirmation that states exactly what confirming does — it creates a stock
 * adjustment with the reason "stock count" and records both accounts.
 *
 * Two shortcuts set every line at once, because a count is usually accepted or refused as a
 * whole; each line can still be changed afterwards.
 */
export function CountDecisionForm({
  stockCountId,
  lines,
}: {
  stockCountId: string;
  lines: StockCountLineView[];
}) {
  const messages = useMessages();
  const text = messages.dailyCount;
  const router = useRouter();
  const [decisions, setDecisions] = useState<Record<string, VarianceDecision>>({});
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chosen = lines.filter((line) => decisions[line.productId] !== undefined).length;
  const missing = lines.length - chosen;

  function setAll(decision: VarianceDecision) {
    setDecisions(Object.fromEntries(lines.map((line) => [line.productId, decision])));
    setError(null);
  }

  async function save() {
    setSaving(true);
    setError(null);
    const result = await callApi<CountDecisionResponse>(
      'POST',
      `/api/v1/stock-counts/${stockCountId}/decide`,
      {
        decisions: lines.map((line) => ({
          productId: line.productId,
          decision: decisions[line.productId],
        })),
      },
    );
    setSaving(false);
    if (result.ok) {
      setConfirming(false);
      router.refresh();
      return;
    }
    setError(result.error.message || messages.common.saveFailed);
  }

  return (
    <div>
      <ul aria-label={text.decisionHeading} className="border-line border-t">
        {lines.map((line) => (
          <li key={line.productId} className="border-line border-b py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p>
                <span className="font-semibold">{line.name}</span>
                <span className="text-ink-muted ml-2 font-mono text-sm">{line.sku}</span>
              </p>
              <p className="pos-num text-sm">
                {text.columnRecorded} {quantity(line.recordedQuantity)} · {text.columnCounted}{' '}
                {quantity(line.countedQuantity)} · {text.columnVariance}{' '}
                <span className="font-bold">{signedQuantity(line.variance)}</span>
              </p>
            </div>
            <div className="mt-2 max-w-xs">
              {/* `''` is "not decided yet": no segment is marked until the owner chooses. */}
              <Segmented<VarianceDecision | ''>
                legend={formatMessage(text.decisionLabel, { name: line.name })}
                name={`keputusan-${line.productId}`}
                value={decisions[line.productId] ?? ''}
                disabled={saving}
                onChange={(next) => {
                  if (next === '') {
                    return;
                  }
                  setDecisions((current) => ({ ...current, [line.productId]: next }));
                  setError(null);
                }}
                options={[
                  { value: 'confirm', label: text.confirm },
                  { value: 'reject', label: text.reject },
                ]}
              />
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={() => setAll('confirm')}
        >
          {text.confirmAll}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={() => setAll('reject')}
        >
          {text.rejectAll}
        </button>
      </div>

      {confirming ? (
        <InlineConfirm
          heading={formatMessage(text.decideHeading, { n: lines.length })}
          destructive={false}
          consequence={text.decideConsequence}
          confirmLabel={text.decideConfirm}
          busyLabel={messages.common.saving}
          busy={saving}
          error={error}
          onConfirm={save}
          onCancel={() => setConfirming(false)}
        />
      ) : (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-primary"
            aria-disabled={missing > 0 ? true : undefined}
            aria-describedby={missing > 0 ? 'keputusan-sisa' : undefined}
            onClick={() => {
              if (missing > 0) {
                setError(text.decideMissing);
                return;
              }
              setConfirming(true);
            }}
          >
            {text.decideSave}
          </button>
          {missing > 0 ? (
            <p id="keputusan-sisa" className="text-ink-muted text-sm">
              {text.decideMissing}
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="notice notice-error">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

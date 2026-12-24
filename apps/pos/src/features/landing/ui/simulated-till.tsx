'use client';

import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { lineTotal } from '@/domain/sale';
import { formatMessage } from '@/messages';
import { SAMPLE_BRANCHES, SAMPLE_PRODUCTS, shortBranchName } from '../sample-menu';
import { branchByCode, orderTotals, productBySku, type SimulationState } from '../simulation';
import { samplePhoto } from './sample-photos';

const PAY_HINT_ID = 'simulasi-bayar-petunjuk';
const BRANCH_LABEL_ID = 'simulasi-cabang';

/**
 * The left half of the simulation: Kasir in miniature. The board of round-photograph tiles
 * lies on the ground; the order sits in its own white tray with the total over a dashed rule
 * and the blue Pay button on its solid edge, as on the real sale screen (04-ui-plan.md, 5).
 */
export function SimulatedTill({
  className,
  state,
  savedNumber,
  dashboardId,
  onChooseBranch,
  onAdd,
  onRemoveOne,
  onClear,
  onPay,
}: {
  className: string;
  state: SimulationState;
  savedNumber: string | null;
  dashboardId: string;
  onChooseBranch: (code: string) => void;
  onAdd: (sku: string) => void;
  onRemoveOne: (sku: string) => void;
  onClear: () => void;
  onPay: () => void;
}) {
  const messages = useMessages().landing;
  const branch = branchByCode(state.branchCode);
  const totals = orderTotals(state);
  const isEmpty = state.lines.length === 0;
  const showPayHint = isEmpty && savedNumber === null;
  const quantityOf = (sku: string) => state.lines.find((line) => line.sku === sku)?.quantity ?? 0;

  return (
    <div
      className={`grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start lg:grid-cols-1 ${className}`}
    >
      <div className="grid gap-4">
        <div>
          <p id={BRANCH_LABEL_ID} className="pos-label">
            {messages.simBranchChooser}
          </p>
          <div role="group" aria-labelledby={BRANCH_LABEL_ID} className="pos-group mt-2 w-fit">
            {SAMPLE_BRANCHES.filter((candidate) => candidate.isActive).map((candidate) => (
              <button
                key={candidate.code}
                type="button"
                aria-pressed={candidate.code === state.branchCode}
                onClick={() => onChooseBranch(candidate.code)}
                className="pos-pill min-h-11 px-3 text-sm"
              >
                {shortBranchName(candidate.name)}
              </button>
            ))}
          </div>
          <p className="text-ink-muted mt-2 text-sm">{messages.simTaxHint}</p>
        </div>
        <h3 className="text-xl font-extrabold tracking-tight">
          {formatMessage(messages.simTill, { branch: branch.name })}
        </h3>
        <ul aria-label={messages.simProducts} className="grid grid-cols-2 gap-3">
          {SAMPLE_PRODUCTS.map((product) => {
            const quantity = quantityOf(product.sku);
            const photo = samplePhoto(product.sku);
            return (
              <li key={product.sku}>
                <button
                  type="button"
                  onClick={() => onAdd(product.sku)}
                  className={`pos-tile pos-press flex min-h-36 w-full flex-col items-center gap-2 p-3 text-center ${quantity > 0 ? 'pos-tile-in' : ''}`}
                >
                  <span className="relative">
                    {/* A plain <img>: next/image adds an inline style, which the CSP forbids. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photo.src}
                      width={photo.width}
                      height={photo.height}
                      alt=""
                      decoding="async"
                      className="pos-photo bg-photo-frame size-18"
                    />
                    {quantity > 0 ? (
                      <span
                        aria-hidden="true"
                        className="bg-accent pos-num absolute -top-1 -right-3 rounded-full px-2 text-sm text-white"
                      >
                        ×{quantity}
                      </span>
                    ) : null}
                  </span>
                  <span className="leading-tight font-bold">{product.name}</span>
                  <span className="pos-num text-ink-muted text-sm">
                    {money(product.priceAmount)}
                  </span>
                  {quantity > 0 ? (
                    <span className="sr-only">
                      {formatMessage(messages.simInOrder, { n: quantity })}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="pos-sheet landing-tray p-4 md:p-5">
        <div className="flex min-h-11 items-center justify-between gap-2">
          <h4 className="text-lg font-extrabold">{messages.simOrder}</h4>
          {isEmpty ? null : (
            <button type="button" onClick={onClear} className="btn btn-text">
              {messages.simClear}
            </button>
          )}
        </div>
        {isEmpty ? (
          savedNumber ? null : (
            <p className="text-ink-muted mt-1 text-sm">{messages.simOrderEmpty}</p>
          )
        ) : (
          <ul className="divide-line mt-1 divide-y">
            {state.lines.map((line) => {
              const product = productBySku(line.sku);
              return (
                <li key={line.sku} className="flex min-h-12 items-center gap-3 py-1">
                  <span className="pos-num w-8 shrink-0">{line.quantity}×</span>
                  <span className="min-w-0 flex-1">{product.name}</span>
                  <span className="pos-num">
                    {money(lineTotal(product.priceAmount, line.quantity))}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveOne(line.sku)}
                    aria-label={formatMessage(messages.simRemoveOne, { name: product.name })}
                    className="btn btn-outline min-w-11 px-0 text-lg"
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <dl className="text-ink-muted mt-3 grid gap-1 text-sm">
          <div className="flex justify-between gap-3">
            <dt>{messages.simSubtotal}</dt>
            <dd className="pos-num">{money(totals.subtotalAmount)}</dd>
          </div>
          {totals.taxRatePercent === null ? null : (
            <div className="flex justify-between gap-3">
              <dt>{formatMessage(messages.simTax, { percent: totals.taxRatePercent })}</dt>
              <dd className="pos-num">{money(totals.taxAmount)}</dd>
            </div>
          )}
        </dl>
        <div className="border-line-strong mt-3 flex items-baseline justify-between gap-3 border-t-2 border-dashed pt-3">
          <span className="pos-label">{messages.simTotal}</span>
          <span className="pos-total">{money(totals.totalAmount)}</span>
        </div>

        <button
          type="button"
          onClick={onPay}
          aria-disabled={isEmpty}
          aria-describedby={showPayHint ? PAY_HINT_ID : undefined}
          className="btn btn-primary btn-lg mt-5 w-full text-lg"
        >
          {messages.simPay}
        </button>
        {savedNumber ? (
          <p className="mt-4 text-sm">
            <span className="text-success font-bold">
              {formatMessage(messages.simSaved, { number: savedNumber })}
            </span>{' '}
            <a href={`#${dashboardId}`} className="pos-link">
              {messages.simSeeDashboard}
            </a>
          </p>
        ) : showPayHint ? (
          <p id={PAY_HINT_ID} className="text-ink-muted mt-3 text-sm">
            {messages.simPayHint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

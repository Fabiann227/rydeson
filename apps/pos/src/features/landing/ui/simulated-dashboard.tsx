'use client';

import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { formatMessage } from '@/messages';
import {
  allBranchNetSales,
  branchByCode,
  branchSummaries,
  type SimulationState,
} from '../simulation';

const RECENT_SALES = 3;

/**
 * The right half of the simulation: the owner's Dasbor in miniature. The one amount to say out
 * loud sits on the navy slab, as on the real dashboard, and the per-branch table beneath it is
 * where the sale from the till lands. Net sales include tax, as the application counts them.
 * No cost, profit or margin figure appears: this page is public (NFR-13).
 */
export function SimulatedDashboard({
  className,
  id,
  state,
  onRestart,
}: {
  className: string;
  id: string;
  state: SimulationState;
  onRestart: () => void;
}) {
  const messages = useMessages().landing;
  const saleCount = state.sales.length;
  const latest = state.sales[0];

  return (
    <div id={id} tabIndex={-1} className={`pos-sheet p-4 md:p-6 ${className}`}>
      <h3 className="text-xl font-extrabold tracking-tight">{messages.simDashboard}</h3>

      <div className="on-navy bg-block text-on-block shadow-block rounded-sheet mt-4 p-5 md:p-6">
        <p className="text-block-label text-sm font-bold">{messages.simNetAll}</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">
          <span key={saleCount} className={`pos-num ${saleCount > 0 ? 'landing-figure-new' : ''}`}>
            {money(allBranchNetSales(state))}
          </span>
        </p>
        <p className="bg-block-chip text-block-label rounded-control mt-3 inline-block px-3 py-1 text-sm">
          {saleCount > 0
            ? formatMessage(messages.simSaleCount, { n: saleCount })
            : messages.simNoSales}
        </p>
      </div>

      <table className="data-table mt-5">
        <caption className="pos-label mb-2 text-left">{messages.simPerBranch}</caption>
        <thead>
          <tr>
            <th scope="col">{messages.simColumnBranch}</th>
            <th scope="col" className="is-number">
              {messages.simColumnNet}
            </th>
            <th scope="col" className="is-number">
              {messages.simColumnCount}
            </th>
          </tr>
        </thead>
        <tbody>
          {branchSummaries(state).map((row) => {
            const isNew = latest?.branchCode === row.branch.code;
            return (
              <tr
                // A new key restarts the arrival animation when the same branch sells again.
                key={isNew ? `${row.branch.code}-${saleCount}` : row.branch.code}
                className={isNew ? 'landing-row-new' : undefined}
              >
                {/* The spaces before the markers are break points: a margin is not, and at
                    360 px "Cihampelas(nonaktif)" as one word pushed the table to 348 px. */}
                <th scope="row">
                  {row.branch.name}
                  {row.branch.isActive ? null : (
                    <>
                      {' '}
                      <span className="text-ink-muted font-normal">({messages.simInactive})</span>
                    </>
                  )}
                  {isNew ? (
                    <>
                      {' '}
                      <span className="bg-accent rounded-control px-2 py-0.5 text-xs font-bold text-white">
                        {messages.simNew}
                      </span>
                    </>
                  ) : null}
                </th>
                <td className="is-number pos-num">{money(row.netSalesAmount)}</td>
                <td className="is-number pos-num">{row.saleCount}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {saleCount > 0 ? (
        <>
          <h4 className="mt-6 text-base font-extrabold">{messages.simRecent}</h4>
          <table className="data-table mt-2">
            <thead>
              <tr>
                <th scope="col">{messages.simColumnNumber}</th>
                <th scope="col">{messages.simColumnBranch}</th>
                <th scope="col" className="is-number">
                  {messages.simColumnTotal}
                </th>
              </tr>
            </thead>
            <tbody>
              {state.sales.slice(0, RECENT_SALES).map((sale) => (
                <tr key={sale.number}>
                  <td className="font-mono">{sale.number}</td>
                  <td>{branchByCode(sale.branchCode).name}</td>
                  <td className="is-number pos-num">{money(sale.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={onRestart} className="btn btn-text mt-4">
            {messages.simRestart}
          </button>
        </>
      ) : null}
    </div>
  );
}

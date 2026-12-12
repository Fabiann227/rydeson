import Link from 'next/link';
import { TableScroll } from '@/components/data-views';
import { margin, money, quantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { BranchTotals } from '../schema';

/**
 * Four branches compared on the same figures, so a table (04-ui-plan.md, 13.9 item 5). A
 * branch with nothing today appears with zeros rather than being omitted (FR-59), and a
 * deactivated branch keeps its figures with the word "Nonaktif" beside its name.
 *
 * Below 768 px the row becomes four lines that name each value, so nothing depends on
 * column position.
 */
export function BranchTodayTable({
  branches,
  messages,
  locale,
}: {
  branches: BranchTotals[];
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.dashboard;
  const links = (branch: BranchTotals) => (
    <>
      <Link
        href={`/laporan?branchIds=${branch.branchId}`}
        className="pos-link inline-flex min-h-11 items-center px-3"
        aria-label={formatMessage(text.openReportFor, { branch: branch.branchName })}
      >
        {text.openReportNamed}
      </Link>
      <Link
        href={`/kasir?cabang=${branch.branchId}`}
        className="pos-link inline-flex min-h-11 items-center px-3"
        aria-label={formatMessage(text.openCheckoutFor, { branch: branch.branchName })}
      >
        {text.openCheckoutNamed}
      </Link>
    </>
  );

  return (
    <>
      {/* Seven columns do not fit at 1024 px once "Dibatalkan" is there, so the table scrolls
          inside its own named region rather than pushing the page sideways (plan 12.1). */}
      <div className="max-md:hidden">
        <TableScroll label={text.perBranch}>
          <table className="data-table">
            <caption className="sr-only">{text.perBranch}</caption>
            <thead>
              <tr>
                <th scope="col">{text.columnBranch}</th>
                <th scope="col" className="is-number">
                  {text.columnNet}
                </th>
                <th scope="col" className="is-number">
                  {text.columnCount}
                </th>
                <th scope="col" className="is-number max-lg:hidden">
                  {text.columnAverage}
                </th>
                <th scope="col" className="is-number">
                  {text.columnGrossProfit}
                </th>
                <th scope="col" className="is-number">
                  {text.columnMargin}
                </th>
                <th scope="col" className="is-number max-lg:hidden">
                  {text.columnVoided}
                </th>
                <th scope="col">
                  <span className="sr-only">{messages.products.columnAction}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {branches.map((branch) => (
                <tr key={branch.branchId} className={branch.isActive ? '' : 'text-ink-muted'}>
                  <th scope="row">
                    {branch.branchName}
                    <span className="text-ink-muted block text-sm font-normal">
                      <span className="font-mono">{branch.branchCode}</span>
                      {branch.isActive ? '' : ` · ${messages.branches.inactive}`}
                    </span>
                  </th>
                  <td className="is-number pos-num">{money(branch.netSalesAmount)}</td>
                  <td className="is-number pos-num">{quantity(branch.saleCount)}</td>
                  <td className="is-number pos-num max-lg:hidden">
                    {money(branch.averageSaleAmount)}
                  </td>
                  <td className="is-number pos-num">{money(branch.grossProfitAmount)}</td>
                  <td className="is-number pos-num">{margin(branch.marginTenths, locale)}</td>
                  <td className="is-number pos-num max-lg:hidden">
                    {quantity(branch.voidedCount)} · {money(branch.voidedAmount)}
                  </td>
                  <td className="whitespace-nowrap">{links(branch)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </div>

      <ul aria-label={text.perBranch} className="border-line border-t md:hidden">
        {branches.map((branch) => (
          <li
            key={branch.branchId}
            className={`border-line border-b py-2 ${branch.isActive ? '' : 'text-ink-muted'}`}
          >
            <p className="flex justify-between gap-3">
              <span className="font-semibold">{branch.branchName}</span>
              <span className="pos-num">{money(branch.netSalesAmount)}</span>
            </p>
            <p className="text-ink-muted text-sm">
              {text.columnCount} <span className="pos-num">{quantity(branch.saleCount)}</span> ·{' '}
              {text.columnAverage}{' '}
              <span className="pos-num">{money(branch.averageSaleAmount)}</span>
            </p>
            <p className="text-ink-muted text-sm">
              {text.columnGrossProfit}{' '}
              <span className="pos-num">{money(branch.grossProfitAmount)}</span> ·{' '}
              {text.columnMargin}{' '}
              <span className="pos-num">{margin(branch.marginTenths, locale)}</span>
            </p>
            {branch.voidedCount > 0 ? (
              <p className="text-ink-muted text-sm">
                {text.columnVoided} <span className="pos-num">{quantity(branch.voidedCount)}</span>{' '}
                · <span className="pos-num">{money(branch.voidedAmount)}</span>
              </p>
            ) : null}
            <p className="-ml-3">{links(branch)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

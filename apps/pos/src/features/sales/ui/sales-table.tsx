import Link from 'next/link';
import { date, money, time } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { SaleSummary } from '../schema';

function StatusWord({ sale, messages }: { sale: SaleSummary; messages: Messages }) {
  return sale.status === 'void' ? (
    <span className="text-danger font-bold">{messages.saleStatuses.void}</span>
  ) : (
    <span className="text-ink-muted">{messages.saleStatuses.completed}</span>
  );
}

/** A voided sale's total is struck through, and says so in words for screen readers. */
function Total({ sale, messages }: { sale: SaleSummary; messages: Messages }) {
  return sale.status === 'void' ? (
    <>
      <s className="pos-num text-ink-muted">{money(sale.totalAmount)}</s>
      <span className="sr-only"> {messages.sales.voidedSpoken}</span>
    </>
  ) : (
    <span className="pos-num">{money(sale.totalAmount)}</span>
  );
}

/**
 * Sales, newest first (FR-27): a table from 768 px, and below that stacked rows that name
 * each value, so nothing depends on column position. The whole row opens the sale. The
 * identifier is first and the amount is right-aligned, as plan 12.3 requires.
 */
export function SalesTable({
  sales,
  selectedId,
  showDate,
  showBranch,
  hrefFor,
  messages,
  locale,
}: {
  sales: SaleSummary[];
  selectedId: string | null;
  /** True when the range covers more than one business date. */
  showDate: boolean;
  /** True in the owner's ledger, where several branches are compared. */
  showBranch: boolean;
  hrefFor: (saleId: string) => string;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.sales;
  const when = (sale: SaleSummary) =>
    showDate
      ? `${date(sale.businessDate, locale)}, ${time(sale.completedAt)}`
      : time(sale.completedAt);

  return (
    <>
      <table className="data-table sticky-head max-md:hidden">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnNumber}</th>
            {showBranch ? (
              <th scope="col" className="max-lg:hidden">
                {text.columnBranch}
              </th>
            ) : null}
            <th scope="col">{text.columnTime}</th>
            <th scope="col" className="is-number">
              {text.columnTotal}
            </th>
            <th scope="col">{text.columnMethod}</th>
            <th scope="col">{text.columnStatus}</th>
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => (
            <tr
              key={sale.id}
              className="row-link"
              aria-current={sale.id === selectedId ? 'true' : undefined}
            >
              <th scope="row">
                <Link href={hrefFor(sale.id)} className="row-link-target font-mono font-normal">
                  {sale.saleNumber}
                </Link>
                {showBranch ? (
                  <span className="text-ink-muted block text-sm font-normal lg:hidden">
                    {sale.branchName}
                  </span>
                ) : null}
              </th>
              {showBranch ? <td className="max-lg:hidden">{sale.branchName}</td> : null}
              <td className="pos-num font-normal whitespace-nowrap">{when(sale)}</td>
              <td className="is-number">
                <Total sale={sale} messages={messages} />
              </td>
              <td>{messages.paymentMethods[sale.paymentMethod]}</td>
              <td>
                <StatusWord sale={sale} messages={messages} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
        {sales.map((sale) => (
          <li key={sale.id} className="row-link border-line min-h-16 border-b py-2">
            <p className="flex justify-between gap-3">
              <Link href={hrefFor(sale.id)} className="row-link-target font-mono">
                {formatMessage(text.numbered, { number: sale.saleNumber })}
              </Link>
              <span>
                <span className="sr-only">{text.columnTotal} </span>
                <Total sale={sale} messages={messages} />
              </span>
            </p>
            <p className="flex justify-between gap-3 text-sm">
              <span className="text-ink-muted">
                {showBranch ? `${sale.branchName} · ` : ''}
                {when(sale)} · {messages.paymentMethods[sale.paymentMethod]}
              </span>
              <StatusWord sale={sale} messages={messages} />
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

import { TableScroll } from '@/components/data-views';
import { margin, money, quantity } from '@/components/format';
import type { Locale } from '@/domain/format';
import { type Messages } from '@/messages';
import type { Report } from '../schema';
import { SplitBar } from './split-bar';

/**
 * The breakdown tables of 04-ui-plan.md 13.10. Every one of them states the question it
 * answers in its heading, and every figure in a bar is also a cell in the same row.
 */
export function BranchReportTable({
  report,
  messages,
  locale,
}: {
  report: Report;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.report;
  const scale = Math.max(
    1,
    ...report.byBranch.map((row) => row.costOfGoodsAmount + Math.max(0, row.grossProfitAmount)),
  );
  return (
    <TableScroll label={text.profitPerBranch}>
      <table className="data-table">
        <caption className="sr-only">{text.perBranch}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnBranch}</th>
            <th scope="col" className="is-number">
              {text.net}
            </th>
            <th scope="col" className="is-number">
              {text.saleCount}
            </th>
            <th scope="col" className="is-number max-lg:hidden">
              {text.average}
            </th>
            <th scope="col" className="is-number">
              {text.cogs}
            </th>
            <th scope="col" className="is-number">
              {text.grossProfit}
            </th>
            <th scope="col" className="is-number">
              {text.margin}
            </th>
            <th scope="col" className="w-40 max-xl:hidden">
              <span className="sr-only">{text.profitPerBranch}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {report.byBranch.map((row) => (
            <tr key={row.branchId} className={row.isActive ? '' : 'text-ink-muted'}>
              <th scope="row">
                {row.branchName}
                <span className="text-ink-muted block text-sm font-normal">
                  <span className="font-mono">{row.branchCode}</span>
                  {row.isActive ? '' : ` · ${messages.branches.inactive}`}
                </span>
              </th>
              <td className="is-number pos-num">{money(row.netSalesAmount)}</td>
              <td className="is-number pos-num">{quantity(row.saleCount)}</td>
              <td className="is-number pos-num max-lg:hidden">{money(row.averageSaleAmount)}</td>
              <td className="is-number pos-num">{money(row.costOfGoodsAmount)}</td>
              <td className="is-number pos-num">{money(row.grossProfitAmount)}</td>
              <td className="is-number pos-num">{margin(row.marginTenths, locale)}</td>
              <td className="max-xl:hidden">
                <SplitBar
                  branchName={row.branchName}
                  costAmount={row.costOfGoodsAmount}
                  profitAmount={row.grossProfitAmount}
                  scaleMaximum={scale}
                  messages={messages}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function ProductReportTable({
  rows,
  categoryOf,
  messages,
}: {
  rows: Report['byProduct'];
  /** The product's category name, read from the catalogue (plan 13.10 item 8). */
  categoryOf: (productId: string) => string;
  messages: Messages;
}) {
  const text = messages.report;
  return (
    <TableScroll label={text.byProduct}>
      <table className="data-table">
        <caption className="sr-only">{text.byProduct}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnProduct}</th>
            <th scope="col" className="max-md:hidden">
              {text.columnCategory}
            </th>
            <th scope="col" className="is-number">
              {text.columnQuantity}
            </th>
            <th scope="col" className="is-number">
              {text.gross}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.productId}>
              <th scope="row" className="break-words">
                {row.productName}
                <span className="text-ink-muted block text-sm font-normal md:hidden">
                  {categoryOf(row.productId)}
                </span>
              </th>
              <td className="max-md:hidden">{categoryOf(row.productId)}</td>
              <td className="is-number pos-num">{quantity(row.quantity)}</td>
              <td className="is-number pos-num">{money(row.grossAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function CategoryReportTable({
  rows,
  messages,
}: {
  rows: Report['byCategory'];
  messages: Messages;
}) {
  const text = messages.report;
  return (
    <TableScroll label={text.byCategory}>
      <table className="data-table">
        <caption className="sr-only">{text.byCategory}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnCategory}</th>
            <th scope="col" className="is-number">
              {text.columnQuantity}
            </th>
            <th scope="col" className="is-number">
              {text.gross}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.categoryName}>
              <th scope="row">{row.categoryName}</th>
              <td className="is-number pos-num">{quantity(row.quantity)}</td>
              <td className="is-number pos-num">{money(row.grossAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function MethodReportTable({ report, messages }: { report: Report; messages: Messages }) {
  const text = messages.report;
  return (
    <TableScroll label={text.byMethod}>
      <table className="data-table">
        <caption className="sr-only">{text.byMethod}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnMethod}</th>
            <th scope="col" className="is-number">
              {text.saleCount}
            </th>
            <th scope="col" className="is-number">
              {text.net}
            </th>
          </tr>
        </thead>
        <tbody>
          {report.byPaymentMethod.map((row) => (
            <tr key={row.method}>
              <th scope="row">{messages.paymentMethods[row.method]}</th>
              <td className="is-number pos-num">{quantity(row.saleCount)}</td>
              <td className="is-number pos-num">{money(row.netSalesAmount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{messages.common.total}</th>
            <td className="is-number pos-num">{quantity(report.totals.saleCount)}</td>
            <td className="is-number pos-num">{money(report.totals.netSalesAmount)}</td>
          </tr>
        </tfoot>
      </table>
    </TableScroll>
  );
}

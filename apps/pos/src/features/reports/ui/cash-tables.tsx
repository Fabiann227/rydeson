import { TableScroll } from '@/components/data-views';
import { money, quantity, signedMoney } from '@/components/format';
import { type Messages } from '@/messages';
import type { CashFigures, PromoFigures } from '../schema';

/**
 * FR-59 on the report (04-ui-plan.md 13.10): what each branch spent in the range, what is
 * left of the gross profit after it, and how petty cash moved. The net result may be
 * negative, so it is written with its sign.
 */
export function ExpenseCategoryTable({
  cash,
  messages,
}: {
  cash: CashFigures;
  messages: Messages;
}) {
  const text = messages.report;
  return (
    <TableScroll label={text.expensesByCategory}>
      <table className="data-table">
        <caption className="sr-only">{text.expensesByCategory}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnCategory}</th>
            <th scope="col" className="is-number">
              {text.saleCount}
            </th>
            <th scope="col" className="is-number">
              {text.columnExpenses}
            </th>
          </tr>
        </thead>
        <tbody>
          {cash.byCategory.map((row) => (
            <tr key={row.category}>
              <th scope="row">{messages.expenseCategories[row.category]}</th>
              <td className="is-number pos-num">{quantity(row.expenseCount)}</td>
              <td className="is-number pos-num">{money(row.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function CashPerBranchTable({ cash, messages }: { cash: CashFigures; messages: Messages }) {
  const text = messages.report;
  return (
    <TableScroll label={text.cashPerBranch}>
      <table className="data-table">
        <caption className="sr-only">{text.cashPerBranch}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnBranch}</th>
            <th scope="col" className="is-number">
              {text.grossProfit}
            </th>
            <th scope="col" className="is-number">
              {text.columnExpenses}
            </th>
            <th scope="col" className="is-number">
              {text.columnNetResult}
            </th>
          </tr>
        </thead>
        <tbody>
          {cash.byBranch.map((row) => (
            <tr key={row.branchId} className={row.isActive ? '' : 'text-ink-muted'}>
              <th scope="row">
                {row.branchName}
                <span className="text-ink-muted ml-2 font-mono text-sm font-normal">
                  {row.branchCode}
                </span>
              </th>
              <td className="is-number pos-num">{money(row.grossProfitAmount)}</td>
              <td className="is-number pos-num">{money(row.expensesAmount)}</td>
              <td className="is-number pos-num">{signedMoney(row.netResultAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

/**
 * FR-57, FR-59 on the report (04-ui-plan.md 13.10 item 11): claims and the rupiah given away,
 * per promo and per branch. A branch with no claim appears with zeros rather than being left
 * out, so the row a reader looks for is always there.
 */
export function PromoClaimTables({
  promos,
  messages,
}: {
  promos: PromoFigures;
  messages: Messages;
}) {
  const text = messages.report;
  return (
    <div className="grid gap-8 md:grid-cols-2 md:gap-6">
      <div>
        <h3 className="pos-label pb-2">{text.columnPromo}</h3>
        <TableScroll label={text.promoClaims}>
          <table className="data-table">
            <caption className="sr-only">{text.promoClaims}</caption>
            <thead>
              <tr>
                <th scope="col">{text.columnPromo}</th>
                <th scope="col" className="is-number">
                  {text.columnClaims}
                </th>
                <th scope="col" className="is-number">
                  {text.promoGiven}
                </th>
              </tr>
            </thead>
            <tbody>
              {promos.byPromo.map((row) => (
                <tr key={row.promoId}>
                  <th scope="row">{row.promoName}</th>
                  <td className="is-number pos-num">{quantity(row.claimCount)}</td>
                  <td className="is-number pos-num">{money(row.discountGivenAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </div>
      <div>
        <h3 className="pos-label pb-2">{text.promoPerBranch}</h3>
        <TableScroll label={text.promoPerBranch}>
          <table className="data-table">
            <caption className="sr-only">{text.promoPerBranch}</caption>
            <thead>
              <tr>
                <th scope="col">{text.columnBranch}</th>
                <th scope="col" className="is-number">
                  {text.columnClaims}
                </th>
                <th scope="col" className="is-number">
                  {text.promoGiven}
                </th>
              </tr>
            </thead>
            <tbody>
              {promos.byBranch.map((row) => (
                <tr key={row.branchId} className={row.isActive ? '' : 'text-ink-muted'}>
                  <th scope="row">
                    {row.branchName}
                    <span className="text-ink-muted ml-2 font-mono text-sm font-normal">
                      {row.branchCode}
                    </span>
                  </th>
                  <td className="is-number pos-num">{quantity(row.claimCount)}</td>
                  <td className="is-number pos-num">{money(row.discountGivenAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </div>
    </div>
  );
}

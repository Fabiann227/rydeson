import Link from 'next/link';
import { StatusText, TableScroll } from '@/components/data-views';
import {
  clockTime,
  dateTime,
  date as formatDate,
  money,
  quantity,
  signedMoney,
} from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type {
  DepositView,
  ExpectedCashBreakdown,
  ExpenseView,
  PettyCashAccountView,
  PettyCashEntryView,
} from '../schema';

/**
 * The tables and figure lists the cash screens share (04-ui-plan.md 13.5, 13.6, 13.18–13.20).
 * All server components: nothing here holds state, so these ship no JavaScript.
 *
 * Every signed figure carries a **word** beside it — "Lebih", "Kurang", "Cocok" — so its
 * meaning never depends on noticing a sign (plan section 9, WCAG 1.4.1).
 */

/**
 * Expected cash may be negative, when a branch paid more out of the till than it took in
 * cash. A negative figure is written with its sign; a positive one is not, because the
 * headline figure of a screen is not a change but an amount.
 */
export function cashAmount(amount: number): string {
  return amount < 0 ? signedMoney(amount) : money(amount);
}

/** The word for a variance, and the tone that reinforces it. */
export function varianceWord(
  amount: number,
  messages: Messages,
): { word: string; tone: 'muted' | 'danger' | 'success' } {
  if (amount === 0) {
    return { word: messages.deposits.match, tone: 'muted' };
  }
  return amount < 0
    ? { word: messages.deposits.short, tone: 'danger' }
    : { word: messages.deposits.over, tone: 'success' };
}

export function VarianceAmount({ amount, messages }: { amount: number; messages: Messages }) {
  const { word, tone } = varianceWord(amount, messages);
  return (
    <>
      <span className="pos-num">{signedMoney(amount)}</span> <StatusText word={word} tone={tone} />
    </>
  );
}

/** FR-50 as a definition list: the two figures and what they make (plan 13.6, 13.19). */
export function ExpectedCashList({
  expected,
  links,
  messages,
  locale,
}: {
  expected: ExpectedCashBreakdown;
  /** Where each figure comes from, when the screen can link to it. */
  links?: { cashSales: string; tillExpenses: string };
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.deposits;
  const salesLabel = formatMessage(text.cashSales, {
    date: formatDate(expected.businessDate, locale),
  });
  return (
    <dl aria-label={text.arithmetic} className="max-w-xl">
      <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
        <dt>
          {links ? (
            <Link href={links.cashSales} className="pos-link inline-flex min-h-11 items-center">
              {salesLabel}
            </Link>
          ) : (
            salesLabel
          )}
          <span className="text-ink-muted block text-sm">
            {formatMessage(text.cashSalesCount, { n: quantity(expected.cashSaleCount) })}
          </span>
        </dt>
        <dd className="pos-num">{money(expected.cashSalesAmount)}</dd>
      </div>
      <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
        <dt>
          {links ? (
            <Link href={links.tillExpenses} className="pos-link inline-flex min-h-11 items-center">
              {text.tillExpenses}
            </Link>
          ) : (
            text.tillExpenses
          )}
          <span className="text-ink-muted block text-sm">
            {formatMessage(text.tillExpensesCount, { n: quantity(expected.tillExpenseCount) })}
          </span>
        </dt>
        <dd className="pos-num">{signedMoney(-expected.tillExpensesAmount)}</dd>
      </div>
      <p className="text-ink-muted mt-2 text-sm">{text.arithmetic}</p>
    </dl>
  );
}

/** The navy block that carries one headline amount (plan 12.2). */
export function AmountBlock({
  label,
  amount,
  note,
}: {
  label: string;
  amount: string;
  note?: React.ReactNode;
}) {
  return (
    <div className="bg-block text-on-block rounded-sheet shadow-block p-5 md:p-7">
      <p className="text-block-label tracking-label text-xs font-bold uppercase">{label}</p>
      <p className="pos-num mt-2 text-4xl leading-tight">{amount}</p>
      {note ? (
        <p className="bg-block-chip text-block-label mt-3 inline-block rounded-full px-3 py-1 text-sm">
          {note}
        </p>
      ) : null}
    </div>
  );
}

export function ExpenseTable({
  rows,
  showBranch,
  showDate,
  actionFor,
  messages,
  locale,
}: {
  rows: ExpenseView[];
  showBranch: boolean;
  showDate: boolean;
  /** The owner's "Ubah" and "Batalkan" cell; omitted on the staff screen (FR-48). */
  actionFor?: (expense: ExpenseView) => React.ReactNode;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.expenses;
  return (
    <TableScroll label={text.listHeading}>
      <table className="data-table">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{showDate ? text.columnDate : text.columnTime}</th>
            {showBranch ? <th scope="col">{text.columnBranch}</th> : null}
            <th scope="col">{text.columnCategory}</th>
            <th scope="col">{text.columnSource}</th>
            <th scope="col" className="is-number">
              {text.columnAmount}
            </th>
            <th scope="col">{text.columnNote}</th>
            <th scope="col">{text.columnRecordedBy}</th>
            <th scope="col">{text.columnStatus}</th>
            {actionFor ? <th scope="col">{text.columnActions}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((expense) => (
            <tr key={expense.id}>
              <th scope="row" className="pos-num font-normal whitespace-nowrap">
                {showDate
                  ? formatDate(expense.businessDate, locale)
                  : clockTime(expense.recordedAt)}
              </th>
              {showBranch ? <td>{expense.branchName}</td> : null}
              <td>{messages.expenseCategories[expense.category]}</td>
              <td>{messages.expenseSources[expense.source]}</td>
              <td className="is-number pos-num">
                {expense.status === 'void' ? <s>{money(expense.amount)}</s> : money(expense.amount)}
              </td>
              <td>{expense.note === '' ? messages.common.none : expense.note}</td>
              <td>{expense.recordedBy.displayName}</td>
              <td>
                <StatusText
                  word={messages.expenseStatuses[expense.status]}
                  tone={expense.status === 'void' ? 'danger' : 'normal'}
                />
              </td>
              {actionFor ? <td>{actionFor(expense)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function PettyCashAccountsTable({
  accounts,
  hrefFor,
  messages,
}: {
  accounts: PettyCashAccountView[];
  hrefFor: (branchId: string) => string;
  messages: Messages;
}) {
  const text = messages.pettyCash;
  return (
    <TableScroll label={text.accountsHeading}>
      <table className="data-table">
        <caption className="sr-only">{text.accountsHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnBranch}</th>
            <th scope="col" className="is-number">
              {text.columnBalance}
            </th>
            <th scope="col" className="is-number">
              {text.columnTopUpMonth}
            </th>
            <th scope="col" className="is-number">
              {text.columnSpentMonth}
            </th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr key={account.branchId}>
              <th scope="row">
                <Link
                  href={hrefFor(account.branchId)}
                  className="pos-link inline-flex min-h-11 items-center"
                >
                  {account.branchName}
                </Link>
                {account.isActive ? null : (
                  <span className="text-ink-muted text-sm"> · {messages.branches.inactive}</span>
                )}
              </th>
              <td className="is-number pos-num">{money(account.balanceAmount)}</td>
              <td className="is-number pos-num">{money(account.topUpThisMonthAmount)}</td>
              <td className="is-number pos-num">{money(account.spentThisMonthAmount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function PettyCashLedgerTable({
  entries,
  messages,
  locale,
}: {
  entries: PettyCashEntryView[];
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.pettyCash;
  return (
    <TableScroll label={text.ledgerHeading}>
      <table className="data-table">
        <caption className="sr-only">{text.ledgerHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnTime}</th>
            <th scope="col">{text.columnKind}</th>
            <th scope="col">{text.columnNote}</th>
            <th scope="col" className="is-number">
              {text.columnAmount}
            </th>
            <th scope="col" className="is-number">
              {text.columnRunning}
            </th>
            <th scope="col">{text.columnBy}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <th scope="row" className="pos-num font-normal whitespace-nowrap">
                {dateTime(entry.createdAt, locale)}
              </th>
              <td>{messages.pettyCashKinds[entry.kind]}</td>
              <td>{entry.note === '' ? messages.common.none : entry.note}</td>
              <td className="is-number pos-num">{signedMoney(entry.amountDelta)}</td>
              <td className="is-number pos-num">{money(entry.balanceAfter)}</td>
              <td>{entry.recordedBy.displayName}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

export function DepositTable({
  rows,
  showBranch,
  hrefFor,
  messages,
  locale,
}: {
  rows: DepositView[];
  showBranch: boolean;
  hrefFor: (depositId: string) => string;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.deposits;
  return (
    <TableScroll label={text.queueHeading}>
      <table className="data-table">
        <caption className="sr-only">{text.queueHeading}</caption>
        <thead>
          <tr>
            {showBranch ? <th scope="col">{text.columnBranch}</th> : null}
            <th scope="col">{text.columnDate}</th>
            <th scope="col" className="is-number">
              {text.columnDeposited}
            </th>
            <th scope="col" className="is-number">
              {text.columnExpected}
            </th>
            <th scope="col" className="is-number">
              {text.columnVariance}
            </th>
            <th scope="col">{text.columnStatus}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((deposit) => (
            <tr key={deposit.id}>
              {showBranch ? <td>{deposit.branchName}</td> : null}
              <th scope="row" className="font-normal">
                <Link
                  href={hrefFor(deposit.id)}
                  aria-label={formatMessage(text.openNamed, {
                    branch: deposit.branchName,
                    date: formatDate(deposit.businessDate, locale),
                  })}
                  className="pos-link pos-num inline-flex min-h-11 items-center whitespace-nowrap"
                >
                  {formatDate(deposit.businessDate, locale)}
                </Link>
              </th>
              <td className="is-number pos-num">{money(deposit.amount)}</td>
              {/* An amount, not a change: only a negative expectation carries its sign. */}
              <td className="is-number pos-num">{cashAmount(deposit.expectedCashAmount)}</td>
              <td className="is-number whitespace-nowrap">
                <VarianceAmount amount={deposit.varianceAmount} messages={messages} />
              </td>
              <td>
                <StatusText
                  word={messages.depositStatuses[deposit.status]}
                  tone={
                    deposit.status === 'rejected'
                      ? 'danger'
                      : deposit.status === 'confirmed'
                        ? 'success'
                        : 'muted'
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

import Link from 'next/link';
import { Notice } from '@/components/data-views';
import { date as formatDate, money, time } from '@/components/format';
import { CounterHeading } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { DepositSheet, DepositView } from '../schema';
import { AmountBlock, cashAmount, ExpectedCashList, VarianceAmount } from './cash-views';
import { DepositForm } from './deposit-form';

/** The status of a submitted deposit, in the branch's words (plan 13.6). */
function statusLine(deposit: DepositView, messages: Messages): string {
  const text = messages.deposits;
  if (deposit.status === 'confirmed') {
    return formatMessage(text.confirmedAt, {
      time: deposit.decidedAt === null ? '' : time(deposit.decidedAt),
    });
  }
  if (deposit.status === 'rejected') {
    return formatMessage(text.rejectedWith, {
      reason:
        deposit.rejectReason === null
          ? messages.common.none
          : messages.depositRejectReasons[deposit.rejectReason],
    });
  }
  return text.waiting;
}

/**
 * Setor Kas (04-ui-plan.md 13.6): the FR-50 arithmetic shown **before** the field, the navy
 * block with the expected cash, then the amount and the variance. Once today's deposit is
 * sent the screen is read-only and states its status, which is how FR-51's "read-only to
 * them" is discharged.
 */
export function DepositSheetScreen({
  sheet,
  messages,
  locale,
}: {
  sheet: DepositSheet;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.deposits;
  const { expected, deposit, lastDecided } = sheet;

  return (
    <>
      <CounterHeading screen={text.title} branchName={expected.branch.name} />

      <div className="mx-4 mb-4 space-y-4">
        {lastDecided !== null && deposit === null ? (
          <Notice kind={lastDecided.status === 'rejected' ? 'warning' : 'info'}>
            {formatMessage(text.lastDecided, {
              date: formatDate(lastDecided.businessDate, locale),
              amount: money(lastDecided.amount),
              status: statusLine(lastDecided, messages),
            })}
            {lastDecided.status === 'rejected' ? ` ${text.canResubmit}` : ''}
          </Notice>
        ) : null}

        <div className="bg-surface border-line border rounded-card p-4">
          <ExpectedCashList
            expected={expected}
            links={{
              cashSales: `/riwayat?from=${expected.businessDate}&to=${expected.businessDate}`,
              tillExpenses: '/pengeluaran',
            }}
            messages={messages}
            locale={locale}
          />
          {expected.cashSaleCount === 0 ? <p className="mt-3">{text.noCashSales}</p> : null}
        </div>

        <AmountBlock
          label={text.expectedBlock}
          amount={cashAmount(expected.expectedCashAmount)}
          note={formatDate(expected.businessDate, locale)}
        />

        <div className="bg-surface border-line border rounded-card p-4">
          {deposit === null ? (
            <DepositForm expected={expected} />
          ) : (
            <div className="space-y-3">
              <p role="status" className="notice notice-success">
                {formatMessage(text.alreadySubmitted, {
                  date: formatDate(deposit.businessDate, locale),
                })}
              </p>
              <dl className="max-w-xl">
                <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
                  <dt>{text.columnDeposited}</dt>
                  <dd className="pos-num">{money(deposit.amount)}</dd>
                </div>
                <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
                  <dt>{text.columnVariance}</dt>
                  <dd>
                    <VarianceAmount amount={deposit.varianceAmount} messages={messages} />
                  </dd>
                </div>
                <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
                  <dt>{text.columnStatus}</dt>
                  <dd>{statusLine(deposit, messages)}</dd>
                </div>
              </dl>
              <p className="text-ink-muted text-sm">
                {formatMessage(text.submittedBy, {
                  name: deposit.submittedBy.displayName,
                  time: time(deposit.submittedAt),
                })}
              </p>
              {deposit.note === '' ? null : <p>{deposit.note}</p>}
              <p>
                <Link href="/pengeluaran" className="pos-link inline-flex min-h-11 items-center">
                  {messages.expenses.title}
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

import Link from 'next/link';
import { Notice } from '@/components/data-views';
import { date as formatDate, money, signedMoney, time } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { DepositDecisionView } from '../schema';
import { AmountBlock, cashAmount, ExpectedCashList, VarianceAmount } from './cash-views';
import { DepositDecisionForm } from './deposit-decision-form';

/**
 * The decision page (FR-51, flow 3 2; 04-ui-plan.md 13.19): the arithmetic first, each figure
 * linking to what is behind it, then the navy block with the variance, then the decision.
 *
 * The arithmetic is **recomputed at render time**. When it no longer matches the snapshot the
 * branch submitted against, both figures are shown and the alert says why — the owner then
 * confirms the figure that is true now, which is the one the request carries back.
 */
export function DepositDecisionScreen({
  view,
  messages,
  locale,
}: {
  view: DepositDecisionView;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.deposits;
  const { deposit, expected } = view;
  const decided = deposit.status !== 'submitted';

  return (
    <OfficePage
      heading={formatMessage(text.decisionTitle, { branch: deposit.branchName })}
      note={formatDate(deposit.businessDate, locale)}
      action={
        <Link href="/setoran-kas" className="btn btn-outline">
          {text.seeAll}
        </Link>
      }
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          {view.hasMoved ? (
            <Notice kind="warning" live="alert">
              {formatMessage(text.moved, {
                expected: cashAmount(expected.expectedCashAmount),
                variance: signedMoney(view.currentVarianceAmount),
              })}
            </Notice>
          ) : null}
          {decided ? (
            <Notice kind="info">
              {formatMessage(text.decidedElsewhere, {
                status: messages.depositStatuses[deposit.status],
                time: deposit.decidedAt === null ? '' : time(deposit.decidedAt),
              })}
            </Notice>
          ) : null}

          <div className="mt-4">
            <ExpectedCashList
              expected={expected}
              links={{
                cashSales: `/transaksi?cabang=${deposit.branchId}&from=${deposit.businessDate}&to=${deposit.businessDate}`,
                tillExpenses: `/kelola-pengeluaran?cabang=${deposit.branchId}&from=${deposit.businessDate}&to=${deposit.businessDate}&sumber=till`,
              }}
              messages={messages}
              locale={locale}
            />
          </div>

          <dl className="mt-4 max-w-xl">
            <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
              <dt>{text.columnExpected}</dt>
              <dd className="pos-num">{cashAmount(expected.expectedCashAmount)}</dd>
            </div>
            <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
              <dt>{text.columnDeposited}</dt>
              <dd className="pos-num">{money(deposit.amount)}</dd>
            </div>
          </dl>

          <p className="text-ink-muted mt-3 text-sm">
            {formatMessage(text.submittedBy, {
              name: deposit.submittedBy.displayName,
              time: time(deposit.submittedAt),
            })}
          </p>
          {view.hasMoved ? (
            <p className="text-ink-muted text-sm">
              {formatMessage(text.snapshot, { amount: cashAmount(deposit.expectedCashAmount) })}
            </p>
          ) : null}
          {deposit.note === '' ? null : <p className="mt-2">{deposit.note}</p>}
          {deposit.surplusReason === null ? null : (
            <p className="mt-2">
              <span className="font-semibold">{text.surplusLabel}:</span> {deposit.surplusReason}
            </p>
          )}
        </div>

        <div className="min-w-0 lg:col-span-5">
          <AmountBlock
            label={text.varianceBlock}
            amount={signedMoney(view.currentVarianceAmount)}
            note={<VarianceAmount amount={view.currentVarianceAmount} messages={messages} />}
          />
          <div className="mt-6">
            <DepositDecisionForm
              deposit={deposit}
              expectedCashAmount={expected.expectedCashAmount}
              currentVarianceAmount={view.currentVarianceAmount}
              locale={locale}
            />
          </div>
          {decided && deposit.decidedBy !== null ? (
            <p className="text-ink-muted mt-4 text-sm">
              {formatMessage(text.decidedBy, {
                name: deposit.decidedBy.displayName,
                time: deposit.decidedAt === null ? '' : time(deposit.decidedAt),
              })}
            </p>
          ) : null}
          {deposit.status === 'rejected' && deposit.rejectReason !== null ? (
            <p className="mt-2">
              {formatMessage(text.rejectedWith, {
                reason: messages.depositRejectReasons[deposit.rejectReason],
              })}
            </p>
          ) : null}
        </div>
      </div>
    </OfficePage>
  );
}

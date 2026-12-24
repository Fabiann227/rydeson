import Link from 'next/link';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/data-views';
import { date as formatDate, money } from '@/components/format';
import { CounterHeading, FigureBand } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import type { Messages } from '@/messages';
import type { BranchExpenseSheet } from '../schema';
import { ExpenseTable } from './cash-views';
import { ExpenseForm } from './expense-form';

/**
 * Pengeluaran (04-ui-plan.md 13.5): the branch records what it spent. The form dominates; the
 * figure band above it answers the two questions a form cannot — how much petty cash is left
 * and how much today has already cost.
 *
 * Staff only, and read-only afterwards: FR-48 gives editing and voiding to the owner, and the
 * screen says so rather than showing controls that would be refused.
 *
 * The branch's notes to the owner (FR-52) are rendered under it by the page, in the `footer`
 * slot: 04-ui-plan.md 20 assumption 4 puts them in this screen's footer, and a feature must
 * not import another feature (architecture section 4).
 */
export function ExpenseScreen({
  sheet,
  footer,
  messages,
  locale,
}: {
  sheet: BranchExpenseSheet;
  /** What belongs under the day's expenses: the branch's staff notes (FR-52). */
  footer?: ReactNode;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.expenses;
  return (
    <>
      <CounterHeading screen={text.title} branchName={sheet.branch.name} />

      <div className="px-4 pb-4">
        <FigureBand
          figures={[
            { label: text.pettyCashHere, value: money(sheet.pettyCashBalanceAmount) },
            { label: text.todayTotal, value: money(sheet.todayTotalAmount) },
          ]}
        />
      </div>

      <div className="bg-surface border-line mx-4 mb-4 border rounded-card p-4">
        <h2 className="text-lg font-semibold">{text.formHeading}</h2>
        <div className="mt-3">
          <ExpenseForm
            branches={[]}
            branchId={sheet.branch.id}
            pettyCashBalanceAmount={sheet.pettyCashBalanceAmount}
            dateLabel={formatDate(sheet.businessDate, locale)}
          />
        </div>
      </div>

      <section aria-labelledby="pengeluaran-hari-ini" className="mx-4 mb-8">
        <h2 id="pengeluaran-hari-ini" className="pos-label border-line border-b pb-2">
          {text.listHeading}
        </h2>
        {sheet.rows.length === 0 ? (
          <EmptyState
            message={text.empty}
            action={
              <Link href="/setor-kas" className="pos-link inline-flex min-h-11 items-center">
                {text.openDeposit}
              </Link>
            }
          />
        ) : (
          <div className="mt-3">
            <ExpenseTable
              rows={sheet.rows}
              showBranch={false}
              showDate={false}
              messages={messages}
              locale={locale}
            />
          </div>
        )}
        <p className="text-ink-muted mt-3 max-w-prose text-sm">{text.readOnly}</p>
      </section>

      {footer}
    </>
  );
}

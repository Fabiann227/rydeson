import Link from 'next/link';
import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine } from '@/components/data-views';
import { money } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { Pagination, withQuery } from '@/components/range-picker';
import { listSelectable } from '@/features/branches/queries';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage } from '@/messages';
import { getPettyCash } from '../queries';
import { AmountBlock, PettyCashAccountsTable, PettyCashLedgerTable } from './cash-views';
import { TopUpForm } from './top-up-form';

/**
 * Petty Cash (FR-49; 04-ui-plan.md 13.18). With one branch in scope: the navy block with its
 * balance, the top-up form and the ledger with a running balance. With every branch in scope:
 * the four balances, lowest first, and no form — a top-up belongs to one branch.
 *
 * The page states the invariant it depends on: the balance equals the sum of its ledger.
 */
export async function PettyCashScreen({
  actor,
  scopeParam,
  page,
}: {
  actor: Actor;
  scopeParam: string | undefined;
  page: number;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.pettyCash;
  const branches = listSelectable(actor);
  const current = readBranchScope(scopeParam, branches);
  const scope = resolveReadScope(actor, current);
  const view = getPettyCash(scope, page, getClock());
  const one = view.branchId === null ? null : view.accounts[0];

  return (
    <OfficePage
      heading={text.title}
      note={text.equalsLedger}
      action={
        <Link href="/kelola-pengeluaran" className="btn btn-outline">
          {text.openExpenses}
        </Link>
      }
      scope={
        <BranchScopeRail
          path="/petty-cash"
          branches={branches}
          current={current}
          messages={messages}
        />
      }
    >
      {one ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-5">
            <AmountBlock
              label={formatMessage(text.balanceBlock, { branch: one.branchName })}
              amount={money(one.balanceAmount)}
              note={`${text.columnTopUpMonth}: ${money(one.topUpThisMonthAmount)} · ${text.columnSpentMonth}: ${money(one.spentThisMonthAmount)}`}
            />
            <div className="mt-6">
              <TopUpForm branchId={one.branchId} branchName={one.branchName} />
            </div>
            <p className="text-ink-muted mt-4 max-w-prose text-sm">{text.refusedElsewhere}</p>
          </div>

          <section aria-labelledby="kas-kecil-buku" className="min-w-0 xl:col-span-7">
            <h2 id="kas-kecil-buku" className="pos-label border-line border-b pb-2">
              {text.ledgerHeading}
            </h2>
            {view.entries.length === 0 ? (
              <EmptyState message={text.empty} />
            ) : (
              <div className="mt-3">
                <ResultLine>
                  {formatMessage(messages.common.showing, {
                    from: (view.page - 1) * view.pageSize + 1,
                    to: Math.min(view.page * view.pageSize, view.totalItems),
                    total: view.totalItems,
                  })}
                </ResultLine>
                <PettyCashLedgerTable entries={view.entries} messages={messages} locale={locale} />
                <Pagination
                  page={view.page}
                  totalPages={view.totalPages}
                  hrefFor={(next) =>
                    withQuery('/petty-cash', {
                      cabang: view.branchId ?? undefined,
                      page: String(next),
                    })
                  }
                  messages={messages}
                />
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          <div className="max-w-md">
            <AmountBlock label={text.totalBlock} amount={money(view.totalBalanceAmount)} />
          </div>
          <section aria-labelledby="kas-kecil-cabang" className="mt-8">
            <h2 id="kas-kecil-cabang" className="pos-label border-line border-b pb-2">
              {text.accountsHeading}
            </h2>
            <ResultLine>{text.lowestFirst}</ResultLine>
            <PettyCashAccountsTable
              accounts={view.accounts}
              hrefFor={(branchId) => withQuery('/petty-cash', { cabang: branchId })}
              messages={messages}
            />
            <p className="text-ink-muted mt-4 max-w-prose text-sm">{text.pickBranch}</p>
            <p className="text-ink-muted mt-2 max-w-prose text-sm">{text.refusedElsewhere}</p>
          </section>
        </>
      )}
    </OfficePage>
  );
}

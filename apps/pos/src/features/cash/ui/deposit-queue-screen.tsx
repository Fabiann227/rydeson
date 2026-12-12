import Link from 'next/link';
import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine } from '@/components/data-views';
import { money, quantity, signedMoney } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { Pagination, withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { DEPOSIT_STATUSES } from '@/domain/cash';
import { listSelectable } from '@/features/branches/queries';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage } from '@/messages';
import { listDeposits } from '../queries';
import { depositListParamsSchema } from '../schema';
import { DepositTable } from './cash-views';

/**
 * Setoran Kas (FR-51; 04-ui-plan.md 13.19): the owner's queue. What waits for a decision
 * comes first and oldest first inside that, because a queue is read from its head (flow 3 1).
 */
export async function DepositQueueScreen({
  actor,
  query,
}: {
  actor: Actor;
  query: RawSearchParams;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.deposits;
  const branches = listSelectable(actor);
  const current = readBranchScope(singleParam(query.cabang), branches);
  const params = depositListParamsSchema.safeParse({
    status: singleParam(query.status),
    page: singleParam(query.page),
  });
  const list = listDeposits(
    params.success ? params.data : {},
    resolveReadScope(actor, current),
    getClock(),
  );
  const keep = { cabang: current ?? undefined, status: singleParam(query.status) };

  return (
    <OfficePage
      heading={text.queueTitle}
      action={
        <Link href="/petty-cash" className="btn btn-outline">
          {messages.pettyCash.title}
        </Link>
      }
      scope={
        <BranchScopeRail
          path="/setoran-kas"
          branches={branches}
          current={current}
          keep={keep}
          messages={messages}
        />
      }
    >
      <FigureBand
        figures={[
          { label: text.waiting, value: quantity(list.waiting.count) },
          { label: text.waitingValue, value: money(list.waiting.amount) },
          { label: text.varianceThisMonth, value: signedMoney(list.varianceThisMonthAmount) },
        ]}
      />

      <form action="/setoran-kas" method="get" className="mt-6 flex flex-wrap items-end gap-3">
        {current ? <input type="hidden" name="cabang" value={current} /> : null}
        <div>
          <label htmlFor="filter-status" className="mb-1 block text-sm font-semibold">
            {text.filterStatus}
          </label>
          <select
            id="filter-status"
            name="status"
            defaultValue={singleParam(query.status) ?? ''}
            className="field-input"
          >
            <option value="">{text.filterAll}</option>
            {DEPOSIT_STATUSES.map((option) => (
              <option key={option} value={option}>
                {messages.depositStatuses[option]}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-outline">
          {messages.common.show}
        </button>
      </form>

      <section aria-labelledby="setoran-daftar" className="mt-8">
        <h2 id="setoran-daftar" className="pos-label border-line border-b pb-2">
          {text.queueHeading}
        </h2>
        {list.rows.length === 0 ? (
          <EmptyState
            message={list.status === 'submitted' ? text.queueEmpty : text.listEmpty}
            action={
              <Link href="/setoran-kas" className="pos-link inline-flex min-h-11 items-center">
                {text.seeAll}
              </Link>
            }
          />
        ) : (
          <div className="mt-3">
            <ResultLine>
              {formatMessage(messages.common.showing, {
                from: (list.page - 1) * list.pageSize + 1,
                to: Math.min(list.page * list.pageSize, list.totalItems),
                total: list.totalItems,
              })}
            </ResultLine>
            <DepositTable
              rows={list.rows}
              showBranch={current === null}
              hrefFor={(depositId) => `/setoran-kas/${depositId}`}
              messages={messages}
              locale={locale}
            />
            <Pagination
              page={list.page}
              totalPages={list.totalPages}
              hrefFor={(next) => withQuery('/setoran-kas', { ...keep, page: String(next) })}
              messages={messages}
            />
          </div>
        )}
      </section>
    </OfficePage>
  );
}

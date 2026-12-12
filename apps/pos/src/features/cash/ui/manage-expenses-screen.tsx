import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine } from '@/components/data-views';
import { date as formatDate, money, quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { Pagination, RangePicker, withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { EXPENSE_CATEGORIES, EXPENSE_SOURCES } from '@/domain/cash';
import { DomainError } from '@/domain/errors';
import { businessDateOf, earliestHistoryDate } from '@/domain/time';
import { listSelectable } from '@/features/branches/queries';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';
import { listExpenses } from '../queries';
import { expenseListParamsSchema, type ExpenseList } from '../schema';
import { ExpenseTable } from './cash-views';
import { ExpenseActions } from './expense-actions';
import { ExpenseForm } from './expense-form';

type ListResult = { ok: true; list: ExpenseList } | { ok: false; message: string };

/** An invalid URL parameter becomes a message under the range fields, never a 500. */
function loadList(
  query: RawSearchParams,
  actor: Actor,
  branchId: string | null,
  messages: Messages,
): ListResult {
  const params = expenseListParamsSchema.safeParse({
    from: singleParam(query.from),
    to: singleParam(query.to),
    category: singleParam(query.kategori),
    source: singleParam(query.sumber),
    page: singleParam(query.page),
  });
  if (!params.success) {
    return { ok: false, message: messages.validation.range_invalid_date };
  }
  try {
    return {
      ok: true,
      list: listExpenses(params.data, resolveReadScope(actor, branchId), getClock()),
    };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      return { ok: false, message: messages.validation.range_end_before_start };
    }
    throw error;
  }
}

/**
 * Kelola Pengeluaran (FR-48; 04-ui-plan.md 13.20): every branch's expenses in a range, the
 * figures they add up to split by source, and the owner's two actions per row. The same
 * recording form as the branch screen, with a branch select added.
 */
export async function ManageExpensesScreen({
  actor,
  query,
}: {
  actor: Actor;
  query: RawSearchParams;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.expenses;
  const branches = listSelectable(actor);
  const current = readBranchScope(singleParam(query.cabang), branches);
  const result = loadList(query, actor, current, messages);
  const list = result.ok ? result.list : null;
  const today = businessDateOf(getClock().now());
  const keep = {
    cabang: current ?? undefined,
    kategori: singleParam(query.kategori),
    sumber: singleParam(query.sumber),
  };

  return (
    <OfficePage
      heading={text.manageTitle}
      scope={
        <BranchScopeRail
          path="/kelola-pengeluaran"
          branches={branches}
          current={current}
          keep={keep}
          messages={messages}
        />
      }
    >
      {list ? (
        <FigureBand
          figures={[
            { label: text.rangeTotal, value: money(list.totals.totalAmount) },
            { label: text.fromTill, value: money(list.totals.tillAmount) },
            { label: text.fromPettyCash, value: money(list.totals.pettyCashAmount) },
          ]}
          beneath={
            list.totals.voidedCount > 0
              ? formatMessage(text.voidedLine, {
                  n: quantity(list.totals.voidedCount),
                  amount: money(list.totals.voidedAmount),
                })
              : undefined
          }
        />
      ) : null}

      <div className="mt-6">
        <RangePicker
          path="/kelola-pengeluaran"
          range={list ? list.range : null}
          today={today}
          earliest={earliestHistoryDate(today)}
          keep={keep}
          error={result.ok ? null : result.message}
          messages={messages}
        >
          <div>
            <label htmlFor="filter-kategori" className="mb-1 block text-sm font-semibold">
              {text.filterCategory}
            </label>
            <select
              id="filter-kategori"
              name="kategori"
              defaultValue={singleParam(query.kategori) ?? ''}
              className="field-input"
            >
              <option value="">{text.filterAllCategories}</option>
              {EXPENSE_CATEGORIES.map((option) => (
                <option key={option} value={option}>
                  {messages.expenseCategories[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="filter-sumber" className="mb-1 block text-sm font-semibold">
              {text.filterSource}
            </label>
            <select
              id="filter-sumber"
              name="sumber"
              defaultValue={singleParam(query.sumber) ?? ''}
              className="field-input"
            >
              <option value="">{text.filterAllSources}</option>
              {EXPENSE_SOURCES.map((option) => (
                <option key={option} value={option}>
                  {messages.expenseSources[option]}
                </option>
              ))}
            </select>
          </div>
        </RangePicker>
      </div>

      {list ? (
        <section aria-labelledby="pengeluaran-daftar" className="mt-8">
          <h2 id="pengeluaran-daftar" className="pos-label border-line border-b pb-2">
            {text.manageTitle}
          </h2>
          {list.rows.length === 0 ? (
            <EmptyState message={text.emptyRange} />
          ) : (
            <div className="mt-3">
              <ResultLine>
                {formatMessage(messages.common.showing, {
                  from: (list.page - 1) * list.pageSize + 1,
                  to: Math.min(list.page * list.pageSize, list.totalItems),
                  total: list.totalItems,
                })}
              </ResultLine>
              <ExpenseTable
                rows={list.rows}
                showBranch={current === null}
                showDate
                actionFor={(expense) => <ExpenseActions expense={expense} locale={locale} />}
                messages={messages}
                locale={locale}
              />
              <Pagination
                page={list.page}
                totalPages={list.totalPages}
                hrefFor={(next) =>
                  withQuery('/kelola-pengeluaran', {
                    ...keep,
                    from: list.range.from,
                    to: list.range.to,
                    page: String(next),
                  })
                }
                messages={messages}
              />
            </div>
          )}
        </section>
      ) : null}

      <section aria-labelledby="pengeluaran-catat" className="mt-10 max-w-xl">
        <h2 id="pengeluaran-catat" className="pos-label border-line border-b pb-2">
          {text.formHeading}
        </h2>
        <div className="mt-3">
          <ExpenseForm
            branches={branches.filter((branch) => branch.isActive)}
            branchId={current}
            pettyCashBalanceAmount={null}
            dateLabel={formatDate(today, locale)}
          />
        </div>
      </section>
    </OfficePage>
  );
}

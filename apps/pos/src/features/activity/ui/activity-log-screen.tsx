import Link from 'next/link';
import { BranchScopeRail, readBranchScope, type ScopeBranch } from '@/components/branch-scope-rail';
import { EmptyState, Notice, ResultLine, TableScroll } from '@/components/data-views';
import { dateTime, quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { Pagination, RangePicker, withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { ACTIVITY_ACTIONS } from '@/domain/activity';
import { DomainError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { businessDateOf, earliestHistoryDate } from '@/domain/time';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';
import { listActivity } from '../queries';
import { activityListParamsSchema, type ActivityEntryView, type ActivityList } from '../schema';
import { activityRecordHref } from './record-link';

type ListResult = { ok: true; list: ActivityList } | { ok: false; message: string };

const PATH = '/log-aktivitas';

/** An invalid URL parameter becomes a message under the range fields, never a 500. */
function loadList(
  query: RawSearchParams,
  actor: Actor,
  branchId: string | null,
  messages: Messages,
): ListResult {
  const params = activityListParamsSchema.safeParse({
    from: singleParam(query.from),
    to: singleParam(query.to),
    action: singleParam(query.action),
    actorUserId: singleParam(query.akun),
    page: singleParam(query.page),
  });
  if (!params.success) {
    return { ok: false, message: messages.validation.range_invalid_date };
  }
  try {
    return {
      ok: true,
      list: listActivity(params.data, resolveReadScope(actor, branchId), getClock()),
    };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      return { ok: false, message: messages.validation.range_end_before_start };
    }
    throw error;
  }
}

/** "Cabang Dago", "Pusat" or "Seluruh usaha" — see `schema.ts` on why a null has two meanings. */
function placeText(entry: ActivityEntryView, messages: Messages): string {
  switch (entry.place.kind) {
    case 'branch':
      return entry.place.branchName;
    case 'central':
      return messages.activityLog.placeCentral;
    case 'business':
      return messages.activityLog.placeBusiness;
  }
}

function EntryRow({
  entry,
  messages,
  locale,
}: {
  entry: ActivityEntryView;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.activityLog;
  const kind = messages.activityRecordKinds[entry.recordKind];
  const href = activityRecordHref(entry);

  return (
    <tr>
      {/* No `whitespace-nowrap`: inside a fixed-layout cell it would overflow rather than
          wrap, which is the whole thing this table is avoiding. */}
      <td className="pos-num">{dateTime(entry.at, locale)}</td>
      <th scope="row" className="font-normal">
        {entry.actorName}
        <span className="text-ink-muted block text-sm">{messages.roles[entry.actorRole]}</span>
      </th>
      <td>{placeText(entry, messages)}</td>
      <td>{messages.activityActions[entry.action]}</td>
      <td>
        {href ? (
          <Link href={href} className="pos-link">
            {formatMessage(text.openRecord, { kind })}
          </Link>
        ) : (
          <>
            {kind}
            <span className="sr-only"> — {text.noRecord}</span>
          </>
        )}
      </td>
    </tr>
  );
}

/**
 * Log Aktivitas (FR-61; 04-ui-plan.md 13.27): hold the operation accountable.
 *
 * **Read-only for everyone, including the owner.** There is no action on this screen and no
 * endpoint behind it: `activity_log` has an append-only trigger, so the sentence under the
 * heading is a statement about the database and not about this page's restraint.
 *
 * A table and not list rows, unlike Catatan Karyawan: every cell here is a short fact — an
 * instant, a name, a place, an action — and five of them line up for comparison down the
 * column, which is what a table is for.
 */
export async function ActivityLogScreen({
  actor,
  branches,
  query,
}: {
  actor: Actor;
  branches: ScopeBranch[];
  query: RawSearchParams;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.activityLog;
  const current = readBranchScope(singleParam(query.cabang), branches);
  const result = loadList(query, actor, current, messages);
  const list = result.ok ? result.list : null;
  const today = businessDateOf(getClock().now());
  const keep = {
    cabang: current ?? undefined,
    action: singleParam(query.action),
    akun: singleParam(query.akun),
  };

  return (
    <OfficePage
      heading={text.title}
      note={text.appendOnlyNote}
      scope={
        <BranchScopeRail
          path={PATH}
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
            { label: text.figureEntries, value: quantity(list.totalItems) },
            { label: text.figureActors, value: quantity(list.actorCount) },
            { label: text.figureActions, value: quantity(list.actionCount) },
          ]}
        />
      ) : null}

      <section aria-label={text.filters} className="mt-6">
        <RangePicker
          path={PATH}
          range={list ? list.range : null}
          today={today}
          earliest={earliestHistoryDate(today)}
          keep={keep}
          error={result.ok ? null : result.message}
          messages={messages}
        >
          <div className="min-w-0 flex-1 basis-40 md:flex-none">
            <label htmlFor="log-akun" className="mb-1 block text-sm font-semibold">
              {text.filterActor}
            </label>
            <select
              id="log-akun"
              name="akun"
              defaultValue={singleParam(query.akun) ?? ''}
              className="field-input"
            >
              <option value="">{text.filterAllActors}</option>
              {(list?.actors ?? []).map((option) => (
                <option key={option.userId} value={option.userId}>
                  {option.displayName}
                </option>
              ))}
            </select>
          </div>
          <div className="min-w-0 flex-1 basis-40 md:flex-none">
            <label htmlFor="log-tindakan" className="mb-1 block text-sm font-semibold">
              {text.filterAction}
            </label>
            <select
              id="log-tindakan"
              name="action"
              defaultValue={singleParam(query.action) ?? ''}
              className="field-input"
            >
              <option value="">{text.filterAllActions}</option>
              {ACTIVITY_ACTIONS.map((action) => (
                <option key={action} value={action}>
                  {messages.activityActions[action]}
                </option>
              ))}
            </select>
          </div>
        </RangePicker>
      </section>

      {list ? (
        <section aria-labelledby="log-daftar" className="mt-8">
          <h2 id="log-daftar" className="pos-label border-line border-b pb-2">
            {text.listHeading}
          </h2>
          {list.pageRequested > list.page ? (
            <div className="mt-3">
              <Notice kind="info">
                {formatMessage(text.pageAdjusted, {
                  asked: list.pageRequested,
                  shown: list.page,
                  total: list.totalPages,
                })}
              </Notice>
            </div>
          ) : null}
          {list.items.length === 0 ? (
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
              <TableScroll label={text.tableLabel}>
                <table className="data-table data-table-fixed">
                  <caption className="sr-only">{text.tableLabel}</caption>
                  {/* The instant and the place are short; the account, the action and the
                      record reference are phrases and get the room. */}
                  <colgroup>
                    <col className="w-2/12" />
                    <col className="w-3/12" />
                    <col className="w-2/12" />
                    <col className="w-3/12" />
                    <col className="w-2/12" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">{text.columnTime}</th>
                      <th scope="col">{text.columnActor}</th>
                      <th scope="col">{text.columnBranch}</th>
                      <th scope="col">{text.columnAction}</th>
                      <th scope="col">{text.columnRecord}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.items.map((entry) => (
                      <EntryRow key={entry.id} entry={entry} messages={messages} locale={locale} />
                    ))}
                  </tbody>
                </table>
              </TableScroll>
              <Pagination
                page={list.page}
                totalPages={list.totalPages}
                hrefFor={(next) =>
                  withQuery(PATH, {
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
          <p className="text-ink-muted mt-4 max-w-prose text-sm">{text.privacyNote}</p>
        </section>
      ) : null}
    </OfficePage>
  );
}

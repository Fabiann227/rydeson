import Link from 'next/link';
import { BranchScopeRail, readBranchScope, type ScopeBranch } from '@/components/branch-scope-rail';
import {
  EmptyState,
  Notice,
  ResultLine,
  StatusText,
  SubNav,
  TableScroll,
} from '@/components/data-views';
import { dateTime } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { Pagination, RangePicker, withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { DomainError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { OUTBOX_EVENTS } from '@/domain/outbox';
import { businessDateOf, earliestHistoryDate } from '@/domain/time';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';
import { listOutbox } from '../queries';
import { outboxListParamsSchema, type OutboxList, type OutboxMessageView } from '../schema';

type ListResult = { ok: true; list: OutboxList } | { ok: false; message: string };

const PATH = '/pengaturan/pesan';

function loadList(
  query: RawSearchParams,
  actor: Actor,
  branchId: string | null,
  messages: Messages,
  locale: Locale,
): ListResult {
  const params = outboxListParamsSchema.safeParse({
    from: singleParam(query.from),
    to: singleParam(query.to),
    event: singleParam(query.event),
    page: singleParam(query.page),
  });
  if (!params.success) {
    return { ok: false, message: messages.validation.range_invalid_date };
  }
  try {
    return {
      ok: true,
      list: listOutbox(params.data, resolveReadScope(actor, branchId), getClock(), locale),
    };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      return { ok: false, message: messages.validation.range_end_before_start };
    }
    throw error;
  }
}

/**
 * The record a message points at, with the word for its kind — or `null` where the reference
 * names a day rather than a record, which `daily_closing` and `no_clock_in` both do.
 */
function reference(
  message: OutboxMessageView,
  messages: Messages,
): { href: string; kind: string } | null {
  if (message.referenceId === null) {
    return null;
  }
  const kinds = messages.activityRecordKinds;
  switch (message.referenceKind) {
    case 'deposit':
      return { href: `/setoran-kas/${message.referenceId}`, kind: kinds.deposit };
    case 'stock_count':
      return { href: `/monitor-stok/hitungan/${message.referenceId}`, kind: kinds.stock_count };
    case 'sale':
      return { href: `/transaksi/${message.referenceId}`, kind: kinds.sale };
    case 'promo':
      return { href: `/promo/${message.referenceId}`, kind: kinds.promo };
    case 'business_date':
    case 'attendance_date':
      return null;
  }
}

function MessageRow({
  message,
  readingLocale,
  messages,
  locale,
}: {
  message: OutboxMessageView;
  readingLocale: Locale;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.messageLog;
  const linked = reference(message, messages);

  return (
    <tr>
      <td className="pos-num align-top">{dateTime(message.at, locale)}</td>
      <th scope="row" className="align-top font-normal">
        {messages.outboxEvents[message.event]}
        <span className="text-ink-muted block text-sm">
          {message.branch ? message.branch.name : text.recipientBusiness}
        </span>
      </th>
      <td className="align-top">{message.recipientLabel}</td>
      <td className="align-top">
        {message.messageText}
        {message.locale === readingLocale ? null : (
          <span className="text-ink-muted mt-1 block text-sm">
            {message.locale === 'id' ? text.composedIn : text.composedInEn}
          </span>
        )}
      </td>
      <td className="align-top">
        <StatusText word={text.statusNotSent} tone="sim" />
      </td>
      <td className="align-top">
        {linked ? (
          <Link href={linked.href} className="pos-link">
            {formatMessage(messages.activityLog.openRecord, { kind: linked.kind })}
          </Link>
        ) : (
          <span className="text-ink-muted">{messages.common.none}</span>
        )}
      </td>
    </tr>
  );
}

/**
 * Pengaturan › Pesan (simulasi) (FR-64; 04-ui-plan.md 13.28): what **would** have been sent.
 *
 * The whole screen is a reader. `message_outbox` is written only by `appendOutboxMessage`,
 * inside the transaction of the event that caused the message, and its `status` column has a
 * CHECK admitting the single value `not_sent` — so the notice at the top is a statement about
 * the schema, not a promise about this page (ADR 0009). There is no resend, no retry, no
 * delete and no endpoint.
 *
 * The stored text is shown as stored rather than re-rendered in the reading language,
 * because what the owner has to be able to check is the message as it would have gone out,
 * in the language of whoever caused it. A row composed in the other language says so, and
 * the note under the table explains why.
 */
export async function MessageLogScreen({
  actor,
  branches,
  query,
}: {
  actor: Actor;
  branches: ScopeBranch[];
  query: RawSearchParams;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.messageLog;
  const current = readBranchScope(singleParam(query.cabang), branches);
  const result = loadList(query, actor, current, messages, locale);
  const list = result.ok ? result.list : null;
  const today = businessDateOf(getClock().now());
  const keep = { cabang: current ?? undefined, event: singleParam(query.event) };

  return (
    <OfficePage
      heading={messages.settings.title}
      subNav={
        <SubNav
          label={messages.settings.views}
          views={[
            { href: '/pengaturan', label: messages.settings.viewGeneral, current: false },
            { href: PATH, label: messages.settings.viewMessages, current: true },
          ]}
        />
      }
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
      <Notice kind="sim">{text.simulationNote}</Notice>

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
            <label htmlFor="pesan-kejadian" className="mb-1 block text-sm font-semibold">
              {text.filterEvent}
            </label>
            <select
              id="pesan-kejadian"
              name="event"
              defaultValue={singleParam(query.event) ?? ''}
              className="field-input"
            >
              <option value="">{text.filterAllEvents}</option>
              {OUTBOX_EVENTS.map((event) => (
                <option key={event} value={event}>
                  {messages.outboxEvents[event]}
                </option>
              ))}
            </select>
          </div>
        </RangePicker>
      </section>

      {list ? (
        <section aria-labelledby="pesan-daftar" className="mt-8">
          <h2 id="pesan-daftar" className="pos-label border-line border-b pb-2">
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
              {/* Six columns do not fit 360 px however the message wraps: measured at 588 px
                  of content against a 360 px viewport, which pushed the **document** sideways
                  until this scroll region was put back. The same pattern as every other
                  office ledger (04-ui-plan.md 12.1, "awkward data"). */}
              <TableScroll label={text.tableLabel}>
                <table className="data-table data-table-fixed data-table-fixed-wide">
                  <caption className="sr-only">{text.tableLabel}</caption>
                  {/* The message is the point of the screen, so it takes the widest column. */}
                  <colgroup>
                    <col className="w-2/12" />
                    <col className="w-2/12" />
                    <col className="w-2/12" />
                    <col className="w-3/12" />
                    <col className="w-1/12" />
                    <col className="w-2/12" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">{text.columnTime}</th>
                      <th scope="col">{text.columnEvent}</th>
                      <th scope="col">{text.columnRecipient}</th>
                      <th scope="col">{text.columnMessage}</th>
                      <th scope="col">{text.columnStatus}</th>
                      <th scope="col">{text.columnRecord}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.items.map((message) => (
                      <MessageRow
                        key={message.id}
                        message={message}
                        readingLocale={locale}
                        messages={messages}
                        locale={locale}
                      />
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
          <div className="text-ink-muted mt-4 max-w-prose space-y-2 text-sm">
            <p>{text.noPhoneColumn}</p>
            {list.hasOtherLanguage ? <p>{text.languageNote}</p> : null}
          </div>
        </section>
      ) : null}
    </OfficePage>
  );
}

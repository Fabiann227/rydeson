import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine } from '@/components/data-views';
import { quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { Pagination, RangePicker, withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { DomainError } from '@/domain/errors';
import { NOTE_READ_FILTERS } from '@/domain/people';
import { businessDateOf, earliestHistoryDate } from '@/domain/time';
import { listSelectable } from '@/features/branches/queries';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';
import { listNotes } from '../queries';
import { noteListParamsSchema, type StaffNoteList } from '../schema';
import { NoteReadButton } from './note-read-button';
import { StaffNoteRow } from './people-views';

type ListResult = { ok: true; list: StaffNoteList } | { ok: false; message: string };

/** An invalid URL parameter becomes a message under the range fields, never a 500. */
function loadList(
  query: RawSearchParams,
  actor: Actor,
  branchId: string | null,
  messages: Messages,
): ListResult {
  const params = noteListParamsSchema.safeParse({
    from: singleParam(query.from),
    to: singleParam(query.to),
    status: singleParam(query.status),
    page: singleParam(query.page),
  });
  if (!params.success) {
    return { ok: false, message: messages.validation.range_invalid_date };
  }
  try {
    return {
      ok: true,
      list: listNotes(params.data, resolveReadScope(actor, branchId), getClock()),
    };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      return { ok: false, message: messages.validation.range_end_before_start };
    }
    throw error;
  }
}

/**
 * Catatan Karyawan (FR-52; 04-ui-plan.md 13.21): what the branches tell the owner.
 *
 * **List rows, not a table**, because a note is 10 to 500 characters of prose and prose does
 * not belong in a cell. Each row carries the body at a readable measure, the branch, author
 * and instant under it, and at the right either the word "Belum dibaca" with the action or
 * the date it was read. The unread state is weight plus a word, never colour alone.
 */
export async function StaffNotesScreen({ actor, query }: { actor: Actor; query: RawSearchParams }) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.staffNotes;
  const branches = listSelectable(actor);
  const current = readBranchScope(singleParam(query.cabang), branches);
  const result = loadList(query, actor, current, messages);
  const list = result.ok ? result.list : null;
  const today = businessDateOf(getClock().now());
  const keep = { cabang: current ?? undefined, status: singleParam(query.status) };

  return (
    <OfficePage
      heading={text.title}
      scope={
        <BranchScopeRail
          path="/catatan-karyawan"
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
            { label: text.figureUnread, value: quantity(list.unreadCount) },
            { label: text.figureInRange, value: quantity(list.totalItems) },
          ]}
        />
      ) : null}

      <div className="mt-6">
        <RangePicker
          path="/catatan-karyawan"
          range={list ? list.range : null}
          today={today}
          earliest={earliestHistoryDate(today)}
          keep={keep}
          error={result.ok ? null : result.message}
          messages={messages}
        >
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
              {NOTE_READ_FILTERS.map((option) => (
                <option key={option} value={option}>
                  {option === 'unread' ? text.filterUnread : text.filterRead}
                </option>
              ))}
            </select>
          </div>
        </RangePicker>
      </div>

      {list ? (
        <section aria-labelledby="catatan-daftar" className="mt-8">
          <h2 id="catatan-daftar" className="pos-label border-line border-b pb-2">
            {text.listHeading}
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
              <ul className="border-line border-t">
                {list.rows.map((note) => (
                  <StaffNoteRow
                    key={note.id}
                    note={note}
                    messages={messages}
                    locale={locale}
                    action={<NoteReadButton note={note} locale={locale} />}
                  />
                ))}
              </ul>
              <Pagination
                page={list.page}
                totalPages={list.totalPages}
                hrefFor={(next) =>
                  withQuery('/catatan-karyawan', {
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
    </OfficePage>
  );
}

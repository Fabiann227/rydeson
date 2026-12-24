import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, Notice, ResultLine } from '@/components/data-views';
import { quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { Pagination, RangePicker, withQuery } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { DomainError } from '@/domain/errors';
import { businessDateOf, earliestHistoryDate } from '@/domain/time';
import { listSelectable } from '@/features/branches/queries';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';
import { listAttendance } from '../queries';
import { attendanceListParamsSchema, type AttendanceList } from '../schema';
import { AttendanceTable } from './people-views';

type ListResult = { ok: true; list: AttendanceList } | { ok: false; message: string };

function loadList(
  query: RawSearchParams,
  actor: Actor,
  branchId: string | null,
  messages: Messages,
): ListResult {
  const params = attendanceListParamsSchema.safeParse({
    from: singleParam(query.from),
    to: singleParam(query.to),
    staffUserId: singleParam(query.staf),
    page: singleParam(query.page),
  });
  if (!params.success) {
    return { ok: false, message: messages.validation.range_invalid_date };
  }
  try {
    return {
      ok: true,
      list: listAttendance(params.data, resolveReadScope(actor, branchId), getClock()),
    };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      return { ok: false, message: messages.validation.range_end_before_start };
    }
    throw error;
  }
}

/**
 * Absensi Karyawan (FR-53, FR-54; 04-ui-plan.md 13.22): who clocked in where and when.
 *
 * The "Foto" column holds a **word** — "Foto simulasi" or "Tanpa foto" — and never an image
 * or an icon, and the page says once, at the top, that no photograph was ever stored and
 * that no image column exists. A reader who expects photographs is told why there are none
 * before they wonder (plan 13.22, NFR-18).
 */
export async function StaffAttendanceScreen({
  actor,
  query,
}: {
  actor: Actor;
  query: RawSearchParams;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.attendance;
  const branches = listSelectable(actor);
  const current = readBranchScope(singleParam(query.cabang), branches);
  const result = loadList(query, actor, current, messages);
  const list = result.ok ? result.list : null;
  const today = businessDateOf(getClock().now());
  const keep = { cabang: current ?? undefined, staf: singleParam(query.staf) };

  return (
    <OfficePage
      heading={text.monitorTitle}
      scope={
        <BranchScopeRail
          path="/absensi-karyawan"
          branches={branches}
          current={current}
          keep={keep}
          messages={messages}
        />
      }
    >
      <Notice kind="sim">{text.monitorNotice}</Notice>

      {list ? (
        <div className="mt-6">
          <FigureBand
            figures={[
              {
                label: formatMessage(text.figureClockedIn, {
                  m: quantity(list.figures.activeStaffCount),
                }),
                value: quantity(list.figures.clockedInToday),
              },
              { label: text.figureWithoutPhoto, value: quantity(list.figures.withoutPhotoCount) },
              {
                label: text.figureMissingToday,
                value: quantity(list.figures.missingTodayCount),
              },
            ]}
            beneath={list.figures.clockedInToday === 0 ? text.emptyToday : undefined}
          />
        </div>
      ) : null}

      <div className="mt-6">
        <RangePicker
          path="/absensi-karyawan"
          range={list ? list.range : null}
          today={today}
          earliest={earliestHistoryDate(today)}
          keep={keep}
          error={result.ok ? null : result.message}
          messages={messages}
        >
          <div>
            <label htmlFor="filter-staf" className="mb-1 block text-sm font-semibold">
              {text.filterStaff}
            </label>
            <select
              id="filter-staf"
              name="staf"
              defaultValue={singleParam(query.staf) ?? ''}
              className="field-input"
            >
              <option value="">{text.filterAllStaff}</option>
              {(list?.staffOptions ?? []).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.displayName} — {option.branchName}
                </option>
              ))}
            </select>
          </div>
        </RangePicker>
      </div>

      {list ? (
        <section aria-labelledby="absensi-daftar" className="mt-8">
          <h2 id="absensi-daftar" className="pos-label border-line border-b pb-2">
            {text.monitorTitle}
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
              <AttendanceTable
                rows={list.rows}
                showBranch={current === null}
                showStaff
                messages={messages}
                locale={locale}
              />
              <Pagination
                page={list.page}
                totalPages={list.totalPages}
                hrefFor={(next) =>
                  withQuery('/absensi-karyawan', {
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
          <figure className="bg-surface border-line mt-6 border rounded-card p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={list.placeholderImage}
              alt={text.placeholderAlt}
              width={120}
              height={120}
              className="h-30 w-30"
            />
            <figcaption className="text-ink-muted mt-2 max-w-prose text-sm">
              {text.placeholderCaption}
            </figcaption>
          </figure>
        </section>
      ) : null}
    </OfficePage>
  );
}

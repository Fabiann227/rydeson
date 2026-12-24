import { Notice } from '@/components/data-views';
import { clockTime, date as formatDate } from '@/components/format';
import { CounterHeading } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { AttendanceToday } from '../schema';
import { AttendanceCapture } from './attendance-capture';
import { AttendanceTable, PhotoMarkerText } from './people-views';

/**
 * Absensi (04-ui-plan.md 13.8; FR-53, FR-54, NFR-15): today's state, the capture panel, and
 * the last seven days. The dominant element is the clock-in action; the record above it
 * answers "have I already" before anything is pressed.
 *
 * The record is append-only and no role may edit or delete it, which the screen states
 * rather than leaving to be discovered (FR-53).
 */
export function AttendanceScreen({
  view,
  messages,
  locale,
}: {
  view: AttendanceToday;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.attendance;
  const { today, nextKind } = view;

  return (
    <>
      <CounterHeading
        screen={text.title}
        branchName={view.branch.name}
        note={
          <span className="pos-num">
            {formatDate(view.businessDate, locale)} · {text.dateFromServer}
          </span>
        }
      />

      {/*
        Two columns only while there is something to record. Once the shift is complete the
        capture panel is gone, and a two-column grid would leave half the screen empty beside
        a full right-hand column — which is what the 1440 px review screenshot showed.
      */}
      <div
        className={`mx-4 mb-8 space-y-6 ${
          nextKind === null
            ? 'max-w-3xl'
            : 'lg:grid lg:grid-cols-2 lg:items-start lg:gap-6 lg:space-y-0'
        }`}
      >
        {nextKind === null ? (
          <Notice kind="success" live="status">
            {formatMessage(text.alreadyComplete, {
              in: today.clockIn === null ? '' : clockTime(today.clockIn.recordedAt),
              out: today.clockOut === null ? '' : clockTime(today.clockOut.recordedAt),
            })}
          </Notice>
        ) : (
          <section aria-labelledby="absensi-tindakan" className="space-y-4">
            <h2 id="absensi-tindakan" className="pos-label border-line border-b pb-2">
              {text.recordHeading}
            </h2>
            {nextKind === 'clock_out' && today.clockIn !== null ? (
              <Notice kind="info">
                {formatMessage(text.alreadyClockedIn, {
                  time: clockTime(today.clockIn.recordedAt),
                })}
              </Notice>
            ) : null}
            <AttendanceCapture nextKind={nextKind} branchId={view.branch.id} />
            <p className="text-ink-muted max-w-prose text-sm">{text.immutable}</p>
          </section>
        )}

        <section aria-labelledby="absensi-hari-ini" className="space-y-4">
          <h2 id="absensi-hari-ini" className="pos-label border-line border-b pb-2">
            {text.todayHeading}
          </h2>
          <dl className="bg-surface border-line border rounded-card p-4">
            <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
              <dt>{text.labelClockIn}</dt>
              <dd className="pos-num">
                {today.clockIn === null ? text.notYet : clockTime(today.clockIn.recordedAt)}
              </dd>
            </div>
            <div className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2">
              <dt>{text.labelClockOut}</dt>
              <dd className="pos-num">
                {today.clockOut === null ? text.notYet : clockTime(today.clockOut.recordedAt)}
              </dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 py-2">
              <dt>{text.labelPhoto}</dt>
              <dd>
                <PhotoMarkerText
                  marker={today.clockIn?.photoMarker ?? today.clockOut?.photoMarker ?? null}
                  messages={messages}
                />
              </dd>
            </div>
          </dl>

          {today.clockIn !== null || today.clockOut !== null ? (
            <figure className="bg-surface border-line border rounded-card p-4">
              {/* A plain <img>: next/image adds an inline style, which the CSP forbids. The
                  artwork itself says "foto simulasi", so a screenshot cannot pass for a
                  photograph (FR-54). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={view.placeholderImage}
                alt={text.placeholderAlt}
                width={120}
                height={120}
                className="h-30 w-30"
              />
              <figcaption className="text-ink-muted mt-2 max-w-prose text-sm">
                {text.placeholderCaption}
              </figcaption>
            </figure>
          ) : null}

          <div>
            <h3 className="pos-label border-line border-b pb-2">{text.weekHeading}</h3>
            <div className="mt-3">
              <AttendanceTable
                rows={view.week}
                showBranch={false}
                showStaff={false}
                messages={messages}
                locale={locale}
              />
            </div>
          </div>

          {nextKind === null ? (
            <p className="text-ink-muted max-w-prose text-sm">{text.immutable}</p>
          ) : null}
        </section>
      </div>
    </>
  );
}

import type { ReactNode } from 'react';
import { clockTime, date as formatDate, dateTime } from '@/components/format';
import { StatusText, TableScroll } from '@/components/data-views';
import type { Locale } from '@/domain/format';
import type { PhotoMarker } from '@/domain/people';
import { formatMessage, type Messages } from '@/messages';
import type { AttendanceDayView, StaffNoteView } from '../schema';

/**
 * The presentation both monitors and the staff screen share. Nothing here renders an image
 * of a person: the "Foto" column is a **word** in both languages and never an icon, because
 * no photograph exists to show (FR-54, plan 13.22).
 */

/** "Foto simulasi" / "Tanpa foto", in words, with the tone only reinforcing them. */
export function PhotoMarkerText({
  marker,
  messages,
}: {
  marker: PhotoMarker | null;
  messages: Messages;
}) {
  if (marker === null) {
    return <StatusText word={messages.attendance.none} tone="muted" />;
  }
  return (
    <StatusText
      word={messages.photoMarkers[marker]}
      tone={marker === 'foto_simulasi' ? 'sim' : 'muted'}
    />
  );
}

/** `07.12 WIB`, or "—" with the word "Tidak ada" where nothing was recorded (plan 13.22). */
function InstantCell({ recordedAt, messages }: { recordedAt: string | null; messages: Messages }) {
  if (recordedAt === null) {
    return (
      <>
        <span aria-hidden="true">— </span>
        <StatusText word={messages.attendance.none} tone="muted" />
      </>
    );
  }
  return <span className="pos-num">{clockTime(recordedAt)}</span>;
}

/**
 * One row per (date, branch, staff) with both instants and both markers. The branch and the
 * staff columns are dropped on the staff member's own screen, where both are the session's.
 */
export function AttendanceTable({
  rows,
  showBranch,
  showStaff,
  messages,
  locale,
}: {
  rows: AttendanceDayView[];
  showBranch: boolean;
  showStaff: boolean;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.attendance;
  return (
    <TableScroll label={text.monitorTitle}>
      <table className="data-table w-full">
        <thead>
          <tr>
            <th scope="col">{text.columnDate}</th>
            {showBranch ? <th scope="col">{text.columnBranch}</th> : null}
            {showStaff ? <th scope="col">{text.columnStaff}</th> : null}
            <th scope="col">{text.columnIn}</th>
            <th scope="col">{text.columnOut}</th>
            <th scope="col">{text.columnPhoto}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.businessDate}|${row.branchId}|${row.staffUserId}`}>
              <td className="pos-num whitespace-nowrap">{formatDate(row.businessDate, locale)}</td>
              {showBranch ? <td>{row.branchName}</td> : null}
              {showStaff ? <td>{row.staffDisplayName}</td> : null}
              <td className="whitespace-nowrap">
                <InstantCell recordedAt={row.clockIn?.recordedAt ?? null} messages={messages} />
              </td>
              <td className="whitespace-nowrap">
                <InstantCell recordedAt={row.clockOut?.recordedAt ?? null} messages={messages} />
              </td>
              <td className="whitespace-nowrap">
                <PhotoMarkerText
                  marker={row.clockIn?.photoMarker ?? row.clockOut?.photoMarker ?? null}
                  messages={messages}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

/**
 * One note as a list row, not a table cell: 10 to 500 characters of prose belong at a
 * readable measure (plan 13.21). The unread state is carried by the **word** "Belum dibaca"
 * and by weight, never by colour alone (plan section 15).
 */
export function StaffNoteRow({
  note,
  messages,
  locale,
  action,
}: {
  note: StaffNoteView;
  messages: Messages;
  locale: Locale;
  /** The owner's "Tandai sudah dibaca"; absent on a staff session (FR-52). */
  action?: ReactNode;
}) {
  const text = messages.staffNotes;
  const isUnread = note.readAt === null;
  return (
    <li className="border-line border-b py-4">
      {/*
        Stacked below 768 px and side by side above it. A flex row at 360 px squeezed the
        body into a column about 120 px wide — three words a line — because the read state
        beside it is a date and a time that do not shrink. The 360 px review screenshot
        showed it; prose at a readable measure is the whole point of this row (plan 13.21).
      */}
      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between md:gap-x-6">
        <div className="min-w-0 md:flex-1">
          <p className={`max-w-prose break-words ${isUnread ? 'font-bold' : ''}`}>{note.body}</p>
          <p className="text-ink-muted mt-1 text-sm">
            {formatMessage(text.byline, {
              branch: note.branchName,
              name: note.author.displayName,
              date: formatDate(note.businessDate, locale),
              time: clockTime(note.createdAt),
            })}
          </p>
        </div>
        <div className="text-sm md:shrink-0">
          {isUnread ? (
            <>
              <p className="font-bold">{text.unread}</p>
              {action ? <div className="mt-2">{action}</div> : null}
            </>
          ) : (
            <p className="text-ink-muted">
              {formatMessage(text.read, {
                date: note.readAt === null ? '' : dateTime(note.readAt, locale),
              })}
            </p>
          )}
        </div>
      </div>
    </li>
  );
}

/**
 * Attendance and staff notes (FR-52, FR-53, FR-54), as pure rules.
 *
 * **A shift is a business date.** The PRD excludes a shift entity (architecture section 1,
 * "Assumed where the PRD gives no figure"), so "once each per shift" is "once each per WIB
 * business date" — the same `businessDateOf` the sale, the stock count and the deposit
 * already use. No second notion of a day exists anywhere in this application.
 *
 * **There is no image here, and none anywhere else.** `photo_marker` records whether the
 * browser-only camera simulation ran; the two values below are the whole of it (FR-54,
 * NFR-15, ADR 0009). No function in this module takes, returns or describes image data.
 */

/** FR-53: one clock-in and one clock-out per staff account per business date. */
export const ATTENDANCE_KINDS = ['clock_in', 'clock_out'] as const;
export type AttendanceKind = (typeof ATTENDANCE_KINDS)[number];

/**
 * FR-54: what the record says about the photograph that was never taken.
 * `foto_simulasi` — the preview ran on the device and nothing was captured.
 * `tanpa_foto` — the camera was unavailable or the permission was refused (FR-53).
 * The two are deliberately distinct: a record with no camera at all must not claim one ran.
 */
export const PHOTO_MARKERS = ['foto_simulasi', 'tanpa_foto'] as const;
export type PhotoMarker = (typeof PHOTO_MARKERS)[number];

/**
 * The seeded placeholder an attendance record shows instead of a photograph. A static file
 * that ships with the application, whose own artwork says "foto simulasi", so a screenshot
 * of the screen cannot be mistaken for a photograph (FR-54, plan 13.22).
 */
export const ATTENDANCE_PLACEHOLDER_IMAGE = '/absensi-simulasi.svg';

/** FR-52, FR-23: an operational note is prose, between these two lengths. */
export const MIN_NOTE_BODY_LENGTH = 10;
export const MAX_NOTE_BODY_LENGTH = 500;

/** What `/catatan-karyawan` may filter by (plan 13.21). */
export const NOTE_READ_FILTERS = ['unread', 'read'] as const;
export type NoteReadFilter = (typeof NOTE_READ_FILTERS)[number];

/** One staff account's clock-in and clock-out for one business date. */
export type AttendanceDay = {
  clockInAt: Date | null;
  clockOutAt: Date | null;
};

/**
 * FR-53: what the staff member may still record today. `null` means both are recorded and
 * the screen offers nothing — the record cannot be edited or deleted by any role.
 */
export function nextAttendanceKind(day: AttendanceDay): AttendanceKind | null {
  if (day.clockInAt === null) {
    return 'clock_in';
  }
  return day.clockOutAt === null ? 'clock_out' : null;
}

/**
 * FR-53: clocking out without a clock-in is refused. Stated as a rule here so the service
 * and the screen agree on it without either repeating the condition.
 */
export function canRecord(day: AttendanceDay, kind: AttendanceKind): boolean {
  return kind === nextAttendanceKind(day);
}

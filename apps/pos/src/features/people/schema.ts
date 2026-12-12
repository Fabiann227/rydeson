import { z } from 'zod';
import { isUuid } from '@/domain/ids';
import {
  ATTENDANCE_KINDS,
  MAX_NOTE_BODY_LENGTH,
  MIN_NOTE_BODY_LENGTH,
  NOTE_READ_FILTERS,
  PHOTO_MARKERS,
  type AttendanceKind,
  type NoteReadFilter,
  type PhotoMarker,
} from '@/domain/people';
import type { Role } from '@/domain/permissions';
import { isBusinessDate } from '@/domain/time';

/**
 * The request and response shapes of `features/people` (FR-52 to FR-54).
 *
 * **The attendance request has no image property, and `strictObject` refuses one.** Sending
 * `image`, `photo`, `frame` or any other unknown key answers `422 validation_failed` rather
 * than being ignored, so "zero bytes of camera image data reach the server" (NFR-15) is a
 * property of the schema and not of a code path that could forget. `photoMarker` is one of
 * two literals and carries no data.
 */
const uuidSchema = z.string().refine(isUuid, 'invalid_format');
const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. */
const NOTE_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]*$/u;
const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

/**
 * FR-52, FR-23: 10 to 500 characters of prose, with the character allow-list. The length is
 * measured **after** the spaces are collapsed, which is the string the database stores and
 * the one its CHECK measures, so the form and the column can never disagree.
 */
const noteBodySchema = z
  .string()
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .min(MIN_NOTE_BODY_LENGTH)
      .max(MAX_NOTE_BODY_LENGTH)
      .refine((value) => NOTE_CHARACTERS.test(value), 'invalid_characters'),
  );

/**
 * FR-53, FR-54: one clock-in or clock-out. `id` is the primary key and the idempotency key,
 * so a resend after a lost answer returns the stored record rather than refusing it as a
 * second clock-in. `branchId` is optional and, for staff, must equal the session's branch;
 * the business date and the instant come from the server clock and are never in the request.
 */
export const attendanceRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema.optional(),
  kind: z.enum(ATTENDANCE_KINDS),
  photoMarker: z.enum(PHOTO_MARKERS),
});
export type AttendanceRequest = z.infer<typeof attendanceRequestSchema>;

/** FR-52: one note for the branch of the session. */
export const staffNoteRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema.optional(),
  body: noteBodySchema,
});
export type StaffNoteRequest = z.infer<typeof staffNoteRequestSchema>;

/* -------------------------------------------------------------------------- */
/* List parameters                                                            */
/* -------------------------------------------------------------------------- */

export const NOTES_PAGE_SIZE = 50;
export const ATTENDANCE_PAGE_SIZE = 50;
/** Plan 13.8 item 5: the week the staff member can see on their own screen. */
export const ATTENDANCE_WEEK_DAYS = 7;

/** The URL parameters of `/catatan-karyawan` (FR-52). All optional. */
export const noteListParamsSchema = z.object({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  status: z.enum(NOTE_READ_FILTERS).optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type NoteListParams = z.infer<typeof noteListParamsSchema>;

/** The URL parameters of `/absensi-karyawan` (FR-53). All optional. */
export const attendanceListParamsSchema = z.object({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  staffUserId: uuidSchema.optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type AttendanceListParams = z.infer<typeof attendanceListParamsSchema>;

/* -------------------------------------------------------------------------- */
/* Response shapes                                                            */
/* -------------------------------------------------------------------------- */

/** One stored clock-in or clock-out. No image field exists at any layer (FR-54). */
export type AttendanceRecordView = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  staffUserId: string;
  staffDisplayName: string;
  businessDate: string;
  kind: AttendanceKind;
  /** ISO 8601 UTC; the screens render it in WIB. */
  recordedAt: string;
  photoMarker: PhotoMarker;
};

export type AttendanceResponse = { record: AttendanceRecordView };

/** One staff account's day, as both monitors show it (plan 13.8 item 5, 13.22). */
export type AttendanceDayView = {
  businessDate: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  staffUserId: string;
  staffDisplayName: string;
  clockIn: { recordedAt: string; photoMarker: PhotoMarker } | null;
  clockOut: { recordedAt: string; photoMarker: PhotoMarker } | null;
};

/** What `/absensi` renders (FR-53, FR-54; plan 13.8). */
export type AttendanceToday = {
  branch: { id: string; name: string; code: string };
  businessDate: string;
  today: AttendanceDayView;
  /** FR-53: `clock_in`, `clock_out`, or `null` when both are recorded. */
  nextKind: AttendanceKind | null;
  /** The last seven business dates including today, newest first. */
  week: AttendanceDayView[];
  /** The static placeholder a record shows instead of a photograph (FR-54). */
  placeholderImage: string;
};

/** What `/absensi-karyawan` renders (FR-53; plan 13.22). */
export type AttendanceList = {
  range: { from: string; to: string };
  /** The branch in scope, or `null` for every branch the actor may see. */
  branchId: string | null;
  staffUserId: string | null;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** The figure band of plan 13.22. */
  figures: {
    clockedInToday: number;
    activeStaffCount: number;
    withoutPhotoCount: number;
    missingTodayCount: number;
  };
  /** Newest business date first, then branch, then staff name. */
  rows: AttendanceDayView[];
  staffOptions: { id: string; displayName: string; branchName: string; isActive: boolean }[];
  placeholderImage: string;
};

export type StaffNoteView = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  body: string;
  author: { role: Role; displayName: string };
  createdAt: string;
  businessDate: string;
  readBy: { role: Role; displayName: string } | null;
  readAt: string | null;
};

export type StaffNoteResponse = { note: StaffNoteView };

/** What `/catatan-karyawan` renders (FR-52; plan 13.21). */
export type StaffNoteList = {
  range: { from: string; to: string };
  branchId: string | null;
  status: NoteReadFilter | null;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Unread in the whole scope, not only in the range: it is a worklist figure. */
  unreadCount: number;
  rows: StaffNoteView[];
};

/**
 * What the branch sees of its own notes, at the foot of `/pengeluaran` (FR-52, plan 20
 * assumption 4). Read-only: no mark-read action exists for a staff session anywhere.
 */
export type BranchNotes = {
  branch: { id: string; name: string; code: string };
  rows: StaffNoteView[];
  totalItems: number;
};

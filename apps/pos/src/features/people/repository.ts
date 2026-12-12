import 'server-only';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { alias, type AnySQLiteColumn } from 'drizzle-orm/sqlite-core';
import type { Executor } from '@/db/client';
import { attendanceRecords, branches, staffNotes, users } from '@/db/schema';
import type { AttendanceKind, PhotoMarker } from '@/domain/people';
import type { Role } from '@/domain/permissions';
import type { BusinessDate } from '@/domain/time';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';

/**
 * All SQL for `attendance_records` and `staff_notes`.
 *
 * Both tables are append-only in different degrees: an attendance record admits no update at
 * all (a trigger refuses one, FR-53), and a note admits exactly one — the owner's mark-read
 * transition, guarded on `read_at IS NULL` (FR-52).
 *
 * Rule S: a function that reads a branch-owned table takes `scope: BranchScope` after the
 * executor and builds the `branch_id` predicate itself; one that writes takes a `branchId`.
 */

const readers = alias(users, 'note_readers');

function branchFilter(scope: BranchScope, column: AnySQLiteColumn | string): SQL {
  const ids = scopeBranchIds(scope);
  const target = typeof column === 'string' ? sql.raw(column) : column;
  if (ids === null) {
    return sql`1 = 1`;
  }
  return sql`${target} IN (${sql.join(
    ids.map((id) => sql`${id}`),
    sql`, `,
  )})`;
}

/* -------------------------------------------------------------------------- */
/* Attendance (FR-53, FR-54)                                                  */
/* -------------------------------------------------------------------------- */

export type AttendanceRecord = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  staffUserId: string;
  staffDisplayName: string;
  businessDate: string;
  kind: AttendanceKind;
  recordedAt: Date;
  photoMarker: PhotoMarker;
};

const attendanceColumns = {
  id: attendanceRecords.id,
  branchId: attendanceRecords.branchId,
  branchName: branches.name,
  branchCode: branches.code,
  staffUserId: attendanceRecords.staffUserId,
  staffDisplayName: users.displayName,
  businessDate: attendanceRecords.businessDate,
  kind: attendanceRecords.kind,
  recordedAt: attendanceRecords.recordedAt,
  photoMarker: attendanceRecords.photoMarker,
};

const attendanceQuery = (executor: Executor) =>
  executor
    .select(attendanceColumns)
    .from(attendanceRecords)
    .innerJoin(branches, eq(branches.id, attendanceRecords.branchId))
    .innerJoin(users, eq(users.id, attendanceRecords.staffUserId));

/** Rule S: another branch's record is `null`, which the service answers with 404 (FR-41). */
export function findAttendanceRecord(
  executor: Executor,
  scope: BranchScope,
  recordId: string,
): AttendanceRecord | null {
  return (
    attendanceQuery(executor)
      .where(
        and(eq(attendanceRecords.id, recordId), branchFilter(scope, attendanceRecords.branchId)),
      )
      .get() ?? null
  );
}

/**
 * FR-53: the guard behind the unique index. One staff account's records for one business
 * date, whatever branch they were recorded at — a staff member moved between branches
 * mid-shift must still not clock in twice (FR-40), and the unique index names no branch.
 */
export function listAttendanceForShift(
  executor: Executor,
  staffUserId: string,
  businessDate: BusinessDate,
): AttendanceRecord[] {
  return attendanceQuery(executor)
    .where(
      and(
        eq(attendanceRecords.staffUserId, staffUserId),
        eq(attendanceRecords.businessDate, businessDate),
      ),
    )
    .orderBy(attendanceRecords.recordedAt)
    .all();
}

export type NewAttendanceRecord = {
  id: string;
  branchId: string;
  staffUserId: string;
  businessDate: BusinessDate;
  kind: AttendanceKind;
  photoMarker: PhotoMarker;
};

/** The insert carries no image column, because the table has none (FR-54, NFR-15). */
export function insertAttendanceRecord(tx: Executor, input: NewAttendanceRecord, now: Date): void {
  tx.insert(attendanceRecords)
    .values({
      id: input.id,
      branchId: input.branchId,
      staffUserId: input.staffUserId,
      businessDate: input.businessDate,
      kind: input.kind,
      recordedAt: now,
      photoMarker: input.photoMarker,
      createdAt: now,
    })
    .run();
}

export type AttendanceFilters = {
  from: BusinessDate;
  to: BusinessDate;
  staffUserId: string | null;
};

function attendanceFilter(scope: BranchScope, filters: AttendanceFilters): SQL {
  const parts: SQL[] = [
    branchFilter(scope, attendanceRecords.branchId),
    sql`${attendanceRecords.businessDate} BETWEEN ${filters.from} AND ${filters.to}`,
  ];
  if (filters.staffUserId !== null) {
    parts.push(sql`${attendanceRecords.staffUserId} = ${filters.staffUserId}`);
  }
  return sql.join(parts, sql` AND `);
}

/** One row per (business date, branch, staff account) with both instants, newest first. */
export type AttendanceDayRow = {
  businessDate: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  staffUserId: string;
  staffDisplayName: string;
  clockInAt: number | null;
  clockInMarker: PhotoMarker | null;
  clockOutAt: number | null;
  clockOutMarker: PhotoMarker | null;
};

const DAY_SELECTION = sql`
  SELECT attendance_records.business_date AS businessDate,
         attendance_records.branch_id AS branchId,
         branches.name AS branchName,
         branches.code AS branchCode,
         attendance_records.staff_user_id AS staffUserId,
         users.display_name AS staffDisplayName,
         MAX(CASE WHEN attendance_records.kind = 'clock_in'
                  THEN attendance_records.recorded_at END) AS clockInAt,
         MAX(CASE WHEN attendance_records.kind = 'clock_in'
                  THEN attendance_records.photo_marker END) AS clockInMarker,
         MAX(CASE WHEN attendance_records.kind = 'clock_out'
                  THEN attendance_records.recorded_at END) AS clockOutAt,
         MAX(CASE WHEN attendance_records.kind = 'clock_out'
                  THEN attendance_records.photo_marker END) AS clockOutMarker
    FROM attendance_records
    JOIN branches ON branches.id = attendance_records.branch_id
    JOIN users ON users.id = attendance_records.staff_user_id
`;

export function listAttendanceDays(
  executor: Executor,
  scope: BranchScope,
  filters: AttendanceFilters,
  paging: { limit: number; offset: number },
): AttendanceDayRow[] {
  return executor.all<AttendanceDayRow>(sql`
    ${DAY_SELECTION}
     WHERE ${attendanceFilter(scope, filters)}
     GROUP BY attendance_records.business_date, attendance_records.branch_id,
              attendance_records.staff_user_id
     ORDER BY businessDate DESC, branchName, staffDisplayName
     LIMIT ${paging.limit} OFFSET ${paging.offset}
  `);
}

/** FR-53: one staff account's own days, for the week on `/absensi` (plan 13.8 item 5). */
export function listAttendanceDaysForStaff(
  executor: Executor,
  staffUserId: string,
  range: { from: BusinessDate; to: BusinessDate },
): AttendanceDayRow[] {
  return executor.all<AttendanceDayRow>(sql`
    ${DAY_SELECTION}
     WHERE attendance_records.staff_user_id = ${staffUserId}
       AND attendance_records.business_date BETWEEN ${range.from} AND ${range.to}
     GROUP BY attendance_records.business_date, attendance_records.branch_id,
              attendance_records.staff_user_id
     ORDER BY businessDate DESC
  `);
}

/** How many (date, branch, staff) groups the filter matches: the list's page count. */
export function countAttendanceDays(
  executor: Executor,
  scope: BranchScope,
  filters: AttendanceFilters,
): number {
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM (
        SELECT 1 FROM attendance_records
         WHERE ${attendanceFilter(scope, filters)}
         GROUP BY attendance_records.business_date, attendance_records.branch_id,
                  attendance_records.staff_user_id
      )
    `)?.total ?? 0
  );
}

export type AttendanceFigureRow = {
  clockedInToday: number;
  activeStaffCount: number;
  withoutPhotoCount: number;
};

/**
 * Plan 13.22's figure band: how many staff accounts in scope clocked in today, how many
 * active ones there are, and how many records in the range carry `tanpa_foto`.
 */
export function readAttendanceFigures(
  executor: Executor,
  scope: BranchScope,
  filters: AttendanceFilters,
  today: BusinessDate,
): AttendanceFigureRow {
  return (
    executor.get<AttendanceFigureRow>(sql`
      SELECT
        (SELECT COUNT(DISTINCT staff_user_id) FROM attendance_records
          WHERE kind = 'clock_in' AND business_date = ${today}
            AND ${branchFilter(scope, 'attendance_records.branch_id')}) AS clockedInToday,
        (SELECT COUNT(*) FROM users
          WHERE role = 'staff' AND is_active = 1 AND branch_id IS NOT NULL
            AND ${branchFilter(scope, 'users.branch_id')}) AS activeStaffCount,
        (SELECT COUNT(*) FROM attendance_records
          WHERE photo_marker = 'tanpa_foto'
            AND ${attendanceFilter(scope, filters)}) AS withoutPhotoCount
    `) ?? { clockedInToday: 0, activeStaffCount: 0, withoutPhotoCount: 0 }
  );
}

/** The "Staf" select of plan 13.22: every staff account in scope, active or not. */
export function listStaffInScope(
  executor: Executor,
  scope: BranchScope,
): { id: string; displayName: string; branchName: string; isActive: boolean }[] {
  return executor
    .all<{ id: string; displayName: string; branchName: string; isActive: number }>(
      sql`
      SELECT users.id, users.display_name AS displayName, branches.name AS branchName,
             users.is_active AS isActive
        FROM users
        JOIN branches ON branches.id = users.branch_id
       WHERE users.role = 'staff' AND ${branchFilter(scope, 'users.branch_id')}
       ORDER BY branches.name, users.display_name
    `,
    )
    .map((row) => ({ ...row, isActive: row.isActive === 1 }));
}

/* -------------------------------------------------------------------------- */
/* Staff notes (FR-52)                                                        */
/* -------------------------------------------------------------------------- */

export type StaffNoteRecord = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  body: string;
  author: { role: Role; displayName: string };
  createdAt: Date;
  readBy: { role: Role; displayName: string } | null;
  readAt: Date | null;
};

type StaffNoteRow = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  body: string;
  authorRole: Role;
  authorName: string;
  createdAt: Date;
  readRole: Role | null;
  readName: string | null;
  readAt: Date | null;
};

const noteColumns = {
  id: staffNotes.id,
  branchId: staffNotes.branchId,
  branchName: branches.name,
  branchCode: branches.code,
  body: staffNotes.body,
  authorRole: users.role,
  authorName: users.displayName,
  createdAt: staffNotes.createdAt,
  readRole: readers.role,
  readName: readers.displayName,
  readAt: staffNotes.readAt,
};

function toNoteRecord(row: StaffNoteRow): StaffNoteRecord {
  return {
    id: row.id,
    branchId: row.branchId,
    branchName: row.branchName,
    branchCode: row.branchCode,
    body: row.body,
    author: { role: row.authorRole, displayName: row.authorName },
    createdAt: row.createdAt,
    readBy:
      row.readRole !== null && row.readName !== null
        ? { role: row.readRole, displayName: row.readName }
        : null,
    readAt: row.readAt,
  };
}

const noteQuery = (executor: Executor) =>
  executor
    .select(noteColumns)
    .from(staffNotes)
    .innerJoin(branches, eq(branches.id, staffNotes.branchId))
    .innerJoin(users, eq(users.id, staffNotes.authorUserId))
    .leftJoin(readers, eq(readers.id, staffNotes.readById));

/** Rule S: another branch's note is `null`, which the service answers with 404 (FR-41). */
export function findStaffNote(
  executor: Executor,
  scope: BranchScope,
  noteId: string,
): StaffNoteRecord | null {
  const row = noteQuery(executor)
    .where(and(eq(staffNotes.id, noteId), branchFilter(scope, staffNotes.branchId)))
    .get();
  return row ? toNoteRecord(row) : null;
}

export function insertStaffNote(
  tx: Executor,
  input: { id: string; branchId: string; authorUserId: string; body: string },
  now: Date,
): void {
  tx.insert(staffNotes)
    .values({
      id: input.id,
      branchId: input.branchId,
      authorUserId: input.authorUserId,
      body: input.body,
      readById: null,
      readAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

/**
 * FR-52: the guarded transition. `WHERE id = ? AND read_at IS NULL`; zero rows changed means
 * another session marked it read already, which the service answers `409 note_already_read`.
 * There is no way back: nothing sets `read_at` to NULL.
 */
export function markStaffNoteRead(
  tx: Executor,
  noteId: string,
  readById: string,
  now: Date,
): boolean {
  const updated = tx
    .update(staffNotes)
    .set({ readById, readAt: now, updatedAt: now })
    .where(and(eq(staffNotes.id, noteId), sql`${staffNotes.readAt} IS NULL`))
    .returning({ id: staffNotes.id })
    .all();
  return updated.length === 1;
}

export type NoteFilters = {
  from: BusinessDate;
  to: BusinessDate;
  /** `null` is every note; otherwise only the unread or only the read ones. */
  status: 'unread' | 'read' | null;
};

/**
 * The range filter names `created_at`, not a stored business date: `staff_notes` has no
 * business-date column (architecture 6.2), so the boundaries are converted to instants by
 * the caller and compared here.
 */
function noteFilter(
  scope: BranchScope,
  bounds: { from: number; to: number },
  status: NoteFilters['status'],
): SQL {
  const parts: SQL[] = [
    branchFilter(scope, staffNotes.branchId),
    sql`${staffNotes.createdAt} >= ${bounds.from} AND ${staffNotes.createdAt} < ${bounds.to}`,
  ];
  if (status === 'unread') {
    parts.push(sql`${staffNotes.readAt} IS NULL`);
  }
  if (status === 'read') {
    parts.push(sql`${staffNotes.readAt} IS NOT NULL`);
  }
  return sql.join(parts, sql` AND `);
}

/** Newest first (plan 13.21). */
export function listStaffNoteRecords(
  executor: Executor,
  scope: BranchScope,
  bounds: { from: number; to: number },
  status: NoteFilters['status'],
  paging: { limit: number; offset: number },
): StaffNoteRecord[] {
  return noteQuery(executor)
    .where(noteFilter(scope, bounds, status))
    .orderBy(sql`${staffNotes.createdAt} DESC`, sql`${staffNotes.id} DESC`)
    .limit(paging.limit)
    .offset(paging.offset)
    .all()
    .map(toNoteRecord);
}

export function countStaffNoteRecords(
  executor: Executor,
  scope: BranchScope,
  bounds: { from: number; to: number },
  status: NoteFilters['status'],
): number {
  return (
    executor.get<{ total: number }>(
      sql`SELECT COUNT(*) AS total FROM staff_notes WHERE ${noteFilter(scope, bounds, status)}`,
    )?.total ?? 0
  );
}

/** FR-31: how many notes in scope the owner has not read, over the whole history. */
export function countUnreadStaffNotes(executor: Executor, scope: BranchScope): number {
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM staff_notes
       WHERE read_at IS NULL AND ${branchFilter(scope, 'staff_notes.branch_id')}
    `)?.total ?? 0
  );
}

/** The newest notes of one branch, for the branch's own read-only list (FR-52). */
export function listBranchNoteRecords(
  executor: Executor,
  scope: BranchScope,
  branchId: string,
  limit: number,
): StaffNoteRecord[] {
  return noteQuery(executor)
    .where(and(eq(staffNotes.branchId, branchId), branchFilter(scope, staffNotes.branchId)))
    .orderBy(sql`${staffNotes.createdAt} DESC`, sql`${staffNotes.id} DESC`)
    .limit(limit)
    .all()
    .map(toNoteRecord);
}

export function countBranchNoteRecords(
  executor: Executor,
  scope: BranchScope,
  branchId: string,
): number {
  return (
    executor.get<{ total: number }>(sql`
      SELECT COUNT(*) AS total FROM staff_notes
       WHERE branch_id = ${branchId} AND ${branchFilter(scope, 'staff_notes.branch_id')}
    `)?.total ?? 0
  );
}

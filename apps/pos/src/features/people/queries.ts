import 'server-only';
import { readTransaction, type Executor } from '@/db/client';
import { DomainError } from '@/domain/errors';
import {
  ATTENDANCE_PLACEHOLDER_IMAGE,
  nextAttendanceKind,
  type PhotoMarker,
} from '@/domain/people';
import {
  addDays,
  businessDateBounds,
  businessDateOf,
  earliestHistoryDate,
  type BusinessDate,
} from '@/domain/time';
import { findBranch } from '@/features/branches/repository';
import type { Clock } from '@/lib/clock';
import { type BranchScope } from '@/lib/scope';
import {
  countAttendanceDays,
  countBranchNoteRecords,
  countStaffNoteRecords,
  listAttendanceDays,
  listAttendanceDaysForStaff,
  listBranchNoteRecords,
  listStaffInScope,
  listStaffNoteRecords,
  readAttendanceFigures,
  type AttendanceDayRow,
} from './repository';
import {
  ATTENDANCE_PAGE_SIZE,
  ATTENDANCE_WEEK_DAYS,
  NOTES_PAGE_SIZE,
  type AttendanceDayView,
  type AttendanceList,
  type AttendanceListParams,
  type AttendanceToday,
  type BranchNotes,
  type NoteListParams,
  type StaffNoteList,
} from './schema';
import { toStaffNoteView } from './service';

/**
 * The read models of the attendance and note screens (FR-52 to FR-54). Every one takes the
 * `BranchScope` resolved once per request (ADR 0010); none selects a cost column, because
 * none of these tables has one.
 */
const safePage = (page: number | undefined) =>
  page !== undefined && Number.isInteger(page) && page >= 1 ? page : 1;

function toDayView(row: AttendanceDayRow): AttendanceDayView {
  const marker = (value: PhotoMarker | null): PhotoMarker => value ?? 'tanpa_foto';
  return {
    businessDate: row.businessDate,
    branchId: row.branchId,
    branchName: row.branchName,
    branchCode: row.branchCode,
    staffUserId: row.staffUserId,
    staffDisplayName: row.staffDisplayName,
    clockIn:
      row.clockInAt === null
        ? null
        : {
            recordedAt: new Date(row.clockInAt).toISOString(),
            photoMarker: marker(row.clockInMarker),
          },
    clockOut:
      row.clockOutAt === null
        ? null
        : {
            recordedAt: new Date(row.clockOutAt).toISOString(),
            photoMarker: marker(row.clockOutMarker),
          },
  };
}

function requireBranch(tx: Executor, scope: BranchScope, branchId: string) {
  const branch = findBranch(tx, scope, branchId);
  if (!branch) {
    throw new DomainError('not_found');
  }
  return { id: branch.id, name: branch.name, code: branch.code };
}

/**
 * `/absensi` (FR-53, FR-54): today's state for the signed-in staff account at the branch of
 * the session, what they may still record, and the last seven business dates.
 *
 * A date with no record at all is still a row in `week`, with both instants `null`, so the
 * table shows "—" and the word "Tidak ada" rather than omitting the day (plan 13.8 item 5).
 */
export function getAttendanceToday(
  branchId: string,
  staffUserId: string,
  staffDisplayName: string,
  scope: BranchScope,
  clock: Clock,
): AttendanceToday {
  const today = businessDateOf(clock.now());
  return readTransaction((tx) => {
    const branch = requireBranch(tx, scope, branchId);
    const from = addDays(today, -(ATTENDANCE_WEEK_DAYS - 1));
    const days = new Map(
      listAttendanceDaysForStaff(tx, staffUserId, { from, to: today }).map((row) => [
        row.businessDate,
        toDayView(row),
      ]),
    );
    const blank = (businessDate: BusinessDate): AttendanceDayView => ({
      businessDate,
      branchId: branch.id,
      branchName: branch.name,
      branchCode: branch.code,
      staffUserId,
      staffDisplayName,
      clockIn: null,
      clockOut: null,
    });
    const todayView = days.get(today) ?? blank(today);
    return {
      branch,
      businessDate: today,
      today: todayView,
      nextKind: nextAttendanceKind({
        clockInAt: todayView.clockIn === null ? null : new Date(todayView.clockIn.recordedAt),
        clockOutAt: todayView.clockOut === null ? null : new Date(todayView.clockOut.recordedAt),
      }),
      week: Array.from({ length: ATTENDANCE_WEEK_DAYS }, (_, index) => {
        const businessDate = addDays(today, -index);
        return days.get(businessDate) ?? blank(businessDate);
      }),
      placeholderImage: ATTENDANCE_PLACEHOLDER_IMAGE,
    };
  });
}

/**
 * `/absensi-karyawan` (FR-53; plan 13.22): who clocked in where and when, across the
 * branches in scope. The range defaults to the last seven business dates, because the screen
 * is read to answer "did the shift start" and not as a history.
 */
export function listAttendance(
  params: AttendanceListParams,
  scope: BranchScope,
  clock: Clock,
): AttendanceList {
  const today = businessDateOf(clock.now());
  const earliest = earliestHistoryDate(today);
  const from = params.from ?? addDays(today, -(ATTENDANCE_WEEK_DAYS - 1));
  const to = params.to ?? today;
  if (to < from || from < earliest || to > today) {
    throw new DomainError('validation_failed', { fields: { from: 'range_invalid_date' } });
  }
  const page = safePage(params.page);
  const filters = { from, to, staffUserId: params.staffUserId ?? null };

  return readTransaction((tx) => {
    const totalItems = countAttendanceDays(tx, scope, filters);
    const figures = readAttendanceFigures(tx, scope, filters, today);
    const rows = listAttendanceDays(tx, scope, filters, {
      limit: ATTENDANCE_PAGE_SIZE,
      offset: (page - 1) * ATTENDANCE_PAGE_SIZE,
    }).map(toDayView);
    return {
      range: { from, to },
      branchId: scope.kind === 'one' ? scope.branchId : null,
      staffUserId: params.staffUserId ?? null,
      page,
      pageSize: ATTENDANCE_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / ATTENDANCE_PAGE_SIZE)),
      figures: {
        clockedInToday: figures.clockedInToday,
        activeStaffCount: figures.activeStaffCount,
        withoutPhotoCount: figures.withoutPhotoCount,
        missingTodayCount: Math.max(0, figures.activeStaffCount - figures.clockedInToday),
      },
      rows,
      staffOptions: listStaffInScope(tx, scope),
      placeholderImage: ATTENDANCE_PLACEHOLDER_IMAGE,
    };
  });
}

/**
 * `/catatan-karyawan` (FR-52; plan 13.21): the notes of the branches in scope in a range,
 * filtered by read state, newest first, with the unread count over the whole scope.
 *
 * `staff_notes` has no business-date column, so the range's WIB boundaries are converted to
 * instants here and compared against `created_at`.
 */
export function listNotes(params: NoteListParams, scope: BranchScope, clock: Clock): StaffNoteList {
  const today = businessDateOf(clock.now());
  const earliest = earliestHistoryDate(today);
  const from = params.from ?? earliest;
  const to = params.to ?? today;
  if (to < from || from < earliest || to > today) {
    throw new DomainError('validation_failed', { fields: { from: 'range_invalid_date' } });
  }
  const page = safePage(params.page);
  const bounds = {
    from: businessDateBounds(from).start.getTime(),
    to: businessDateBounds(to).endExclusive.getTime(),
  };
  const status = params.status ?? null;

  return readTransaction((tx) => {
    const totalItems = countStaffNoteRecords(tx, scope, bounds, status);
    return {
      range: { from, to },
      branchId: scope.kind === 'one' ? scope.branchId : null,
      status,
      page,
      pageSize: NOTES_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / NOTES_PAGE_SIZE)),
      unreadCount: countStaffNoteRecords(
        tx,
        scope,
        { from: 0, to: Number.MAX_SAFE_INTEGER },
        'unread',
      ),
      rows: listStaffNoteRecords(tx, scope, bounds, status, {
        limit: NOTES_PAGE_SIZE,
        offset: (page - 1) * NOTES_PAGE_SIZE,
      }).map(toStaffNoteView),
    };
  });
}

/**
 * The branch's own notes, read-only, at the foot of `/pengeluaran` (FR-52, 04-ui-plan.md 20
 * assumption 4: FR-52 gives staff the action but the owner's six staff menus have no
 * "Catatan" entry and architecture 7.3 has no staff note route).
 */
export function listBranchNotes(branchId: string, scope: BranchScope): BranchNotes {
  return readTransaction((tx) => ({
    branch: requireBranch(tx, scope, branchId),
    rows: listBranchNoteRecords(tx, scope, branchId, NOTES_PAGE_SIZE).map(toStaffNoteView),
    totalItems: countBranchNoteRecords(tx, scope, branchId),
  }));
}

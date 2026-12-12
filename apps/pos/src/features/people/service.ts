import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { canRecord, nextAttendanceKind, type AttendanceKind } from '@/domain/people';
import { businessDateOf, type BusinessDate } from '@/domain/time';
import { appendActivity } from '@/features/activity/repository';
import { findBranch } from '@/features/branches/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { ALL_BRANCHES, type BranchScope } from '@/lib/scope';
import {
  findAttendanceRecord,
  findStaffNote,
  insertAttendanceRecord,
  insertStaffNote,
  listAttendanceForShift,
  markStaffNoteRead,
  type AttendanceRecord,
  type StaffNoteRecord,
} from './repository';
import type {
  AttendanceRequest,
  AttendanceResponse,
  AttendanceRecordView,
  StaffNoteRequest,
  StaffNoteResponse,
  StaffNoteView,
} from './schema';

/**
 * The people use cases (FR-52 to FR-54). Each one is a single `BEGIN IMMEDIATE` transaction,
 * so the record, the cap it consumes and the activity entry are committed together.
 *
 * **No function here takes image data, and no shape it returns can carry any.** The camera
 * lives entirely in the browser (ADR 0009); the server learns only which of two markers to
 * store, and the schema has no column that could hold more (FR-54, NFR-15).
 */

export function toAttendanceView(record: AttendanceRecord): AttendanceRecordView {
  return { ...record, recordedAt: record.recordedAt.toISOString() };
}

export function toStaffNoteView(record: StaffNoteRecord): StaffNoteView {
  return {
    ...record,
    createdAt: record.createdAt.toISOString(),
    businessDate: businessDateOf(record.createdAt),
    readAt: record.readAt?.toISOString() ?? null,
  };
}

/** A branch that must exist and accept new records (FR-38). */
function requireUsableBranch(tx: Executor, branchId: string) {
  const branch = findBranch(tx, ALL_BRANCHES, branchId);
  if (!branch) {
    throw new DomainError('not_found');
  }
  if (!branch.isActive) {
    throw new DomainError('branch_inactive');
  }
  return branch;
}

/** FR-53: the refusal that states the time of the one already recorded. */
function alreadyRecorded(kind: AttendanceKind, recordedAt: Date): DomainError {
  return new DomainError('attendance_already_recorded', {
    details: { kind: 'attendance_recorded', attendanceKind: kind, recordedAt },
  });
}

/* -------------------------------------------------------------------------- */
/* Attendance (FR-53, FR-54)                                                  */
/* -------------------------------------------------------------------------- */

/**
 * FR-53: one clock-in and one clock-out per staff account per shift, where a shift is the
 * WIB business date the rest of the application already uses (`domain/people`).
 *
 * Three guards, in this order, all inside the transaction:
 *
 * 1. **Replay.** The client's `id` is the primary key, so a resend after a lost answer
 *    returns the stored record with `200` instead of being read as a second clock-in.
 * 2. **One of each per shift.** The staff account's records for the business date are read
 *    and the request's `kind` must be the one the shift still admits: a second clock-in
 *    answers `409 attendance_already_recorded` naming the first one's time, and a clock-out
 *    with no clock-in answers `409 clock_in_required`. `UNIQUE (staff_user_id, business_date,
 *    kind)` is the backstop behind both.
 * 3. **The branch and the instant come from the server.** The branch is the session's
 *    (`resolveWriteBranch` in the handler) and the instant is `clock.now()`; neither can be
 *    named in the request (flow 7 3b).
 *
 * The staff account is always the actor's own: nothing in the request names a person.
 */
export function recordAttendance(
  input: AttendanceRequest,
  branchId: string,
  actor: Actor,
  clock: Clock,
): { result: AttendanceResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findAttendanceRecord(tx, ALL_BRANCHES, input.id);
    if (existing) {
      if (existing.branchId !== branchId || existing.staffUserId !== actor.userId) {
        // Another branch's or another person's id is answered exactly like an unknown one.
        throw new DomainError('not_found');
      }
      return { result: { record: toAttendanceView(existing) }, replayed: true };
    }

    const now = clock.now();
    const businessDate: BusinessDate = businessDateOf(now);
    requireUsableBranch(tx, branchId);

    const shift = listAttendanceForShift(tx, actor.userId, businessDate);
    const day = {
      clockInAt: shift.find((record) => record.kind === 'clock_in')?.recordedAt ?? null,
      clockOutAt: shift.find((record) => record.kind === 'clock_out')?.recordedAt ?? null,
    };
    if (!canRecord(day, input.kind)) {
      const stored = shift.find((record) => record.kind === input.kind);
      if (stored) {
        throw alreadyRecorded(input.kind, stored.recordedAt);
      }
      // The only other way to fail the rule: a clock-out before any clock-in (FR-53).
      throw new DomainError('clock_in_required');
    }

    consumeCap(tx, 'attendance', now);
    insertAttendanceRecord(
      tx,
      {
        id: input.id,
        branchId,
        staffUserId: actor.userId,
        businessDate,
        kind: input.kind,
        photoMarker: input.photoMarker,
      },
      now,
    );
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: 'attendance_recorded',
      recordKind: 'attendance_record',
      recordId: input.id,
      now,
    });

    const stored = findAttendanceRecord(tx, ALL_BRANCHES, input.id);
    if (!stored) {
      throw new Error('The attendance record that was just written could not be read back');
    }
    return { result: { record: toAttendanceView(stored) }, replayed: false };
  });
}

/** The state `/absensi` renders from, and the one the capture screen decides its actions by. */
export function readShift(
  tx: Executor,
  staffUserId: string,
  businessDate: BusinessDate,
): {
  clockIn: AttendanceRecord | null;
  clockOut: AttendanceRecord | null;
  nextKind: AttendanceKind | null;
} {
  const shift = listAttendanceForShift(tx, staffUserId, businessDate);
  const clockIn = shift.find((record) => record.kind === 'clock_in') ?? null;
  const clockOut = shift.find((record) => record.kind === 'clock_out') ?? null;
  return {
    clockIn,
    clockOut,
    nextKind: nextAttendanceKind({
      clockInAt: clockIn?.recordedAt ?? null,
      clockOutAt: clockOut?.recordedAt ?? null,
    }),
  };
}

/* -------------------------------------------------------------------------- */
/* Staff notes (FR-52)                                                        */
/* -------------------------------------------------------------------------- */

/**
 * FR-52: one operational note for the branch of the session. The author and the branch come
 * from the session; the client's `id` is the primary key, so a resend writes one note.
 */
export function writeStaffNote(
  input: StaffNoteRequest,
  branchId: string,
  actor: Actor,
  clock: Clock,
): { result: StaffNoteResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findStaffNote(tx, ALL_BRANCHES, input.id);
    if (existing) {
      if (existing.branchId !== branchId) {
        throw new DomainError('not_found');
      }
      return { result: { note: toStaffNoteView(existing) }, replayed: true };
    }

    const now = clock.now();
    requireUsableBranch(tx, branchId);
    consumeCap(tx, 'notes', now);

    insertStaffNote(
      tx,
      { id: input.id, branchId, authorUserId: actor.userId, body: input.body },
      now,
    );
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: 'staff_note_written',
      recordKind: 'staff_note',
      recordId: input.id,
      now,
    });

    const stored = findStaffNote(tx, ALL_BRANCHES, input.id);
    if (!stored) {
      throw new Error('The note that was just written could not be read back');
    }
    return { result: { note: toStaffNoteView(stored) }, replayed: false };
  });
}

/**
 * FR-52: the owner marks one note read. A guarded transition, not an idempotent write: a
 * second attempt answers `409 note_already_read` and changes nothing, so "marked read by the
 * owner" records who read it first and when. Nothing unmarks a note.
 *
 * Staff hold no permission for this route at all (403), and a note of another branch answers
 * 404 through the scope.
 */
export function markNoteRead(
  noteId: string,
  scope: BranchScope,
  actor: Actor,
  clock: Clock,
): StaffNoteResponse {
  return writeTransaction((tx) => {
    const record = findStaffNote(tx, scope, noteId);
    if (!record) {
      throw new DomainError('not_found');
    }
    if (record.readAt !== null) {
      throw new DomainError('note_already_read');
    }

    const now = clock.now();
    if (!markStaffNoteRead(tx, record.id, actor.userId, now)) {
      throw new DomainError('note_already_read');
    }
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: record.branchId,
      action: 'staff_note_read',
      recordKind: 'staff_note',
      recordId: record.id,
      now,
    });

    const stored = findStaffNote(tx, ALL_BRANCHES, record.id);
    if (!stored) {
      throw new Error('The note that was just marked read could not be read back');
    }
    return { note: toStaffNoteView(stored) };
  });
}

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findPeopleMismatches } from '@/db/integrity';
import { businessDateOf } from '@/domain/time';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import {
  BRANCH_A,
  BRANCH_B,
  call,
  countRows,
  signInAs,
  signInAsOwner,
  signInAsStaffA,
  STAFF_A,
  setupTestDatabase,
  TEST_NOW,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { POST as attendanceRoute } from '@/app/api/v1/attendance/route';
import { PATCH as updateBranchRoute } from '@/app/api/v1/branches/[id]/route';
import { POST as createBranchRoute } from '@/app/api/v1/branches/route';
import { POST as createStaffRoute } from '@/app/api/v1/staff/route';
import { getAttendanceToday, listAttendance } from './queries';
import type { AttendanceResponse } from './schema';

/**
 * Clock-in and clock-out against a real database (FR-53, FR-54).
 *
 * Every case that needs a second shift **moves the clock** rather than writing its own rows:
 * the business date comes from the server clock, and a test that supplied a date would not be
 * testing that. Each case starts from an empty `attendance_records`, because the seed gives
 * most branches a full history and the rules under test are about one account's one shift.
 */
let database: TestDatabase;
let staffCookie: string;
let ownerCookie: string;

type ErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

const EVERY_BRANCH = { kind: 'all' } as const;
const HOUR = 60 * 60 * 1000;

const clockRequest = (overrides: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  kind: 'clock_in',
  photoMarker: 'foto_simulasi',
  ...overrides,
});

const NO_SESSION = null;

const post = (body: unknown, cookie: string | null = staffCookie) =>
  call<AttendanceResponse & ErrorBody>(attendanceRoute, 'POST', {
    cookie: cookie ?? undefined,
    body,
  });

/** Removes every attendance record, as the reset would, so a case starts from no shift. */
function clearAttendance(): void {
  const sqlite = getSqlite();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
  sqlite.prepare('DELETE FROM attendance_records').run();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
}

beforeAll(async () => {
  database = await setupTestDatabase();
  staffCookie = await signInAsStaffA();
  ownerCookie = await signInAsOwner();
});

beforeEach(() => {
  resetRateLimitsForTests();
  database.clock.set(TEST_NOW);
  clearAttendance();
});

afterAll(() => {
  database.cleanup();
});

describe('clock in (FR-53)', () => {
  it('stores the account, the branch of the session, the WIB instant and the marker', async () => {
    const response = await post(clockRequest());

    expect(response.status).toBe(201);
    expect(response.body.record).toMatchObject({
      branchId: BRANCH_A.id,
      branchName: BRANCH_A.name,
      staffUserId: STAFF_A.id,
      businessDate: TEST_TODAY,
      kind: 'clock_in',
      photoMarker: 'foto_simulasi',
    });
    expect(response.body.record.recordedAt).toBe(TEST_NOW.toISOString());
    expect(businessDateOf(new Date(response.body.record.recordedAt))).toBe(TEST_TODAY);
  });

  it('takes the business date, the instant and the person from the server, not the request', async () => {
    const response = await post(
      clockRequest({ businessDate: '2020-01-01', recordedAt: 0, staffUserId: STAFF_A.id }),
    );

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('validation_failed');
    expect(countRows('attendance_records')).toBe(0);
  });

  it('refuses a second clock-in for the same shift and states the first time', async () => {
    const first = await post(clockRequest());
    expect(first.status).toBe(201);
    database.clock.advance(HOUR);

    const second = await post(clockRequest());

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('attendance_already_recorded');
    // 10.30 WIB, the instant of the first record, in the message (FR-53).
    expect(second.body.error.message).toContain('10.30');
    expect(countRows('attendance_records', "kind = 'clock_in'")).toBe(1);
  });

  it('lets the same account clock in again on the next business date', async () => {
    expect((await post(clockRequest())).status).toBe(201);
    // 10.30 WIB plus 24 hours is the next WIB calendar date, which is the next shift.
    database.clock.advance(24 * HOUR);

    const next = await post(clockRequest());

    expect(next.status).toBe(201);
    expect(next.body.record.businessDate).toBe('2026-11-26');
    expect(countRows('attendance_records', "kind = 'clock_in'")).toBe(2);
  });

  it('answers a replay of the same id with the stored record and writes once', async () => {
    const body = clockRequest();
    const first = await post(body);
    const replay = await post(body);

    expect(first.status).toBe(201);
    expect(replay.status).toBe(200);
    expect(replay.body.record.id).toBe(first.body.record.id);
    expect(replay.body.record.recordedAt).toBe(first.body.record.recordedAt);
    expect(countRows('attendance_records')).toBe(1);
  });

  it('records "tanpa foto" when the camera was unavailable, and the record still exists', async () => {
    const response = await post(clockRequest({ photoMarker: 'tanpa_foto' }));

    expect(response.status).toBe(201);
    expect(response.body.record.photoMarker).toBe('tanpa_foto');
    expect(countRows('attendance_records', "photo_marker = 'tanpa_foto'")).toBe(1);
  });

  it('refuses a marker that is not one of the two simulated values', async () => {
    const response = await post(clockRequest({ photoMarker: 'foto_asli' }));

    expect(response.status).toBe(422);
    expect(countRows('attendance_records')).toBe(0);
  });

  it('refuses a clock-in for another branch with 404 and stores nothing', async () => {
    const response = await post(clockRequest({ branchId: BRANCH_B.id }));

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('not_found');
    expect(countRows('attendance_records', 'branch_id = ?', BRANCH_B.id)).toBe(0);
  });

  it('refuses an owner session with 403, because the owner only monitors', async () => {
    const response = await post(clockRequest({ branchId: BRANCH_A.id }), ownerCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
    expect(countRows('attendance_records')).toBe(0);
  });

  it('refuses an unauthenticated request with 401', async () => {
    const response = await post(clockRequest(), NO_SESSION);

    expect(response.status).toBe(401);
    expect(countRows('attendance_records')).toBe(0);
  });

  it('stops a session whose branch the owner deactivates mid-shift (FR-38, FR-40)', async () => {
    const code = `UJ${Math.floor(Math.random() * 90 + 10)}`;
    const branch = await call<{ branch: { id: string } }>(createBranchRoute, 'POST', {
      cookie: ownerCookie,
      body: {
        id: crypto.randomUUID(),
        code,
        name: `Cabang Uji Absensi ${code}`,
        city: 'Bandung',
        taxEnabled: false,
        taxRatePercent: 11,
      },
    });
    expect(branch.status).toBe(201);
    const signInName = `staf.absensi.${code.toLowerCase()}@example.com`;
    expect(
      (
        await call(createStaffRoute, 'POST', {
          cookie: ownerCookie,
          body: {
            id: crypto.randomUUID(),
            displayName: 'Staf Uji Absensi',
            signInName,
            branchId: branch.body.branch.id,
            password: 'kata-sandi-uji',
          },
        })
      ).status,
    ).toBe(201);
    const cookie = await signInAs(signInName, 'kata-sandi-uji');
    expect((await post(clockRequest({ kind: 'clock_in' }), cookie)).status).toBe(201);

    // The owner closes the branch; the next request from that session stops working, so no
    // further attendance can be recorded against it (FR-38's "accepts no new attendance").
    expect(
      (
        await call(updateBranchRoute, 'PATCH', {
          cookie: ownerCookie,
          params: { id: branch.body.branch.id },
          body: { isActive: false },
        })
      ).status,
    ).toBe(200);
    const after = await post(clockRequest({ kind: 'clock_out' }), cookie);

    expect(after.status).toBe(401);
    expect(after.body.error.code).toBe('session_invalid');
    expect(countRows('attendance_records', 'branch_id = ?', branch.body.branch.id)).toBe(1);
  });

  it('refuses a clock-in once the attendance cap is used up (FR-34)', async () => {
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'attendance'")
      .run();

    const response = await post(clockRequest());

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('attendance_cap_reached');
    expect(countRows('attendance_records')).toBe(0);

    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = 0 WHERE area = 'attendance'")
      .run();
  });
});

describe('clock out (FR-53)', () => {
  it('refuses a clock-out before any clock-in', async () => {
    const response = await post(clockRequest({ kind: 'clock_out' }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('clock_in_required');
    expect(countRows('attendance_records')).toBe(0);
  });

  it('records one clock-out after the clock-in, and refuses a second', async () => {
    expect((await post(clockRequest())).status).toBe(201);
    database.clock.advance(8 * HOUR);

    const out = await post(clockRequest({ kind: 'clock_out', photoMarker: 'tanpa_foto' }));
    const again = await post(clockRequest({ kind: 'clock_out' }));

    expect(out.status).toBe(201);
    expect(out.body.record.kind).toBe('clock_out');
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('attendance_already_recorded');
    expect(countRows('attendance_records')).toBe(2);
    // Invariant A: the pair belongs to one shift and both instants sit inside its date.
    expect(findPeopleMismatches(getDb())).toEqual([]);
  });

  it('offers nothing more once both are recorded', async () => {
    await post(clockRequest());
    database.clock.advance(8 * HOUR);
    await post(clockRequest({ kind: 'clock_out' }));

    const view = getAttendanceToday(
      BRANCH_A.id,
      STAFF_A.id,
      STAFF_A.displayName,
      EVERY_BRANCH,
      database.clock,
    );

    expect(view.nextKind).toBeNull();
    expect(view.today.clockIn).not.toBeNull();
    expect(view.today.clockOut).not.toBeNull();
  });
});

describe('no role can edit or delete an attendance record (FR-53)', () => {
  it('has no endpoint for either: the registry holds one attendance route and it is a POST', async () => {
    const { API_POLICIES } = await import('@/lib/route-policy');
    const attendanceRoutes = Object.keys(API_POLICIES).filter((name) =>
      name.includes('/attendance'),
    );

    expect(attendanceRoutes).toEqual(['POST /api/v1/attendance']);
  });

  it('refuses an update even in raw SQL, so a forgotten guard cannot open one', async () => {
    const stored = await post(clockRequest());
    expect(stored.status).toBe(201);

    expect(() =>
      getSqlite()
        .prepare("UPDATE attendance_records SET photo_marker = 'tanpa_foto' WHERE id = ?")
        .run(stored.body.record.id),
    ).toThrow();
  });

  it('refuses a delete outside the reset', async () => {
    const stored = await post(clockRequest());

    expect(() =>
      getSqlite().prepare('DELETE FROM attendance_records WHERE id = ?').run(stored.body.record.id),
    ).toThrow();
  });
});

describe('what the screens read (FR-53; plan 13.8, 13.22)', () => {
  it('names the next kind the shift admits, and seven days of history', () => {
    const empty = getAttendanceToday(
      BRANCH_A.id,
      STAFF_A.id,
      STAFF_A.displayName,
      EVERY_BRANCH,
      database.clock,
    );

    expect(empty.nextKind).toBe('clock_in');
    expect(empty.week).toHaveLength(7);
    expect(empty.week[0].businessDate).toBe(TEST_TODAY);
    // A date with no record is still a row, with both instants null (plan 13.8 item 5).
    expect(empty.week.every((day) => day.clockIn === null && day.clockOut === null)).toBe(true);
    expect(empty.placeholderImage).toBe('/absensi-simulasi.svg');
  });

  it("shows the owner every branch's days, with the figure band of plan 13.22", async () => {
    await post(clockRequest());

    const list = listAttendance({}, EVERY_BRANCH, database.clock);

    expect(list.rows.some((row) => row.branchId === BRANCH_A.id)).toBe(true);
    expect(list.figures.clockedInToday).toBe(1);
    expect(list.figures.activeStaffCount).toBeGreaterThan(1);
    expect(list.figures.missingTodayCount).toBe(list.figures.activeStaffCount - 1);
    expect(list.staffOptions.length).toBeGreaterThan(1);
  });

  it('counts the records marked "tanpa foto" in the range', async () => {
    await post(clockRequest({ photoMarker: 'tanpa_foto' }));

    expect(listAttendance({}, EVERY_BRANCH, database.clock).figures.withoutPhotoCount).toBe(1);
  });

  it('filters by one staff account', async () => {
    await post(clockRequest());

    const mine = listAttendance({ staffUserId: STAFF_A.id }, EVERY_BRANCH, database.clock);
    const someoneElse = listAttendance({ staffUserId: BRANCH_B.id }, EVERY_BRANCH, database.clock);

    expect(mine.rows).toHaveLength(1);
    expect(someoneElse.rows).toHaveLength(0);
  });

  it('refuses a range that ends before it starts', () => {
    expect(() =>
      listAttendance({ from: TEST_TODAY, to: '2026-11-01' }, EVERY_BRANCH, database.clock),
    ).toThrow();
  });
});

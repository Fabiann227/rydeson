import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findPeopleMismatches } from '@/db/integrity';
import { DEMO_OWNER } from '@/features/auth/demo-accounts';
import { getDashboard } from '@/features/reports/queries';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import {
  BRANCH_A,
  BRANCH_B,
  call,
  countRows,
  signInAsOwner,
  signInAsStaffA,
  signInAsStaffB,
  STAFF_A,
  setupTestDatabase,
  TEST_NOW,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { POST as markNoteReadRoute } from '@/app/api/v1/staff-notes/[id]/read/route';
import { POST as writeNoteRoute } from '@/app/api/v1/staff-notes/route';
import { listBranchNotes, listNotes } from './queries';
import type { StaffNoteResponse } from './schema';

/**
 * Staff notes against a real database (FR-52): the branch writes, reads only its own branch,
 * and cannot mark anything read; the owner reads every branch, filters, and marks one read
 * exactly once.
 */
let database: TestDatabase;
let staffCookie: string;
let staffBCookie: string;
let ownerCookie: string;

type ErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

const EVERY_BRANCH = { kind: 'all' } as const;
const BRANCH_A_ONLY = { kind: 'one', branchId: BRANCH_A.id } as const;
const BODY = 'Mesin kopi perlu diperiksa teknisi minggu ini (demo).';

const NO_SESSION = null;

const write = (body: unknown, cookie: string | null = staffCookie) =>
  call<StaffNoteResponse & ErrorBody>(writeNoteRoute, 'POST', {
    cookie: cookie ?? undefined,
    body,
  });

const markRead = (noteId: string, cookie: string | null = ownerCookie) =>
  call<StaffNoteResponse & ErrorBody>(markNoteReadRoute, 'POST', {
    cookie: cookie ?? undefined,
    params: { id: noteId },
  });

const noteRequest = (overrides: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  body: BODY,
  ...overrides,
});

/** Removes every note, as the reset would, so a case counts only its own. */
function clearNotes(): void {
  const sqlite = getSqlite();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
  sqlite.prepare('DELETE FROM staff_notes').run();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
}

beforeAll(async () => {
  database = await setupTestDatabase();
  staffCookie = await signInAsStaffA();
  staffBCookie = await signInAsStaffB();
  ownerCookie = await signInAsOwner();
});

beforeEach(() => {
  resetRateLimitsForTests();
  database.clock.set(TEST_NOW);
  clearNotes();
});

afterAll(() => {
  database.cleanup();
});

describe('writing a note (FR-52)', () => {
  it('stores the body, the author and the branch of the session', async () => {
    const response = await write(noteRequest());

    expect(response.status).toBe(201);
    expect(response.body.note).toMatchObject({
      branchId: BRANCH_A.id,
      branchName: BRANCH_A.name,
      body: BODY,
      businessDate: TEST_TODAY,
      readBy: null,
      readAt: null,
    });
    expect(response.body.note.author.displayName).toBe(STAFF_A.displayName);
  });

  it('answers a replay of the same id with the stored note and writes once', async () => {
    const body = noteRequest();
    const first = await write(body);
    const replay = await write(body);

    expect(first.status).toBe(201);
    expect(replay.status).toBe(200);
    expect(replay.body.note.id).toBe(first.body.note.id);
    expect(countRows('staff_notes')).toBe(1);
  });

  it('collapses runs of whitespace, so the stored body is what the counter measured', async () => {
    const response = await write(noteRequest({ body: `  Mesin   kopi\n\nperlu  dicek (demo).  ` }));

    expect(response.status).toBe(201);
    expect(response.body.note.body).toBe('Mesin kopi perlu dicek (demo).');
  });

  it.each([
    ['nine characters', 'Sembilan.'],
    ['501 characters', `${'A'.repeat(498)} (demo)`],
    ['a disallowed character', 'Mesin kopi rusak <script> (demo).'],
    ['an at sign', 'Hubungi saya di nomor@contoh (demo).'],
  ])('refuses %s and stores nothing', async (_name, body) => {
    const response = await write(noteRequest({ body }));

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('validation_failed');
    expect(countRows('staff_notes')).toBe(0);
  });

  it('accepts exactly ten characters and exactly five hundred', async () => {
    const shortest = await write(noteRequest({ body: 'Rem kopi 1' }));
    const longest = await write(noteRequest({ body: 'A'.repeat(500) }));

    expect(shortest.status).toBe(201);
    expect(longest.status).toBe(201);
    expect(longest.body.note.body).toHaveLength(500);
  });

  it('accepts every character FR-23 allows', async () => {
    const response = await write(
      noteRequest({ body: `Stok 2 pak - susu (1 L) / gelas 16 oz & tutup, 50% sisa 'demo'.` }),
    );

    expect(response.status).toBe(201);
  });

  it('refuses a note for another branch with 404 and stores nothing', async () => {
    const response = await write(noteRequest({ branchId: BRANCH_B.id }));

    expect(response.status).toBe(404);
    expect(countRows('staff_notes', 'branch_id = ?', BRANCH_B.id)).toBe(0);
  });

  it('refuses an owner session with 403, because the owner reads notes and writes none', async () => {
    const response = await write(noteRequest({ branchId: BRANCH_A.id }), ownerCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
    expect(countRows('staff_notes')).toBe(0);
  });

  it('refuses an unauthenticated request with 401', async () => {
    const response = await write(noteRequest(), NO_SESSION);

    expect(response.status).toBe(401);
    expect(countRows('staff_notes')).toBe(0);
  });

  it('refuses a note once the notes cap is used up (FR-34)', async () => {
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'notes'")
      .run();

    const response = await write(noteRequest());

    expect(response.status).toBe(429);
    expect(response.body.error.code).toBe('notes_cap_reached');
    expect(countRows('staff_notes')).toBe(0);

    getSqlite().prepare("UPDATE visitor_counters SET used_count = 0 WHERE area = 'notes'").run();
  });
});

describe('marking a note read (FR-52)', () => {
  it('records who read it and when, and refuses the second attempt', async () => {
    const note = await write(noteRequest());
    expect(note.status).toBe(201);

    const first = await markRead(note.body.note.id);
    const second = await markRead(note.body.note.id);

    expect(first.status).toBe(200);
    expect(first.body.note.readBy?.role).toBe('owner');
    expect(first.body.note.readAt).not.toBeNull();
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('note_already_read');
    // The second attempt changed nothing: the first reader and instant stand.
    const stored = getSqlite()
      .prepare('SELECT read_by_id AS readById, read_at AS readAt FROM staff_notes WHERE id = ?')
      .get(note.body.note.id) as { readById: string; readAt: number };
    expect(stored.readById).toBe(DEMO_OWNER.id);
    expect(stored.readAt).toBe(Date.parse(first.body.note.readAt ?? ''));
    expect(findPeopleMismatches(getDb())).toEqual([]);
  });

  it('refuses a staff session with 403 and leaves the note unread', async () => {
    const note = await write(noteRequest());

    const response = await markRead(note.body.note.id, staffCookie);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('forbidden');
    expect(countRows('staff_notes', 'read_at IS NOT NULL')).toBe(0);
  });

  it('answers an unknown note with 404', async () => {
    const response = await markRead(crypto.randomUUID());

    expect(response.status).toBe(404);
  });

  it('has no endpoint that unmarks, edits or deletes a note', async () => {
    const { API_POLICIES } = await import('@/lib/route-policy');
    const noteRoutes = Object.keys(API_POLICIES).filter((name) => name.includes('/staff-notes'));

    expect(noteRoutes.sort()).toEqual([
      'POST /api/v1/staff-notes',
      'POST /api/v1/staff-notes/[id]/read',
    ]);
  });
});

describe('who reads which notes (FR-52, FR-41)', () => {
  it('shows a branch only its own notes, with no mark-read state it could change', async () => {
    await write(noteRequest());
    await write(noteRequest(), staffBCookie);

    const mine = listBranchNotes(BRANCH_A.id, BRANCH_A_ONLY);

    expect(mine.rows).toHaveLength(1);
    expect(mine.rows[0].branchId).toBe(BRANCH_A.id);
    expect(mine.totalItems).toBe(1);
  });

  it("answers a staff read of another branch's notes with not_found", async () => {
    await write(noteRequest(), staffBCookie);

    expect(() => listBranchNotes(BRANCH_B.id, BRANCH_A_ONLY)).toThrow();
  });

  it('shows the owner every branch, filtered by branch and by read state', async () => {
    const mine = await write(noteRequest());
    await write(noteRequest(), staffBCookie);
    await markRead(mine.body.note.id);

    const all = listNotes({}, EVERY_BRANCH, database.clock);
    const unread = listNotes({ status: 'unread' }, EVERY_BRANCH, database.clock);
    const read = listNotes({ status: 'read' }, EVERY_BRANCH, database.clock);
    const branchB = listNotes({}, { kind: 'one', branchId: BRANCH_B.id }, database.clock);

    expect(all.rows).toHaveLength(2);
    expect(unread.rows.map((note) => note.branchId)).toEqual([BRANCH_B.id]);
    expect(read.rows.map((note) => note.branchId)).toEqual([BRANCH_A.id]);
    expect(all.unreadCount).toBe(1);
    expect(branchB.rows).toHaveLength(1);
    expect(branchB.branchId).toBe(BRANCH_B.id);
  });

  it('puts the newest note first', async () => {
    const older = await write(noteRequest());
    database.clock.advance(60_000);
    const newer = await write(noteRequest({ body: 'Catatan kedua hari ini (demo).' }));

    const list = listNotes({}, EVERY_BRANCH, database.clock);

    expect(list.rows.map((note) => note.id)).toEqual([newer.body.note.id, older.body.note.id]);
  });

  it('counts the unread notes on the owner dashboard (FR-31)', async () => {
    const before = getDashboard(EVERY_BRANCH, database.clock).waiting.unreadNoteCount;
    const note = await write(noteRequest());
    const after = getDashboard(EVERY_BRANCH, database.clock).waiting.unreadNoteCount;
    await markRead(note.body.note.id);

    expect(before).toBe(0);
    expect(after).toBe(1);
    expect(getDashboard(EVERY_BRANCH, database.clock).waiting.unreadNoteCount).toBe(0);
  });

  it('refuses a range that ends before it starts', () => {
    expect(() =>
      listNotes({ from: TEST_TODAY, to: '2026-11-01' }, EVERY_BRANCH, database.clock),
    ).toThrow();
  });
});

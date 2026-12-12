import { formatDate, formatTime, type Locale } from '@/domain/format';
import type { AttendanceKind, PhotoMarker } from '@/domain/people';
import { businessDateBounds, DAY_MS, HOUR_MS, type BusinessDate } from '@/domain/time';
import { formatMessage, getMessages } from '@/messages';
import type { SeedOutboxMessage } from './plan-cash';
import { createRandom, deterministicUuid } from './random';

/**
 * DEMO DATA: the people half of the seed (FR-52 to FR-54, architecture 11.1).
 *
 * Every string below is fictional and marked "(demo)", as the rest of the seed is, and no
 * row carries a photograph, a telephone number or anything that could identify a person:
 * the schema has no column for any of them (NFR-7, NFR-15).
 *
 * Three deliberate arrangements, each so a specified behaviour is reachable in the demo:
 *
 * 1. **Cabang Dago has no attendance for today.** A visitor signs in as its staff member, so
 *    `/absensi` must offer the clock-in rather than "already recorded" — the same reason the
 *    daily count and the deposit leave Dago's today open (`plan-counts.ts`, `plan-cash.ts`).
 * 2. **One past date at one branch has no clock-in at all**, which is the single seeded
 *    `no_clock_in` outbox message (architecture 10.4: that event is seed-only, because
 *    nothing in a live request can produce one).
 * 3. **Both photo markers appear.** About one record in six carries `tanpa_foto`, so the
 *    camera-denied path of FR-53 is visible on the owner's monitor without a visitor having
 *    to refuse a permission prompt first.
 */
export type SeedAttendanceRecord = {
  id: string;
  branchId: string;
  staffUserId: string;
  businessDate: BusinessDate;
  kind: AttendanceKind;
  recordedAt: number;
  photoMarker: PhotoMarker;
};

export type SeedStaffNote = {
  id: string;
  branchId: string;
  authorUserId: string;
  body: string;
  readById: string | null;
  readAt: number | null;
  createdAt: number;
};

export type PeoplePlan = {
  attendance: SeedAttendanceRecord[];
  notes: SeedStaffNote[];
  /** The one `no_clock_in` message, where the window contains the date it describes. */
  messages: SeedOutboxMessage[];
};

export type PeopleBranch = {
  id: string;
  code: string;
  name: string;
  /** The last instant the branch traded: `now`, or when it was deactivated (FR-38). */
  openUntil: number;
};

/** The branch and the date with no clock-in, which the `no_clock_in` message reports. */
const MISSING_CLOCK_IN_BRANCH = 'BBT';
/** How far back that date sits, in business dates before today. */
const MISSING_CLOCK_IN_DAYS_AGO = 9;
/** 09.00 WIB: when the owner would have noticed that nobody had clocked in. */
const NO_CLOCK_IN_NOTICED_HOUR = 9;

const at = (businessDate: BusinessDate, hours: number) =>
  businessDateBounds(businessDate).start.getTime() + Math.round(hours * HOUR_MS);

/**
 * The operational notes the branches write. Each one is something a counter actually reports
 * to an owner, 10 to 500 characters, and inside FR-23's character allow-list (letters,
 * digits, spaces and `. , - ( ) / & ' %`).
 */
const NOTE_BODIES = [
  'Mesin kopi bunyi kasar saat menggiling pagi ini. Sudah dibersihkan, tapi sebaiknya diperiksa teknisi minggu ini (demo).',
  'Stok gelas 16 oz tinggal sekitar dua pak. Mohon dikirim dari gudang pusat sebelum akhir pekan (demo).',
  'Pelanggan menanyakan promo Instagram yang sudah lewat masa berlakunya. Mungkin perlu diumumkan tanggal berakhirnya (demo).',
  'Listrik sempat mati 20 menit sore ini, jadi dua pesanan dibuat ulang. Penjualan tetap tercatat semua (demo).',
  'Kulkas pendingin susu suhunya naik ke 8 derajat tadi siang. Sudah turun lagi, tetap perlu dipantau (demo).',
  'Antrean panjang antara jam 16.00 dan 18.00. Satu orang tambahan di jam itu akan sangat membantu (demo).',
  'Tutup gelas yang baru datang ukurannya beda sedikit, jadi agak sulit dipasang. Mohon dicek saat pemesanan berikutnya (demo).',
  'Kran air di belakang menetes sejak kemarin. Sudah ditampung, tapi perlu diganti karetnya (demo).',
  'Timbangan biji kopi selisih sekitar 5 gram dibanding timbangan cadangan. Mohon dikalibrasi (demo).',
  'Dua kursi di dekat jendela goyang kakinya. Sementara dipakai di pojok yang sepi (demo).',
  'Pengiriman susu datang jam 11.00, bukan jam 08.00 seperti biasa. Stok sempat menipis pagi tadi (demo).',
  'Mesin kasir sempat lambat saat jam ramai, kira-kira 2 detik per tekan. Setelah dimuat ulang normal lagi (demo).',
  'Banyak pelanggan menanyakan menu dingin ukuran besar. Mungkin bisa dipertimbangkan (demo).',
  'Papan nama di depan lampunya mati sebelah sejak tiga hari lalu (demo).',
  'Sedotan kertas sering lembek dikeluhkan pelanggan. Mohon dicoba merek lain saat pemesanan berikutnya (demo).',
  'Tempat sampah di area duduk penuh sebelum jam tutup. Perlu satu lagi di sisi timur (demo).',
];

/**
 * One branch's attendance for the window. Clock-in around opening and clock-out around
 * closing, both inside the branch's own business date — which is what invariant A asserts,
 * and the reason the instants are clamped to the date's bounds rather than to `now` alone.
 */
function planBranchAttendance(input: {
  branch: PeopleBranch;
  dates: BusinessDate[];
  today: BusinessDate;
  now: number;
  staffUserId: string;
  /** True for the branch whose today is left free for a visitor to clock in. */
  openToday: boolean;
}): SeedAttendanceRecord[] {
  const { branch, dates, today, now, staffUserId } = input;
  const random = createRandom(`attendance:${branch.code}`);
  const records: SeedAttendanceRecord[] = [];
  const missingDate =
    branch.code === MISSING_CLOCK_IN_BRANCH ? missingClockInDate(dates, today) : null;

  for (const businessDate of dates) {
    if (businessDate === today && input.openToday) {
      continue;
    }
    if (businessDate === missingDate) {
      continue;
    }
    const dayEnd = businessDateBounds(businessDate).start.getTime() + DAY_MS - 1;
    const limit = Math.min(branch.openUntil, now, dayEnd);

    // 06.45 to 07.20 WIB: a few minutes either side of opening.
    const clockInAt = at(businessDate, 6.75) + random.integer(0, 35) * 60_000;
    if (clockInAt > limit) {
      continue;
    }
    // One record in six is marked "tanpa foto", so both markers are on screen (FR-53).
    const marker = (): PhotoMarker => (random.next() < 1 / 6 ? 'tanpa_foto' : 'foto_simulasi');
    records.push({
      id: deterministicUuid(`attendance:${branch.code}:${businessDate}:clock_in`),
      branchId: branch.id,
      staffUserId,
      businessDate,
      kind: 'clock_in',
      recordedAt: clockInAt,
      photoMarker: marker(),
    });

    // 21.50 to 22.30 WIB: after closing, and never past the date it belongs to.
    const clockOutAt = at(businessDate, 21.833) + random.integer(0, 40) * 60_000;
    if (clockOutAt > limit) {
      continue;
    }
    records.push({
      id: deterministicUuid(`attendance:${branch.code}:${businessDate}:clock_out`),
      branchId: branch.id,
      staffUserId,
      businessDate,
      kind: 'clock_out',
      recordedAt: clockOutAt,
      photoMarker: marker(),
    });
  }
  return records;
}

/**
 * The seeded date with no clock-in, or `null` when the window is too short to hold it — a
 * test seeds two or three business dates, and a gap on one of them would leave the demo with
 * almost no attendance at all.
 */
function missingClockInDate(dates: BusinessDate[], today: BusinessDate): BusinessDate | null {
  if (dates.length <= MISSING_CLOCK_IN_DAYS_AGO) {
    return null;
  }
  const candidate = dates[dates.length - 1 - MISSING_CLOCK_IN_DAYS_AGO];
  return candidate === today ? null : candidate;
}

/**
 * One branch's notes. Spread over the window, two thirds of them read by the owner within a
 * day, so `/catatan-karyawan` has both states and the dashboard's unread count is not zero.
 */
function planBranchNotes(input: {
  branch: PeopleBranch;
  dates: BusinessDate[];
  now: number;
  ownerId: string;
  staffUserId: string;
  /** Where in the shared list of bodies this branch starts, so no two branches match. */
  bodyOffset: number;
}): SeedStaffNote[] {
  const { branch, dates, now, ownerId, staffUserId } = input;
  const random = createRandom(`notes:${branch.code}`);
  const notes: SeedStaffNote[] = [];
  // Up to four per branch, evenly spread, so a 60-day window and a 3-day one both work.
  const wanted = Math.min(4, dates.length);
  for (let index = 0; index < wanted; index += 1) {
    const businessDate = dates[Math.floor(((index + 0.5) * dates.length) / wanted)];
    if (businessDate === undefined) {
      continue;
    }
    const createdAt = at(businessDate, 20) + random.integer(0, 90) * 60_000;
    if (createdAt > Math.min(branch.openUntil, now)) {
      continue;
    }
    // The newest note of each branch stays unread: it is what the owner is meant to find.
    const isNewest = index === wanted - 1;
    const readAt = isNewest ? null : Math.min(createdAt + 14 * HOUR_MS, now);
    notes.push({
      id: deterministicUuid(`note:${branch.code}:${businessDate}`),
      branchId: branch.id,
      authorUserId: staffUserId,
      body: NOTE_BODIES[(input.bodyOffset + index) % NOTE_BODIES.length],
      readById: readAt === null ? null : ownerId,
      readAt,
      createdAt,
    });
  }
  return notes;
}

/**
 * The one `no_clock_in` outbox row (architecture 10.4). It is seeded, never appended by a
 * request: nothing in the API can notice that a shift did not start, and inventing a job to
 * do it would be a feature the PRD does not ask for. `status` is `not_sent`, as the column's
 * CHECK insists.
 */
function planNoClockInMessage(input: {
  branch: PeopleBranch;
  businessDate: BusinessDate;
  now: number;
  locale: Locale;
}): SeedOutboxMessage | null {
  const noticedAt = at(input.businessDate, NO_CLOCK_IN_NOTICED_HOUR);
  if (noticedAt > Math.min(input.branch.openUntil, input.now)) {
    return null;
  }
  const text = getMessages(input.locale);
  return {
    event: 'no_clock_in',
    branchId: input.branch.id,
    recipientRole: 'owner',
    recipientLabel: text.outbox.recipientOwner,
    locale: input.locale,
    messageText: formatMessage(text.outbox.noClockIn, {
      branch: input.branch.name,
      date: formatDate(input.businessDate, input.locale),
      time: formatTime(new Date(noticedAt)),
    }),
    referenceKind: 'attendance_date',
    referenceId: input.businessDate,
    createdAt: noticedAt,
  };
}

export function planPeople(input: {
  dates: BusinessDate[];
  today: BusinessDate;
  now: number;
  ownerId: string;
  branches: PeopleBranch[];
  staffByBranchId: Map<string, string>;
  /** The branch whose today is left free for a visitor to clock in (Cabang Dago). */
  openTodayBranchCode: string;
  locale: Locale;
}): PeoplePlan {
  const attendance: SeedAttendanceRecord[] = [];
  const notes: SeedStaffNote[] = [];
  const messages: SeedOutboxMessage[] = [];

  input.branches.forEach((branch, index) => {
    const staffUserId = input.staffByBranchId.get(branch.id);
    // A branch with no staff account has nobody to clock in; the central store has neither.
    if (staffUserId === undefined) {
      return;
    }
    attendance.push(
      ...planBranchAttendance({
        branch,
        dates: input.dates,
        today: input.today,
        now: input.now,
        staffUserId,
        openToday: branch.code === input.openTodayBranchCode,
      }),
    );
    notes.push(
      ...planBranchNotes({
        branch,
        dates: input.dates,
        now: input.now,
        ownerId: input.ownerId,
        staffUserId,
        bodyOffset: index * 4,
      }),
    );

    const missingDate =
      branch.code === MISSING_CLOCK_IN_BRANCH ? missingClockInDate(input.dates, input.today) : null;
    if (missingDate !== null) {
      const message = planNoClockInMessage({
        branch,
        businessDate: missingDate,
        now: input.now,
        locale: input.locale,
      });
      if (message !== null) {
        messages.push(message);
      }
    }
  });

  return {
    attendance: attendance.sort((a, b) => a.recordedAt - b.recordedAt),
    notes: notes.sort((a, b) => a.createdAt - b.createdAt),
    messages,
  };
}

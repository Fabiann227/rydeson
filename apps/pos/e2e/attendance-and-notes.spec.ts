import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { expect, openSession, test } from './support';

/**
 * Screenshots of the two capture states land beside the review pass's, because the review
 * pass can never reach them: it runs after this file, by which time the branch has clocked
 * in and out and the panel is gone. These are the states a visitor meets first.
 */
const SHOTS = path.join(process.cwd(), 'test-results');

/**
 * Slice 4's journeys in the browser, against the production build.
 *
 * The camera is **denied for the whole file**: Playwright's context grants no permission
 * unless asked, and the browser runs with no real device, so `getUserMedia` rejects exactly
 * as it does for a visitor who presses "Block". That is the path FR-53 says must still work,
 * so it is the path the primary journey takes.
 *
 * The three things only a real request can answer are here too: the `Permissions-Policy`
 * header on `/absensi` and nowhere else, the request body the clock-in actually sends
 * (NFR-15), and that the one seeded `no_clock_in` outbox row is `not_sent`.
 */
const DATABASE_PATH = path.join(tmpdir(), `takar-pos-e2e-${process.env.E2E_PORT ?? 4411}.db`);

function readDatabase<T>(query: string, ...parameters: unknown[]): T[] {
  const database = new Database(DATABASE_PATH, { readonly: true });
  try {
    return database.prepare(query).all(...parameters) as T[];
  } finally {
    database.close();
  }
}

test('the branch clocks in and out with the camera denied, and the owner sees both', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const staff = await openSession(browser, 'staff');
  const owner = await openSession(browser, 'owner');
  // Nothing in the page may reach the camera: no permission is granted anywhere in this file.
  await staff.context().clearPermissions();

  /* ---- 1. The statement comes before the camera (FR-54, plan 13.8 item 2) ---- */
  await staff.goto('/absensi');
  await expect(staff.getByRole('heading', { level: 1 })).toContainText('Absensi — Cabang Dago');
  await expect(
    staff.getByText('Tidak ada gambar yang diambil, dikirim, atau disimpan'),
  ).toBeVisible();
  await expect(
    staff.getByText('Catatan kehadiran tidak bisa diubah atau dihapus oleh siapa pun.'),
  ).toBeVisible();
  // The way to clock in without a photo is there from the start, before any prompt.
  await expect(staff.getByRole('button', { name: 'Catat masuk tanpa foto' })).toBeVisible();
  await staff.screenshot({ path: path.join(SHOTS, 'absensi-sebelum-kamera.png'), fullPage: true });

  /* ---- 2. The camera is denied, and the page says so (FR-53) ---- */
  await staff.getByRole('button', { name: 'Buka kamera' }).click();
  await expect(staff.getByText('Kamera tidak bisa dibuka')).toBeVisible();
  await expect(staff.locator('video')).toHaveCount(0);
  await staff.screenshot({ path: path.join(SHOTS, 'absensi-kamera-ditolak.png'), fullPage: true });

  /* ---- 3. The clock-in still works, marked "tanpa foto" (FR-53) ---- */
  const requests: { url: string; body: string | null }[] = [];
  staff.on('request', (request) => {
    if (request.url().includes('/api/v1/attendance')) {
      requests.push({ url: request.url(), body: request.postData() });
    }
  });
  await staff.getByRole('button', { name: 'Catat masuk tanpa foto' }).click();
  // What the visitor is left with, not the announcement that precedes it: the screen
  // re-renders from the server as soon as the record exists, so the state below is the one
  // that lasts — and it is read from the stored record rather than from the client's reply.
  await expect(staff.getByText(/Anda sudah mencatat masuk hari ini pukul/)).toBeVisible();
  await expect(staff.locator('dt:text-is("Foto") + dd')).toHaveText('Tanpa foto');

  /* ---- 4. NFR-15: the request body that went over HTTP carries no image ---- */
  expect(requests).toHaveLength(1);
  const sent = JSON.parse(requests[0].body ?? '{}') as Record<string, unknown>;
  expect(Object.keys(sent).sort()).toEqual(['branchId', 'id', 'kind', 'photoMarker']);
  expect(sent.photoMarker).toBe('tanpa_foto');
  expect(requests[0].body).not.toMatch(/data:image|base64|iVBOR/);
  expect((requests[0].body ?? '').length).toBeLessThan(200);

  /* ---- 5. The clock-out, and nothing offered afterwards ---- */
  await staff.getByRole('button', { name: 'Catat keluar tanpa foto' }).click();
  await expect(staff.getByText(/sudah tercatat untuk hari ini/)).toBeVisible();

  await staff.reload();
  await expect(staff.getByText(/sudah tercatat untuk hari ini/)).toBeVisible();
  await expect(staff.getByRole('button', { name: /Catat (masuk|keluar)/ })).toHaveCount(0);
  await expect(staff.getByRole('button', { name: 'Buka kamera' })).toHaveCount(0);

  /* ---- 6. The owner's monitor shows the day, in words, with no image anywhere ---- */
  await owner.goto('/absensi-karyawan');
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Absensi Karyawan');
  await expect(owner.getByText('Tidak ada kolom gambar di basis data.')).toBeVisible();
  const dagoRow = owner.locator('table.data-table tbody tr', { hasText: 'Cabang Dago' }).first();
  await expect(dagoRow).toContainText('Tanpa foto');
  // The only image on the screen is the labelled placeholder, and it is a static file.
  const sources = await owner
    .locator('main img')
    .evaluateAll((images) => images.map((image) => image.getAttribute('src') ?? ''));
  expect(sources).toEqual(['/absensi-simulasi.svg']);
});

test('a second clock-in is refused and states the first time (FR-53)', async ({ browser }) => {
  const staff = await openSession(browser, 'staff');
  await staff.context().clearPermissions();

  await staff.goto('/absensi');
  const first = staff.getByRole('button', { name: /^Catat masuk tanpa foto$/ });
  if (await first.isVisible()) {
    await first.click();
    await expect(staff.getByRole('status').first()).toContainText('Kehadiran tercatat');
  }

  // A second clock-in is only reachable through the API: the screen has stopped offering it,
  // which is the first half of the guard, and the server refusing is the second.
  await expect(staff.getByRole('button', { name: /^Catat masuk tanpa foto$/ })).toHaveCount(0);
  const refused = await staff.request.post('/api/v1/attendance', {
    headers: { Origin: new URL(staff.url()).origin },
    data: { id: crypto.randomUUID(), kind: 'clock_in', photoMarker: 'tanpa_foto' },
  });

  expect(refused.status()).toBe(409);
  const body = (await refused.json()) as { error: { code: string; message: string } };
  expect(body.error.code).toBe('attendance_already_recorded');
  expect(body.error.message).toMatch(/pukul \d{2}\.\d{2}/);
});

test('the branch writes a note and the owner reads it and marks it read once (FR-52)', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const staff = await openSession(browser, 'staff');
  const owner = await openSession(browser, 'owner');
  const body = `Gelas 16 oz tinggal dua pak di Cabang Dago (demo) - ${Date.now()}.`;

  /* ---- 1. The branch writes it, from the footer of its own expenses screen ---- */
  await staff.goto('/pengeluaran');
  await expect(staff.getByRole('heading', { name: 'Kirim catatan ke pemilik' })).toBeVisible();
  await staff.getByLabel('Catatan untuk pemilik', { exact: true }).fill(body);
  await staff.getByRole('button', { name: 'Kirim catatan' }).click();
  await expect(staff.getByRole('status').filter({ hasText: 'Catatan terkirim' })).toBeVisible();

  /* ---- 2. The branch reads it back and has no way to mark it read ---- */
  await staff.reload();
  await expect(staff.getByText(body)).toBeVisible();
  await expect(staff.getByRole('button', { name: 'Tandai sudah dibaca' })).toHaveCount(0);
  await expect(
    staff.getByText('hanya pemilik yang menandainya sudah dibaca', { exact: false }),
  ).toBeVisible();

  /* ---- 3. The owner finds it from the dashboard worklist and reads it ---- */
  await owner.goto('/dasbor');
  await owner.getByRole('link', { name: /Catatan karyawan belum dibaca/ }).click();
  await expect(owner.getByRole('heading', { level: 1 })).toContainText('Catatan Karyawan');
  const row = owner.locator('li', { hasText: body }).first();
  await expect(row).toContainText('Cabang Dago');
  await expect(row).toContainText('Belum dibaca');

  /* ---- 4. Marking read is a one-way transition; a second attempt is refused ---- */
  await row.getByRole('button', { name: /Tandai catatan Cabang Dago/ }).click();
  await expect(
    owner.getByRole('status').filter({ hasText: 'ditandai sudah dibaca' }),
  ).toBeVisible();

  const noteId = readDatabase<{ id: string }>(
    'SELECT id FROM staff_notes WHERE body = ? LIMIT 1',
    body,
  )[0]?.id;
  expect(noteId).toMatch(/^[0-9a-f-]{36}$/);
  // A mutation with no body still declares JSON, exactly as `lib/api-client.ts` does for
  // every non-GET request: the CSRF check refuses anything else with 400.
  const again = await owner.request.post(`/api/v1/staff-notes/${noteId}/read`, {
    headers: {
      Origin: new URL(owner.url()).origin,
      'Content-Type': 'application/json',
    },
  });
  expect(again.status()).toBe(409);
  expect(((await again.json()) as { error: { code: string } }).error.code).toBe(
    'note_already_read',
  );

  /* ---- 5. The note reads as read on both screens, and the filter agrees ---- */
  await owner.goto('/catatan-karyawan?status=read');
  await expect(owner.locator('li', { hasText: body }).first()).toContainText('Dibaca');
  await owner.goto('/catatan-karyawan?status=unread');
  await expect(owner.locator('li', { hasText: body })).toHaveCount(0);
});

test('a staff session is refused the owner note action through the API (FR-52)', async ({
  browser,
}) => {
  const staff = await openSession(browser, 'staff');
  const unread = readDatabase<{ id: string }>(
    'SELECT id FROM staff_notes WHERE read_at IS NULL LIMIT 1',
  )[0];
  expect(unread?.id).toBeTruthy();

  const refused = await staff.request.post(`/api/v1/staff-notes/${unread.id}/read`, {
    headers: {
      Origin: new URL(staff.url()).origin,
      'Content-Type': 'application/json',
    },
  });

  expect(refused.status()).toBe(403);
  expect(((await refused.json()) as { error: { code: string } }).error.code).toBe('forbidden');
  // And it is still unread afterwards.
  expect(
    readDatabase<{ total: number }>(
      'SELECT COUNT(*) AS total FROM staff_notes WHERE id = ? AND read_at IS NULL',
      unread.id,
    )[0].total,
  ).toBe(1);
});

test('Permissions-Policy allows the camera on /absensi and on no other path', async ({
  browser,
}) => {
  const staff = await openSession(browser, 'staff');

  const attendance = await staff.request.get('/absensi');
  const checkout = await staff.request.get('/kasir');
  const expenses = await staff.request.get('/pengeluaran');

  expect(attendance.headers()['permissions-policy']).toBe(
    'camera=(self), microphone=(), geolocation=(), payment=()',
  );
  for (const response of [checkout, expenses]) {
    expect(response.headers()['permissions-policy']).toBe(
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
  }
  // The strict headers are all still on the attendance page, and the CSP still applies.
  expect(attendance.headers()['x-content-type-options']).toBe('nosniff');
  expect(attendance.headers()['x-frame-options']).toBe('DENY');
  expect(attendance.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(attendance.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
});

test('the seeded no_clock_in message exists and was never sent (ADR 0009)', async () => {
  const rows = readDatabase<{ event: string; label: string; status: string; reference: string }>(
    `SELECT event, recipient_label AS label, status, reference_id AS reference
       FROM message_outbox WHERE event = 'no_clock_in'`,
  );

  expect(rows).toHaveLength(1);
  expect(rows[0].status).toBe('not_sent');
  expect(rows[0].label).toBe('Pemilik');
  expect(rows[0].reference).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  // A role, never a telephone number (NFR-7).
  expect(rows[0].label).not.toMatch(/\d{6}/);
  // And the date it names really has no clock-in at that branch.
  expect(
    readDatabase<{ total: number }>(
      `SELECT COUNT(*) AS total FROM attendance_records
         WHERE business_date = ? AND kind = 'clock_in'
           AND branch_id = (SELECT branch_id FROM message_outbox WHERE event = 'no_clock_in')`,
      rows[0].reference,
    )[0].total,
  ).toBe(0);
});

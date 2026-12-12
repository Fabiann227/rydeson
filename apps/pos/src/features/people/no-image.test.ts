import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { resetRateLimitsForTests } from '@/lib/rate-limit';
import { MAX_BODY_BYTES, type RouteHandler } from '@/lib/http/api-handler';
import {
  APP_ORIGIN,
  call,
  countRows,
  signInAsStaffA,
  setupTestDatabase,
  type TestDatabase,
} from '@/test/helpers';
import { POST as attendanceRoute } from '@/app/api/v1/attendance/route';
import { attendanceRequestSchema } from './schema';

/**
 * **NFR-15 and FR-54: zero bytes of camera image data reach the server.**
 *
 * The requirement is not "the server ignores an image" but "the attendance endpoint does not
 * accept one at all", so this file attacks it from four sides:
 *
 * 1. The **request body that actually goes over HTTP** is read back from the `Request` the
 *    handler receives and inspected: it carries three properties and no image payload.
 * 2. The **route cannot be made to accept one.** Twelve plausible image keys, a data URL, a
 *    multipart body and a body at the size limit are each refused, and nothing is stored.
 * 3. The **schema** declares exactly three properties and is strict, so this is a property of
 *    the contract rather than of a code path that could forget.
 * 4. The **database** has no column of any type that could hold an image, and the **source**
 *    of the capture component reads no frame: no canvas, no `toDataURL`, no `FormData`.
 */
let database: TestDatabase;
let staffCookie: string;

type ErrorBody = { error: { code: string; message: string } };

/** A 1 x 1 PNG as a data URL: the smallest thing a careless implementation would send. */
const DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';

/** Every property name an implementation might smuggle a frame under. */
const IMAGE_KEYS = [
  'image',
  'imageBase64',
  'photo',
  'photoData',
  'photoDataUrl',
  'foto',
  'frame',
  'snapshot',
  'file',
  'attachment',
  'blob',
  'dataUrl',
];

const baseRequest = () => ({
  id: crypto.randomUUID(),
  kind: 'clock_in' as const,
  photoMarker: 'foto_simulasi' as const,
});

/** Removes every attendance record, as the reset would. */
function clearAttendance(): void {
  const sqlite = getSqlite();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
  sqlite.prepare('DELETE FROM attendance_records').run();
  sqlite.prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
}

beforeAll(async () => {
  database = await setupTestDatabase();
  staffCookie = await signInAsStaffA();
});

beforeEach(() => {
  resetRateLimitsForTests();
  clearAttendance();
});

afterAll(() => {
  database.cleanup();
});

describe('the request body that goes over HTTP (NFR-15)', () => {
  it('carries the three contract properties and no image payload', async () => {
    const body = baseRequest();
    let observed = '';

    // The handler is wrapped so the test reads the **same** `Request` object the route gets,
    // body included, rather than the object the test constructed.
    const inspecting: RouteHandler = async (request, context) => {
      observed = await request.clone().text();
      return attendanceRoute(request, context);
    };
    const response = await call(inspecting, 'POST', { cookie: staffCookie, body });

    expect(response.status).toBe(201);
    expect(Object.keys(JSON.parse(observed) as object).sort()).toEqual([
      'id',
      'kind',
      'photoMarker',
    ]);
    // No data URL, no base64 blob, no binary, and small enough that none could hide.
    expect(observed).not.toMatch(/data:image|base64|iVBOR|\/9j\/4/);
    expect(observed).not.toMatch(/[^ -~]/);
    expect(Buffer.byteLength(observed, 'utf8')).toBeLessThan(200);
    expect(observed).toContain('"photoMarker":"foto_simulasi"');
  });

  it('is the same size whichever marker it carries, so the marker cannot hide one', async () => {
    const sizeOf = async (photoMarker: 'foto_simulasi' | 'tanpa_foto') => {
      let observed = '';
      const inspecting: RouteHandler = async (request, context) => {
        observed = await request.clone().text();
        return attendanceRoute(request, context);
      };
      await call(inspecting, 'POST', {
        cookie: staffCookie,
        body: { ...baseRequest(), photoMarker },
      });
      return Buffer.byteLength(observed, 'utf8');
    };

    const simulated = await sizeOf('foto_simulasi');
    clearAttendance();
    const withoutPhoto = await sizeOf('tanpa_foto');

    expect(simulated).toBeLessThan(200);
    expect(withoutPhoto).toBeLessThan(200);
    expect(Math.abs(simulated - withoutPhoto)).toBeLessThan(10);
  });
});

describe('the route cannot be made to accept an image (FR-54)', () => {
  it.each(IMAGE_KEYS)('refuses a body carrying "%s" and stores nothing', async (key) => {
    const response = await call<ErrorBody>(attendanceRoute, 'POST', {
      cookie: staffCookie,
      body: { ...baseRequest(), [key]: DATA_URL },
    });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe('validation_failed');
    expect(countRows('attendance_records')).toBe(0);
  });

  it('refuses an image smuggled inside the marker', async () => {
    const response = await call<ErrorBody>(attendanceRoute, 'POST', {
      cookie: staffCookie,
      body: { ...baseRequest(), photoMarker: DATA_URL },
    });

    expect(response.status).toBe(422);
    expect(countRows('attendance_records')).toBe(0);
  });

  it('refuses a multipart upload, because the endpoint takes JSON only (FR-35)', async () => {
    const form = new FormData();
    form.set('id', crypto.randomUUID());
    form.set('kind', 'clock_in');
    form.set('photoMarker', 'foto_simulasi');
    form.set('image', new Blob([new Uint8Array([137, 80, 78, 71])]), 'foto.png');
    const request = new Request(`${APP_ORIGIN}/api/v1/attendance`, {
      method: 'POST',
      headers: { origin: APP_ORIGIN, cookie: staffCookie, 'x-forwarded-for': '203.0.113.10' },
      body: form,
    });

    const response = await attendanceRoute(request, { params: Promise.resolve({}) });

    expect(response.status).toBe(400);
    expect(((await response.json()) as ErrorBody).error.code).toBe('malformed_request');
    expect(countRows('attendance_records')).toBe(0);
  });

  it('refuses a body over the 16 KB limit before it is parsed', async () => {
    const response = await call<ErrorBody>(attendanceRoute, 'POST', {
      cookie: staffCookie,
      body: { ...baseRequest(), image: 'A'.repeat(MAX_BODY_BYTES) },
    });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('payload_too_large');
    expect(countRows('attendance_records')).toBe(0);
  });
});

describe('the contract itself has no image property (architecture 10.4 item 2)', () => {
  it('declares exactly id, branchId, kind and photoMarker, and is strict', () => {
    expect(Object.keys(attendanceRequestSchema.shape).sort()).toEqual([
      'branchId',
      'id',
      'kind',
      'photoMarker',
    ]);
    expect(
      attendanceRequestSchema.safeParse({
        id: crypto.randomUUID(),
        kind: 'clock_in',
        photoMarker: 'foto_simulasi',
        image: DATA_URL,
      }).success,
    ).toBe(false);
  });

  it('has no column of any type anywhere that could hold binary data (NFR-15)', () => {
    const columns = getSqlite()
      .prepare(
        `SELECT m.name AS tableName, i.name AS columnName, i.type AS columnType
           FROM sqlite_master AS m
           JOIN pragma_table_info(m.name) AS i
          WHERE m.type = 'table' AND m.name NOT LIKE 'sqlite_%'
            AND upper(i.type) IN ('BLOB', 'BINARY', 'VARBINARY')`,
      )
      .all();

    expect(columns).toEqual([]);
  });
});

describe('the capture component reads no frame (architecture 10.4 item 2)', () => {
  const FEATURE = path.join(process.cwd(), 'src', 'features', 'people');

  /**
   * Every source file of the feature, so a new one is covered without editing this test.
   * Comments are stripped first: `attendance-capture.tsx` **names** the APIs it does not use,
   * and that explanation is worth keeping — it must not be read as a use of them.
   */
  function featureSources(): { file: string; source: string }[] {
    return readdirSync(FEATURE, { recursive: true, encoding: 'utf8' })
      .map((entry) => entry.replaceAll('\\', '/'))
      .filter((entry) => /\.tsx?$/.test(entry) && !entry.endsWith('.test.ts'))
      .map((entry) => ({
        file: entry,
        source: readFileSync(path.join(FEATURE, entry), 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/^\s*\/\/.*$/gm, ''),
      }));
  }

  it('names no API that could turn a preview into bytes', () => {
    const FORBIDDEN = [
      `createElement('canvas')`,
      'getContext',
      'drawImage',
      'toDataURL',
      'toBlob',
      'ImageCapture',
      'grabFrame',
      'takePhoto',
      'createObjectURL',
      'FormData',
      'ArrayBuffer',
      'Uint8Array',
      'btoa',
    ];
    const offenders = featureSources().flatMap(({ file, source }) =>
      FORBIDDEN.filter((token) => source.includes(token)).map((token) => `${file}: ${token}`),
    );

    expect(offenders).toEqual([]);
  });

  it('calls getUserMedia in exactly one file, and that file posts three properties', () => {
    const callers = featureSources().filter(({ source }) => source.includes('getUserMedia'));

    expect(callers.map(({ file }) => file)).toEqual(['ui/attendance-capture.tsx']);
    const source = callers[0].source;
    expect(source).toContain('getUserMedia({ video: true })');
    expect(source).toContain('photoMarker');
    expect(source).not.toContain('canvas');
  });
});

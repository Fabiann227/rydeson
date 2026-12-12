import { describe, expect, it } from 'vitest';
import {
  ATTENDANCE_KINDS,
  ATTENDANCE_PLACEHOLDER_IMAGE,
  canRecord,
  MAX_NOTE_BODY_LENGTH,
  MIN_NOTE_BODY_LENGTH,
  nextAttendanceKind,
  PHOTO_MARKERS,
} from './people';
import { businessDateOf } from './time';

/**
 * The attendance rules as pure functions (FR-53, FR-54). The one thing worth asserting about
 * the shift is that it **is** the business date: the test derives it with `businessDateOf`
 * rather than restating a definition, so a second notion of a day cannot creep in.
 */
const instant = (iso: string) => new Date(iso);

describe('nextAttendanceKind (FR-53)', () => {
  it('asks for the clock-in first', () => {
    expect(nextAttendanceKind({ clockInAt: null, clockOutAt: null })).toBe('clock_in');
  });

  it('asks for the clock-out once the shift has started', () => {
    expect(
      nextAttendanceKind({ clockInAt: instant('2026-11-25T00:15:00Z'), clockOutAt: null }),
    ).toBe('clock_out');
  });

  it('asks for nothing once both are recorded', () => {
    expect(
      nextAttendanceKind({
        clockInAt: instant('2026-11-25T00:15:00Z'),
        clockOutAt: instant('2026-11-25T15:05:00Z'),
      }),
    ).toBeNull();
  });
});

describe('canRecord (FR-53)', () => {
  it('refuses a second clock-in', () => {
    const day = { clockInAt: instant('2026-11-25T00:15:00Z'), clockOutAt: null };

    expect(canRecord(day, 'clock_in')).toBe(false);
    expect(canRecord(day, 'clock_out')).toBe(true);
  });

  it('refuses a clock-out before any clock-in', () => {
    const day = { clockInAt: null, clockOutAt: null };

    expect(canRecord(day, 'clock_out')).toBe(false);
  });

  it('refuses both once the shift is complete', () => {
    const day = {
      clockInAt: instant('2026-11-25T00:15:00Z'),
      clockOutAt: instant('2026-11-25T15:05:00Z'),
    };

    expect(ATTENDANCE_KINDS.filter((kind) => canRecord(day, kind))).toEqual([]);
  });
});

describe('a shift is the business date the rest of the app uses', () => {
  it('puts 07.15 WIB and 22.05 WIB of one day in the same shift', () => {
    const opening = instant('2026-11-25T00:15:00Z');
    const closing = instant('2026-11-25T15:05:00Z');

    expect(businessDateOf(opening)).toBe('2026-11-25');
    expect(businessDateOf(closing)).toBe(businessDateOf(opening));
  });

  it('puts 23.30 WIB and 00.30 WIB in different shifts, as every other screen does', () => {
    expect(businessDateOf(instant('2026-11-25T16:30:00Z'))).toBe('2026-11-25');
    expect(businessDateOf(instant('2026-11-25T17:30:00Z'))).toBe('2026-11-26');
  });
});

describe('the constants the simulation rests on (FR-54, NFR-15)', () => {
  it('has exactly two photo markers, and neither holds data', () => {
    expect(PHOTO_MARKERS).toEqual(['foto_simulasi', 'tanpa_foto']);
  });

  it('names a static placeholder file, not a stored image', () => {
    expect(ATTENDANCE_PLACEHOLDER_IMAGE).toBe('/absensi-simulasi.svg');
  });

  it('bounds a note body as FR-52 states', () => {
    expect([MIN_NOTE_BODY_LENGTH, MAX_NOTE_BODY_LENGTH]).toEqual([10, 500]);
  });
});

export type Result<T> = { ok: true; value: T } | { ok: false; code: string };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T = never>(code: string): Result<T> {
  return { ok: false, code };
}

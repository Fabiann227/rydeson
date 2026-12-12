export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Reads one URL parameter as a single non-empty string. */
export function singleParam(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

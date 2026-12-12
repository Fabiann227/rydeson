import { createHash } from 'node:crypto';

/**
 * A small seeded pseudo-random generator (mulberry32). Seeding it from a business date's
 * string makes that date's sales identical on every reset (PRD section 10). Not for
 * anything security-related.
 */
export type Random = {
  /** A float in [0, 1). */
  next(): number;
  /** An integer in [minimum, maximum], both inclusive. */
  integer(minimum: number, maximum: number): number;
  pick<T>(items: readonly T[]): T;
  /** Picks by weight; `weights[i]` belongs to `items[i]`. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T;
};

function hashToUint32(text: string): number {
  // FNV-1a
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function createRandom(seedText: string): Random {
  let state = hashToUint32(seedText);
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
  const integer = (minimum: number, maximum: number) =>
    minimum + Math.floor(next() * (maximum - minimum + 1));
  return {
    next,
    integer,
    pick: (items) => items[integer(0, items.length - 1)],
    weighted: (items, weights) => {
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      let remaining = next() * total;
      for (let index = 0; index < items.length; index += 1) {
        remaining -= weights[index];
        if (remaining < 0) {
          return items[index];
        }
      }
      return items[items.length - 1];
    },
  };
}

/**
 * A UUID derived from a name, so a seeded category, product or sale keeps its id across
 * resets and a seeded receipt URL keeps working.
 */
export function deterministicUuid(name: string): string {
  const hex = createHash('sha1').update(name).digest('hex');
  const variant = ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, '0');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variant}${hex.slice(18, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

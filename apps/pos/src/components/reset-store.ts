import { RESET_SEEN_STORAGE_KEY, readStorage, writeStorage } from './browser-storage';

/**
 * FR-33: a signed-in visitor is told once that the hourly reset happened. The instant of
 * the last reset reaches the browser with every page render and every API response; this
 * store remembers the newest one seen and exposes the one the visitor has not been told
 * about yet.
 */
type ResetState = {
  /** The newest reset instant seen, ISO 8601; `null` before the first one. */
  lastSeen: string | null;
  /** A reset the visitor has not dismissed yet. */
  unannounced: string | null;
};

let state: ResetState = { lastSeen: null, unannounced: null };
let loaded = false;
const listeners = new Set<() => void>();

function publish(next: ResetState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function isNewer(candidate: string, reference: string): boolean {
  return Date.parse(candidate) > Date.parse(reference);
}

/** Called with the reset instant of a page render or an API response. */
export function noteResetAt(resetAt: string | null): void {
  if (!resetAt || Number.isNaN(Date.parse(resetAt))) {
    return;
  }
  if (!loaded) {
    loaded = true;
    state = { lastSeen: readStorage(RESET_SEEN_STORAGE_KEY), unannounced: null };
  }
  if (state.lastSeen === null) {
    // First visit on this device: nothing of the visitor's could have been deleted.
    writeStorage(RESET_SEEN_STORAGE_KEY, resetAt);
    publish({ lastSeen: resetAt, unannounced: null });
    return;
  }
  if (isNewer(resetAt, state.lastSeen)) {
    writeStorage(RESET_SEEN_STORAGE_KEY, resetAt);
    publish({ lastSeen: resetAt, unannounced: resetAt });
  }
}

export function dismissResetNotice(): void {
  publish({ ...state, unannounced: null });
}

export function subscribeReset(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getUnannouncedReset(): string | null {
  return state.unannounced;
}

export function getLastSeenReset(): string | null {
  return state.lastSeen;
}

export function getServerResetSnapshot(): null {
  return null;
}

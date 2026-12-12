/**
 * Names of the values this application keeps in the browser. Nothing here is personal data:
 * the order being built (FR-37) and the instant of the last data reset the visitor was told
 * about (FR-33).
 */
export const CART_STORAGE_KEY = 'takar-pos.cart.v1';
export const RESET_SEEN_STORAGE_KEY = 'takar-pos.reset-seen.v1';

/** Storage can be unavailable (private mode, blocked cookies); the screen must still work. */
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Without storage the order simply does not survive a reload.
  }
}

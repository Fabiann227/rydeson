import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { CART_STORAGE_KEY, readStorage, writeStorage } from '@/components/browser-storage';
import { cartReducer, EMPTY_CART, type Cart, type CartAction } from '@/domain/cart';
import { MAX_PRICE_AMOUNT } from '@/domain/money';
import { MAX_CART_LINES, MAX_LINE_QUANTITY } from '@/domain/sale';
import { uuidSchema } from '../schema';

/**
 * The order being built. It lives outside React so it can be read from `localStorage` once,
 * survive reloads and sign-in (FR-37), and be shared by the panes of the sale screen. Every
 * change goes through `cartReducer` from the domain; nothing here does cart arithmetic.
 */
type CartState = {
  cart: Cart;
  /** True from a load that found a stored order until the next change (F-10). */
  restored: boolean;
};

/** Stored data is untrusted input: an older build or a hand-edited value must not break the screen. */
const storedCartSchema = z.object({
  saleId: uuidSchema.nullable(),
  lines: z
    .array(
      z.object({
        productId: uuidSchema,
        name: z.string().min(1).max(200),
        sku: z.string().min(1).max(40),
        unitPriceAmount: z.int().min(0).max(MAX_PRICE_AMOUNT),
        quantity: z.int().min(1).max(MAX_LINE_QUANTITY),
      }),
    )
    .max(MAX_CART_LINES),
  discount: z
    .discriminatedUnion('type', [
      z.object({ type: z.literal('percent'), value: z.int().min(1).max(100) }),
      z.object({ type: z.literal('amount'), value: z.int().min(1) }),
    ])
    .nullable(),
  /**
   * FR-7, FR-56. A promo id read from this device is checked twice before it can be used: by
   * `cartReducer`, which refuses to hold a promo beside a discount, and by `reconcileCart`
   * against the branch's current list of active promos.
   */
  promoId: uuidSchema.nullable().default(null),
});

const SERVER_STATE: CartState = { cart: EMPTY_CART, restored: false };

let state: CartState = SERVER_STATE;
let loaded = false;
const listeners = new Set<() => void>();

function readStoredCart(): Cart {
  const raw = readStorage(CART_STORAGE_KEY);
  if (!raw) {
    return EMPTY_CART;
  }
  try {
    const parsed = storedCartSchema.safeParse(JSON.parse(raw));
    // `replace` re-checks the discount against the lines, as any other change would.
    return parsed.success && parsed.data.saleId !== null
      ? cartReducer(EMPTY_CART, { type: 'replace', cart: parsed.data })
      : EMPTY_CART;
  } catch {
    return EMPTY_CART;
  }
}

function ensureLoaded(): void {
  if (loaded) {
    return;
  }
  loaded = true;
  const cart = readStoredCart();
  state = { cart, restored: cart.lines.length > 0 };
}

function getSnapshot(): CartState {
  ensureLoaded();
  return state;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCart(): Cart {
  return getSnapshot().cart;
}

/** Applies one cart action, stores the result on the device and returns it. */
export function dispatchCart(action: CartAction): Cart {
  const cart = cartReducer(getCart(), action);
  state = { cart, restored: false };
  writeStorage(CART_STORAGE_KEY, cart.lines.length > 0 ? JSON.stringify(cart) : null);
  listeners.forEach((listener) => listener());
  return cart;
}

export function useCart(): CartState {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_STATE);
}

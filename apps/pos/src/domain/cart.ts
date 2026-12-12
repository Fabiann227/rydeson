import type { Rupiah } from './money';
import {
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  subtotal,
  validateDiscount,
  type Discount,
} from './sale';

export type CatalogProduct = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  priceAmount: Rupiah;
  trackStock: boolean;
  /** `null` when stock is not tracked. */
  stockOnHand: number | null;
};

/**
 * What the cart is checked against. `activePromos` is the list the branch's catalogue
 * returned (FR-56): a promo that has left it — deactivated, out of period, or at its limit —
 * can no longer be claimed, so `reconcileCart` drops it exactly as it drops a missing product.
 */
export type Catalog = { products: CatalogProduct[]; activePromos: { id: string }[] };

export type CartLine = {
  productId: string;
  name: string;
  sku: string;
  unitPriceAmount: Rupiah;
  quantity: number;
};

export type Cart = {
  /** The sale id and idempotency key; created when the cart first becomes non-empty (FR-17). */
  saleId: string | null;
  lines: CartLine[];
  /**
   * FR-7: the order carries **either** a transaction discount **or** one promo, never both.
   * The reducer is what keeps that true: setting one clears the other, so no caller can
   * assemble an order the server would have to refuse.
   */
  discount: Discount | null;
  promoId: string | null;
};

export type CartAction =
  | { type: 'add'; product: CatalogProduct; newSaleId: string }
  | { type: 'setQuantity'; productId: string; quantity: number; stockOnHand: number | null }
  | { type: 'remove'; productId: string }
  | { type: 'setDiscount'; discount: Discount | null }
  | { type: 'setPromo'; promoId: string | null }
  | { type: 'replace'; cart: Cart }
  | { type: 'clear' };

export type CartChange =
  | { kind: 'removed'; productId: string; name: string }
  | { kind: 'price_changed'; productId: string; name: string; from: Rupiah; to: Rupiah }
  | { kind: 'quantity_reduced'; productId: string; name: string; from: number; to: number }
  | { kind: 'discount_removed' }
  | { kind: 'promo_removed' };

export const EMPTY_CART: Cart = { saleId: null, lines: [], discount: null, promoId: null };

/** The largest quantity a line may hold: 99, or the stock on hand for a tracked product (FR-6). */
export function maxQuantityFor(stockOnHand: number | null): number {
  return stockOnHand === null ? MAX_LINE_QUANTITY : Math.min(MAX_LINE_QUANTITY, stockOnHand);
}

function cartSubtotal(lines: CartLine[]): Rupiah {
  return subtotal(lines.map((line) => line.unitPriceAmount * line.quantity));
}

function finish(cart: Cart): Cart {
  // An empty cart has no pending sale: the next first item starts a new sale id.
  if (cart.lines.length === 0) {
    return EMPTY_CART;
  }
  const discountStillValid = validateDiscount(cartSubtotal(cart.lines), cart.discount).ok;
  const withDiscount = discountStillValid ? cart : { ...cart, discount: null };
  // FR-7 again, for an order assembled by `replace` from storage or from a reconciliation.
  return withDiscount.discount === null ? withDiscount : { ...withDiscount, promoId: null };
}

function addProduct(state: Cart, product: CatalogProduct, newSaleId: string): Cart {
  const maximum = maxQuantityFor(product.stockOnHand);
  const existing = state.lines.find((line) => line.productId === product.id);
  if (existing) {
    if (existing.quantity >= maximum) {
      return state;
    }
    return {
      ...state,
      lines: state.lines.map((line) =>
        line.productId === product.id ? { ...line, quantity: line.quantity + 1 } : line,
      ),
    };
  }
  if (maximum < 1 || state.lines.length >= MAX_CART_LINES) {
    return state;
  }
  const line: CartLine = {
    productId: product.id,
    name: product.name,
    sku: product.sku,
    unitPriceAmount: product.priceAmount,
    quantity: 1,
  };
  return { ...state, saleId: state.saleId ?? newSaleId, lines: [...state.lines, line] };
}

function setQuantity(
  state: Cart,
  productId: string,
  requested: number,
  stockOnHand: number | null,
): Cart {
  const quantity = Math.min(Math.trunc(requested), maxQuantityFor(stockOnHand));
  if (!Number.isFinite(quantity) || quantity < 1) {
    return state;
  }
  return finish({
    ...state,
    lines: state.lines.map((line) => (line.productId === productId ? { ...line, quantity } : line)),
  });
}

/** FR-5, FR-6. Pure: an action that would break a limit leaves the cart as it was. */
export function cartReducer(state: Cart, action: CartAction): Cart {
  switch (action.type) {
    case 'add':
      return addProduct(state, action.product, action.newSaleId);
    case 'setQuantity':
      return setQuantity(state, action.productId, action.quantity, action.stockOnHand);
    case 'remove':
      return finish({
        ...state,
        lines: state.lines.filter((line) => line.productId !== action.productId),
      });
    case 'setDiscount': {
      const valid = validateDiscount(cartSubtotal(state.lines), action.discount).ok;
      // A discount replaces any promo, and removing it leaves the order with neither (FR-7).
      return valid ? { ...state, discount: action.discount, promoId: null } : state;
    }
    case 'setPromo':
      return action.promoId === null
        ? { ...state, promoId: null }
        : { ...state, promoId: action.promoId, discount: null };
    case 'replace':
      return finish(action.cart);
    case 'clear':
      return EMPTY_CART;
  }
}

/**
 * Flows 7a and 7c: bring a cart in line with the current catalogue and list what changed.
 * The sale id is kept so a retry stays idempotent.
 */
export function reconcileCart(cart: Cart, catalog: Catalog): { cart: Cart; changes: CartChange[] } {
  const productsById = new Map(catalog.products.map((product) => [product.id, product]));
  const changes: CartChange[] = [];
  const lines: CartLine[] = [];

  for (const line of cart.lines) {
    const product = productsById.get(line.productId);
    const maximum = product ? maxQuantityFor(product.stockOnHand) : 0;
    if (!product || maximum < 1) {
      changes.push({ kind: 'removed', productId: line.productId, name: line.name });
      continue;
    }
    if (product.priceAmount !== line.unitPriceAmount) {
      changes.push({
        kind: 'price_changed',
        productId: product.id,
        name: product.name,
        from: line.unitPriceAmount,
        to: product.priceAmount,
      });
    }
    if (line.quantity > maximum) {
      changes.push({
        kind: 'quantity_reduced',
        productId: product.id,
        name: product.name,
        from: line.quantity,
        to: maximum,
      });
    }
    lines.push({
      productId: product.id,
      name: product.name,
      sku: product.sku,
      unitPriceAmount: product.priceAmount,
      quantity: Math.min(line.quantity, maximum),
    });
  }

  if (lines.length === 0) {
    return { cart: EMPTY_CART, changes };
  }
  const discountStillValid = validateDiscount(cartSubtotal(lines), cart.discount).ok;
  if (!discountStillValid) {
    changes.push({ kind: 'discount_removed' });
  }
  const promoStillActive =
    cart.promoId !== null && catalog.activePromos.some((promo) => promo.id === cart.promoId);
  if (cart.promoId !== null && !promoStillActive) {
    changes.push({ kind: 'promo_removed' });
  }
  return {
    cart: {
      saleId: cart.saleId,
      lines,
      discount: discountStillValid ? cart.discount : null,
      promoId: promoStillActive ? cart.promoId : null,
    },
    changes,
  };
}

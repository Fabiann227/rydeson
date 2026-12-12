import { describe, expect, it } from 'vitest';
import {
  cartReducer,
  EMPTY_CART,
  maxQuantityFor,
  reconcileCart,
  type Cart,
  type CatalogProduct,
} from './cart';

function product(overrides: Partial<CatalogProduct> = {}): CatalogProduct {
  return {
    id: 'p-1',
    sku: 'KOP-001',
    name: 'Es Kopi Susu',
    categoryId: 'c-1',
    priceAmount: 18_000,
    trackStock: false,
    stockOnHand: null,
    ...overrides,
  };
}

const croissant = product({
  id: 'p-2',
  sku: 'RTI-001',
  name: 'Croissant Mentega',
  trackStock: true,
  stockOnHand: 3,
});

function cartWith(...lines: { product: CatalogProduct; quantity: number }[]): Cart {
  return {
    saleId: 'sale-1',
    discount: null,
    promoId: null,
    lines: lines.map(({ product: item, quantity }) => ({
      productId: item.id,
      name: item.name,
      sku: item.sku,
      unitPriceAmount: item.priceAmount,
      quantity,
    })),
  };
}

describe('cartReducer (FR-5, FR-6)', () => {
  it('adds a product with quantity 1 and takes the new sale id', () => {
    const cart = cartReducer(EMPTY_CART, { type: 'add', product: product(), newSaleId: 'sale-1' });

    expect(cart).toMatchObject({ saleId: 'sale-1', lines: [{ productId: 'p-1', quantity: 1 }] });
  });

  it('adds 1 to the existing line and keeps the sale id', () => {
    const cart = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'add',
      product: product(),
      newSaleId: 'sale-2',
    });

    expect(cart).toMatchObject({ saleId: 'sale-1', lines: [{ quantity: 2 }] });
  });

  it('does not add an out-of-stock tracked product', () => {
    const cart = cartReducer(EMPTY_CART, {
      type: 'add',
      product: { ...croissant, stockOnHand: 0 },
      newSaleId: 'sale-1',
    });

    expect(cart).toBe(EMPTY_CART);
  });

  it('does not go above the stock on hand of a tracked product', () => {
    const full = cartWith({ product: croissant, quantity: 3 });

    expect(cartReducer(full, { type: 'add', product: croissant, newSaleId: 'x' })).toBe(full);
  });

  it('caps a typed quantity at the stock on hand', () => {
    const cart = cartReducer(cartWith({ product: croissant, quantity: 1 }), {
      type: 'setQuantity',
      productId: croissant.id,
      quantity: 10,
      stockOnHand: 3,
    });

    expect(cart.lines[0].quantity).toBe(3);
  });

  it('caps an untracked quantity at 99', () => {
    const cart = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setQuantity',
      productId: 'p-1',
      quantity: 250,
      stockOnHand: null,
    });

    expect(cart.lines[0].quantity).toBe(99);
  });

  it('ignores a quantity below 1', () => {
    const cart = cartWith({ product: product(), quantity: 2 });

    expect(
      cartReducer(cart, { type: 'setQuantity', productId: 'p-1', quantity: 0, stockOnHand: null }),
    ).toBe(cart);
  });

  it('refuses a 51st line', () => {
    const fiftyLines = cartWith(
      ...Array.from({ length: 50 }, (_, index) => ({
        product: product({ id: `p-${index}` }),
        quantity: 1,
      })),
    );

    expect(
      cartReducer(fiftyLines, { type: 'add', product: product({ id: 'p-new' }), newSaleId: 'x' }),
    ).toBe(fiftyLines);
  });

  it('returns to the empty cart, without a sale id, when the last line is removed', () => {
    const cart = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'remove',
      productId: 'p-1',
    });

    expect(cart).toBe(EMPTY_CART);
  });

  it('rejects a rupiah discount above the subtotal and keeps the previous one', () => {
    const cart = { ...cartWith({ product: product(), quantity: 1 }), discount: null };

    expect(
      cartReducer(cart, { type: 'setDiscount', discount: { type: 'amount', value: 18_001 } }),
    ).toBe(cart);
  });

  it('drops a rupiah discount that no longer fits after a line is removed', () => {
    const cart: Cart = {
      ...cartWith({ product: product(), quantity: 1 }, { product: croissant, quantity: 1 }),
      discount: { type: 'amount', value: 30_000 },
    };

    expect(cartReducer(cart, { type: 'remove', productId: croissant.id }).discount).toBeNull();
  });
});

describe('maxQuantityFor', () => {
  it.each([
    [null, 99],
    [3, 3],
    [500, 99],
    [0, 0],
  ])('stock %s allows up to %i', (stockOnHand, expected) => {
    expect(maxQuantityFor(stockOnHand)).toBe(expected);
  });
});

describe('reconcileCart (flows 7a, 7c)', () => {
  it('leaves an up-to-date cart unchanged', () => {
    const cart = cartWith({ product: product(), quantity: 2 });

    expect(reconcileCart(cart, { products: [product()], activePromos: [] })).toEqual({
      cart,
      changes: [],
    });
  });

  it('removes a line whose product is gone and lists it', () => {
    const cart = cartWith({ product: product(), quantity: 1 }, { product: croissant, quantity: 1 });

    const result = reconcileCart(cart, { products: [product()], activePromos: [] });

    expect(result.changes).toEqual([
      { kind: 'removed', productId: croissant.id, name: 'Croissant Mentega' },
    ]);
    expect(result.cart.lines).toHaveLength(1);
  });

  it('takes the current price and lists the change', () => {
    const cart = cartWith({ product: product(), quantity: 1 });

    const result = reconcileCart(cart, {
      products: [product({ priceAmount: 19_000 })],
      activePromos: [],
    });

    expect(result.changes).toEqual([
      { kind: 'price_changed', productId: 'p-1', name: 'Es Kopi Susu', from: 18_000, to: 19_000 },
    ]);
    expect(result.cart.lines[0].unitPriceAmount).toBe(19_000);
  });

  it('reduces a quantity to the stock now available', () => {
    const cart = cartWith({ product: croissant, quantity: 3 });

    const result = reconcileCart(cart, {
      products: [{ ...croissant, stockOnHand: 1 }],
      activePromos: [],
    });

    expect(result.changes).toEqual([
      { kind: 'quantity_reduced', productId: croissant.id, name: croissant.name, from: 3, to: 1 },
    ]);
    expect(result.cart.lines[0].quantity).toBe(1);
  });

  it('removes a line whose product is now out of stock', () => {
    const cart = cartWith({ product: croissant, quantity: 1 });

    expect(
      reconcileCart(cart, { products: [{ ...croissant, stockOnHand: 0 }], activePromos: [] }).cart,
    ).toBe(EMPTY_CART);
  });

  it('keeps the sale id so a retry stays idempotent', () => {
    const cart = cartWith({ product: product(), quantity: 1 });

    expect(
      reconcileCart(cart, { products: [product({ priceAmount: 1_000 })], activePromos: [] }).cart
        .saleId,
    ).toBe('sale-1');
  });
});

/**
 * FR-7 in the order itself: the reducer is what keeps "one reduction, never both" true, so no
 * screen can assemble an order the server would have to refuse.
 */
describe('the one reduction slot (FR-7, FR-56)', () => {
  const PROMO = '6b0a5c1e-0000-4000-8000-000000000001';

  it('holds a promo on its own', () => {
    const cart = cartWith({ product: product(), quantity: 1 });

    const next = cartReducer(cart, { type: 'setPromo', promoId: PROMO });

    expect(next.promoId).toBe(PROMO);
    expect(next.discount).toBeNull();
  });

  it('drops the discount when a promo is applied', () => {
    const withDiscount = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setDiscount',
      discount: { type: 'percent', value: 10 },
    });

    const next = cartReducer(withDiscount, { type: 'setPromo', promoId: PROMO });

    expect(next.promoId).toBe(PROMO);
    expect(next.discount).toBeNull();
  });

  it('drops the promo when a discount is applied', () => {
    const withPromo = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setPromo',
      promoId: PROMO,
    });

    const next = cartReducer(withPromo, {
      type: 'setDiscount',
      discount: { type: 'percent', value: 10 },
    });

    expect(next.discount).toEqual({ type: 'percent', value: 10 });
    expect(next.promoId).toBeNull();
  });

  it('leaves the order with neither when the promo is removed', () => {
    const withPromo = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setPromo',
      promoId: PROMO,
    });

    const next = cartReducer(withPromo, { type: 'setPromo', promoId: null });

    expect(next.promoId).toBeNull();
    expect(next.discount).toBeNull();
  });

  it('refuses a stored order that holds both, whichever way it was written', () => {
    const both = {
      ...cartWith({ product: product(), quantity: 1 }),
      discount: { type: 'percent' as const, value: 10 },
      promoId: PROMO,
    };

    expect(cartReducer(both, { type: 'replace', cart: both }).promoId).toBeNull();
  });

  it('keeps the promo while the branch catalogue still offers it', () => {
    const cart = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setPromo',
      promoId: PROMO,
    });

    const result = reconcileCart(cart, {
      products: [product()],
      activePromos: [{ id: PROMO }],
    });

    expect(result.cart.promoId).toBe(PROMO);
    expect(result.changes).toEqual([]);
  });

  it('drops a promo the branch no longer offers and lists the change (FR-56)', () => {
    const cart = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setPromo',
      promoId: PROMO,
    });

    const result = reconcileCart(cart, { products: [product()], activePromos: [] });

    expect(result.cart.promoId).toBeNull();
    expect(result.changes).toEqual([{ kind: 'promo_removed' }]);
  });

  it('clears the promo with the order', () => {
    const cart = cartReducer(cartWith({ product: product(), quantity: 1 }), {
      type: 'setPromo',
      promoId: PROMO,
    });

    expect(cartReducer(cart, { type: 'clear' }).promoId).toBeNull();
  });
});

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { newId } from '@/domain/ids';
import { getCatalog } from '@/features/checkout/queries';
import {
  BRANCH_A,
  countRows,
  ownerActor,
  productBySku,
  setupTestDatabase,
  type TestDatabase,
} from '@/test/helpers';
import { getProduct, listProductsAndCategories } from './queries';
import { createProductRequestSchema, updateProductRequestSchema } from './schema';
import {
  createCategory,
  createProduct,
  deleteCategory,
  MAX_CATEGORIES,
  MAX_PRODUCTS,
  renameCategory,
  updateProduct,
} from './service';

let database: TestDatabase;

const categoryId = (name = 'Kopi') =>
  (getSqlite().prepare('SELECT id FROM categories WHERE name = ?').get(name) as { id: string }).id;

const product = (overrides: Record<string, unknown> = {}) => ({
  name: 'Kopi Uji',
  sku: `UJI-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
  categoryId: categoryId(),
  priceAmount: 18_000,
  hppAmount: 7_000,
  trackStock: false,
  lowStockThreshold: null,
  isActive: true,
  ...overrides,
});

const create = (overrides: Record<string, unknown> = {}) =>
  createProduct(product(overrides) as never, ownerActor(), database.clock);

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(async () => {
  await database.reset();
});

afterAll(() => {
  database.cleanup();
});

describe('products with HPP (FR-21, FR-42)', () => {
  it('stores the price and the HPP, and starts an untracked product with no balance', () => {
    const stored = create();

    expect(stored).toMatchObject({
      priceAmount: 18_000,
      hppAmount: 7_000,
      hppSource: 'manual',
      currency: 'IDR',
      trackStock: false,
      stockTotal: null,
    });
    expect(countRows('product_stock', 'product_id = ?', stored.id)).toBe(0);
  });

  it('gives a tracked product a zero balance at every branch', () => {
    const stored = create({ trackStock: true, lowStockThreshold: 4 });

    expect(stored.stockTotal).toBe(0);
    expect(countRows('product_stock', 'product_id = ?', stored.id)).toBe(4);
  });

  it('reports the total across branches on the owner list', () => {
    const list = listProductsAndCategories();
    const croissant = list.products.find((row) => row.sku === 'RTI-001');
    const fromDatabase = getSqlite()
      .prepare(
        'SELECT COALESCE(SUM(quantity_on_hand), 0) AS total FROM product_stock WHERE product_id = ?',
      )
      .get(productBySku('RTI-001').id) as { total: number };

    expect(croissant?.stockTotal).toBe(fromDatabase.total);
    expect(list.limits).toEqual({ maxProducts: MAX_PRODUCTS, maxCategories: MAX_CATEGORIES });
  });

  it('accepts an HPP above the selling price and records it (F-6)', () => {
    const stored = create({ priceAmount: 5_000, hppAmount: 9_000 });

    expect(stored.hppAmount).toBe(9_000);
  });

  it('refuses a duplicate SKU and an unknown category', () => {
    expect(() => create({ sku: 'KOP-001' })).toThrow(
      expect.objectContaining({ fields: { sku: 'sku_taken' } }),
    );
    expect(() => create({ categoryId: newId() })).toThrow(
      expect.objectContaining({ fields: { categoryId: 'not_found' } }),
    );
  });

  it('uppercases a SKU typed in lower case before it is stored', () => {
    const parsed = createProductRequestSchema.parse(product({ sku: 'uji-kecil' }));

    expect(parsed.sku).toBe('UJI-KECIL');
  });

  it('requires a threshold for a tracked product and refuses one for an untracked product', () => {
    expect(() => create({ trackStock: true, lowStockThreshold: null })).toThrow(
      expect.objectContaining({ fields: { lowStockThreshold: 'required' } }),
    );
    expect(() => create({ trackStock: false, lowStockThreshold: 3 })).toThrow(
      expect.objectContaining({ fields: { lowStockThreshold: 'not_applicable' } }),
    );
  });

  it('refuses to pass the cap of 200 products (FR-34)', () => {
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'products'")
      .run();

    expect(() => create()).toThrow(expect.objectContaining({ code: 'products_cap_reached' }));
  });

  it('logs the creation and the edit with branch_id NULL (FR-61)', () => {
    const stored = create();
    updateProduct(stored.id, { priceAmount: 19_000 }, ownerActor(), database.clock);

    expect(
      countRows(
        'activity_log',
        "action = 'product_created' AND branch_id IS NULL AND record_id = ?",
        stored.id,
      ),
    ).toBe(1);
    expect(
      countRows(
        'activity_log',
        "action = 'product_updated' AND branch_id IS NULL AND record_id = ?",
        stored.id,
      ),
    ).toBe(1);
  });
});

describe('editing a product (FR-21, FR-42)', () => {
  it('changes the price and the HPP for the next sale only', () => {
    const espresso = productBySku('KOP-001');

    const updated = updateProduct(
      espresso.id,
      { priceAmount: 21_000, hppAmount: 8_000 },
      ownerActor(),
      database.clock,
    );

    expect(updated).toMatchObject({ priceAmount: 21_000, hppAmount: 8_000 });
    const oldLine = getSqlite()
      .prepare('SELECT unit_price_amount, hpp_amount FROM sale_items WHERE product_id = ? LIMIT 1')
      .get(espresso.id) as { unit_price_amount: number; hpp_amount: number };
    expect(oldLine.unit_price_amount).not.toBe(21_000);
    expect(oldLine.hpp_amount).not.toBe(8_000);
  });

  it('takes a deactivated product out of the checkout catalogue and leaves it in history', () => {
    const espresso = productBySku('KOP-001');

    updateProduct(espresso.id, { isActive: false }, ownerActor(), database.clock);

    const catalogue = getCatalog(BRANCH_A.id, database.clock);
    expect(catalogue.products.some((row) => row.id === espresso.id)).toBe(false);
    expect(countRows('sale_items', 'product_id = ?', espresso.id)).toBeGreaterThan(0);
  });

  it('refuses to change trackStock: the schema has no such field (FR-21)', () => {
    const result = updateProductRequestSchema.safeParse({ trackStock: false });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].code).toBe('unrecognized_keys');
  });

  it('answers not_found for an unknown product', () => {
    expect(() => updateProduct(newId(), { priceAmount: 1 }, ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
    expect(() => getProduct(newId())).toThrow(expect.objectContaining({ code: 'not_found' }));
  });
});

describe('categories (FR-22)', () => {
  it('creates one with the next sort order', () => {
    const created = createCategory({ name: 'Minuman Uji' }, ownerActor(), database.clock);

    expect(created.name).toBe('Minuman Uji');
    expect(created.sortOrder).toBeGreaterThan(0);
  });

  it('refuses a duplicate name, ignoring case', () => {
    expect(() => createCategory({ name: 'kopi' }, ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ fields: { name: 'name_taken' } }),
    );
  });

  it('renames one and refuses a name another category holds', () => {
    const renamed = renameCategory(
      categoryId('Teh'),
      { name: 'Teh & Herbal' },
      ownerActor(),
      database.clock,
    );

    expect(renamed.name).toBe('Teh & Herbal');
    expect(() =>
      renameCategory(categoryId('Kopi'), { name: 'Teh & Herbal' }, ownerActor(), database.clock),
    ).toThrow(expect.objectContaining({ fields: { name: 'name_taken' } }));
  });

  it('deletes an empty category and refuses one with products (409)', () => {
    const empty = categoryId('Menu Musiman');

    deleteCategory(empty, ownerActor(), database.clock);

    expect(countRows('categories', 'id = ?', empty)).toBe(0);
    expect(() => deleteCategory(categoryId('Kopi'), ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ code: 'category_not_empty' }),
    );
  });

  it('refuses to pass the cap of 30 categories (FR-34)', () => {
    getSqlite()
      .prepare("UPDATE visitor_counters SET used_count = cap_count WHERE area = 'categories'")
      .run();

    expect(() => createCategory({ name: 'Terlalu Banyak' }, ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ code: 'categories_cap_reached' }),
    );
  });

  it('counts the products in each category', () => {
    const { categories } = listProductsAndCategories();

    const kopi = categories.find((row) => row.name === 'Kopi');
    const empty = categories.find((row) => row.name === 'Menu Musiman');
    expect(kopi?.productCount).toBe(countRows('products', 'category_id = ?', categoryId('Kopi')));
    expect(empty?.productCount).toBe(0);
  });
});

import 'server-only';
import { and, asc, count, eq, sql } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import {
  branches,
  categories,
  CENTRAL_STOCK_LOCATION,
  productStock,
  products,
  recipeComponents,
  supplyItems,
  supplyStock,
} from '@/db/schema';
import type { SupplyUnit } from '@/domain/supply';
import type { Category, CategoryWithCount, Product, SupplyItem } from './schema';

/**
 * `features/catalog` is one of the two modules allowed to select `products.hpp_amount`
 * (architecture 4 rule 7); every route it serves with that column is owner-only.
 */
const productColumns = {
  id: products.id,
  sku: products.sku,
  name: products.name,
  categoryId: products.categoryId,
  categoryName: categories.name,
  priceAmount: products.priceAmount,
  hppAmount: products.hppAmount,
  hppSource: products.hppSource,
  trackStock: products.trackStock,
  lowStockThreshold: products.lowStockThreshold,
  isActive: products.isActive,
  stockTotal: sql<number>`(SELECT COALESCE(SUM(quantity_on_hand), 0) FROM product_stock
                            WHERE product_stock.product_id = products.id)`,
};

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  priceAmount: number;
  hppAmount: number;
  hppSource: 'manual' | 'recipe';
  trackStock: boolean;
  lowStockThreshold: number | null;
  isActive: boolean;
  stockTotal: number;
};

/** The explicit output shape: internal columns such as timestamps never leave here. */
function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    priceAmount: row.priceAmount,
    hppAmount: row.hppAmount,
    hppSource: row.hppSource,
    currency: 'IDR',
    trackStock: row.trackStock,
    stockTotal: row.trackStock ? row.stockTotal : null,
    lowStockThreshold: row.lowStockThreshold,
    isActive: row.isActive,
  };
}

export function findProduct(executor: Executor, productId: string): Product | null {
  const row = executor
    .select(productColumns)
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(products.id, productId))
    .get();
  return row ? toProduct(row) : null;
}

export function findProductIdBySku(executor: Executor, sku: string): string | null {
  const row = executor
    .select({ id: products.id })
    .from(products)
    .where(eq(products.sku, sku))
    .get();
  return row?.id ?? null;
}

export function listProducts(executor: Executor): Product[] {
  return executor
    .select(productColumns)
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .orderBy(sql`${products.name} COLLATE NOCASE`, asc(products.id))
    .all()
    .map(toProduct);
}

export function countProducts(executor: Executor): number {
  return executor.select({ total: count() }).from(products).get()?.total ?? 0;
}

export type NewProduct = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  priceAmount: number;
  hppAmount: number;
  trackStock: boolean;
  lowStockThreshold: number | null;
  isActive: boolean;
};

/**
 * A new tracked product starts at 0 at every branch: the balance row is created here, in the
 * creating transaction, so the guarded decrement is a plain conditional UPDATE and never has
 * to invent a row (`docs/database.md`, "Rules not in the DDL", rule 1).
 */
export function insertProduct(tx: Executor, product: NewProduct, now: Date): void {
  tx.insert(products)
    .values({
      ...product,
      hppSource: 'manual',
      currency: 'IDR',
      createdAt: now,
      updatedAt: now,
    })
    .run();
  if (!product.trackStock) {
    return;
  }
  const branchRows = tx.select({ id: branches.id }).from(branches).all();
  if (branchRows.length > 0) {
    tx.insert(productStock)
      .values(
        branchRows.map((branch) => ({
          branchId: branch.id,
          productId: product.id,
          quantityOnHand: 0,
          updatedAt: now,
        })),
      )
      .run();
  }
}

export type ProductChanges = Partial<
  Pick<
    NewProduct,
    'sku' | 'name' | 'categoryId' | 'priceAmount' | 'hppAmount' | 'lowStockThreshold' | 'isActive'
  >
>;

export function updateProductRow(
  tx: Executor,
  productId: string,
  changes: ProductChanges,
  now: Date,
): void {
  tx.update(products)
    .set({ ...changes, updatedAt: now })
    .where(eq(products.id, productId))
    .run();
}

export function findCategory(executor: Executor, categoryId: string): Category | null {
  const row = executor
    .select({ id: categories.id, name: categories.name, sortOrder: categories.sortOrder })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .get();
  return row ?? null;
}

/** Category names are unique ignoring ASCII case, matching the unique index. */
export function findCategoryIdByName(executor: Executor, name: string): string | null {
  const row = executor
    .select({ id: categories.id })
    .from(categories)
    .where(sql`${categories.name} = ${name} COLLATE NOCASE`)
    .get();
  return row?.id ?? null;
}

export function listCategoriesWithCounts(executor: Executor): CategoryWithCount[] {
  return executor
    .select({
      id: categories.id,
      name: categories.name,
      sortOrder: categories.sortOrder,
      productCount: sql<number>`(SELECT COUNT(*) FROM products WHERE products.category_id = categories.id)`,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .all();
}

export function countCategories(executor: Executor): number {
  return executor.select({ total: count() }).from(categories).get()?.total ?? 0;
}

export function countProductsInCategory(executor: Executor, categoryId: string): number {
  return (
    executor
      .select({ total: count() })
      .from(products)
      .where(eq(products.categoryId, categoryId))
      .get()?.total ?? 0
  );
}

export function insertCategory(
  tx: Executor,
  category: { id: string; name: string },
  now: Date,
): Category {
  return tx
    .insert(categories)
    .values({
      id: category.id,
      name: category.name,
      sortOrder: sql`(SELECT COALESCE(MAX(sort_order), 0) + 1 FROM categories)`,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: categories.id, name: categories.name, sortOrder: categories.sortOrder })
    .get();
}

export function renameCategoryRow(tx: Executor, categoryId: string, name: string, now: Date): void {
  tx.update(categories).set({ name, updatedAt: now }).where(eq(categories.id, categoryId)).run();
}

export function deleteCategoryRow(tx: Executor, categoryId: string): void {
  tx.delete(categories).where(eq(categories.id, categoryId)).run();
}

/* -------------------------------------------------------------------------- */
/* Supply items and recipes                                                   */
/* -------------------------------------------------------------------------- */

/** The item with its cost: `features/catalog` is allowed to name that column (rule 7). */
const supplyItemColumns = {
  id: supplyItems.id,
  name: supplyItems.name,
  unit: supplyItems.unit,
  costPerUnitAmount: supplyItems.costPerUnitAmount,
  lowStockThreshold: supplyItems.lowStockThreshold,
  isActive: supplyItems.isActive,
  recipeCount: sql<number>`(SELECT COUNT(*) FROM recipe_components
                             WHERE recipe_components.supply_item_id = supply_items.id)`,
};

type SupplyItemRow = {
  id: string;
  name: string;
  unit: SupplyUnit;
  costPerUnitAmount: number;
  lowStockThreshold: number;
  isActive: boolean;
  recipeCount: number;
};

function toSupplyItem(row: SupplyItemRow): SupplyItem {
  return { ...row, currency: 'IDR' };
}

export function listSupplyItems(executor: Executor): SupplyItem[] {
  return executor
    .select(supplyItemColumns)
    .from(supplyItems)
    .orderBy(sql`${supplyItems.name} COLLATE NOCASE`, asc(supplyItems.id))
    .all()
    .map(toSupplyItem);
}

export function findSupplyItem(executor: Executor, supplyItemId: string): SupplyItem | null {
  const row = executor
    .select(supplyItemColumns)
    .from(supplyItems)
    .where(eq(supplyItems.id, supplyItemId))
    .get();
  return row ? toSupplyItem(row) : null;
}

/** Supply item names are unique ignoring ASCII case, matching the unique index. */
export function findSupplyItemIdByName(executor: Executor, name: string): string | null {
  const row = executor
    .select({ id: supplyItems.id })
    .from(supplyItems)
    .where(sql`${supplyItems.name} = ${name} COLLATE NOCASE`)
    .get();
  return row?.id ?? null;
}

export function countSupplyItems(executor: Executor): number {
  return executor.select({ total: count() }).from(supplyItems).get()?.total ?? 0;
}

export type NewSupplyItem = {
  id: string;
  name: string;
  unit: SupplyUnit;
  costPerUnitAmount: number;
  lowStockThreshold: number;
  isActive: boolean;
};

/**
 * A new item starts at 0 at the central store and at every branch: the balance rows are
 * created here, in the creating transaction, so the guarded supply decrement is a plain
 * conditional UPDATE and never has to invent a row (`docs/database.md`, rule 1). It is the
 * same thing `insertBranch` does from the other side.
 */
export function insertSupplyItem(tx: Executor, item: NewSupplyItem, now: Date): void {
  tx.insert(supplyItems)
    .values({ ...item, currency: 'IDR', createdAt: now, updatedAt: now })
    .run();
  const branchRows = tx.select({ id: branches.id }).from(branches).all();
  tx.insert(supplyStock)
    .values([
      {
        stockLocation: CENTRAL_STOCK_LOCATION,
        supplyItemId: item.id,
        branchId: null,
        quantityOnHand: 0,
        updatedAt: now,
      },
      ...branchRows.map((branch) => ({
        stockLocation: branch.id,
        supplyItemId: item.id,
        branchId: branch.id,
        quantityOnHand: 0,
        updatedAt: now,
      })),
    ])
    .run();
}

export type SupplyItemChanges = Partial<Omit<NewSupplyItem, 'id'>>;

export function updateSupplyItemRow(
  tx: Executor,
  supplyItemId: string,
  changes: SupplyItemChanges,
  now: Date,
): void {
  tx.update(supplyItems)
    .set({ ...changes, updatedAt: now })
    .where(eq(supplyItems.id, supplyItemId))
    .run();
}

export type RecipeComponentRow = {
  supplyItemId: string;
  name: string;
  unit: SupplyUnit;
  quantityPerUnit: number;
  costPerUnitAmount: number;
};

/** One product's recipe, in item-name order, with each component's current unit cost. */
export function listRecipeComponents(executor: Executor, productId: string): RecipeComponentRow[] {
  return executor
    .select({
      supplyItemId: recipeComponents.supplyItemId,
      name: supplyItems.name,
      unit: supplyItems.unit,
      quantityPerUnit: recipeComponents.quantityPerUnit,
      costPerUnitAmount: supplyItems.costPerUnitAmount,
    })
    .from(recipeComponents)
    .innerJoin(supplyItems, eq(supplyItems.id, recipeComponents.supplyItemId))
    .where(eq(recipeComponents.productId, productId))
    .orderBy(sql`${supplyItems.name} COLLATE NOCASE`, asc(recipeComponents.supplyItemId))
    .all();
}

/**
 * Replaces one product's components as a set. `recipe_components` is one of the eight tables
 * with no `*_no_delete` trigger precisely because a recipe is rewritten this way
 * (`docs/database.md`, "Triggers").
 */
export function replaceRecipeComponents(
  tx: Executor,
  productId: string,
  components: { supplyItemId: string; quantityPerUnit: number }[],
  now: Date,
): void {
  tx.delete(recipeComponents).where(eq(recipeComponents.productId, productId)).run();
  if (components.length === 0) {
    return;
  }
  tx.insert(recipeComponents)
    .values(
      components.map((component) => ({
        productId,
        supplyItemId: component.supplyItemId,
        quantityPerUnit: component.quantityPerUnit,
        createdAt: now,
        updatedAt: now,
      })),
    )
    .run();
}

export function setProductHpp(
  tx: Executor,
  productId: string,
  hppAmount: number,
  hppSource: 'manual' | 'recipe',
  now: Date,
): void {
  tx.update(products)
    .set({ hppAmount, hppSource, updatedAt: now })
    .where(eq(products.id, productId))
    .run();
}

/**
 * Every product whose HPP is derived from a recipe that contains this item: the products
 * whose cost has to be rewritten when the item's cost changes (`docs/database.md`, rule 2).
 */
export function listRecipeProductsUsing(
  executor: Executor,
  supplyItemId: string,
): { id: string; name: string }[] {
  return executor
    .select({ id: products.id, name: products.name })
    .from(products)
    .innerJoin(recipeComponents, eq(recipeComponents.productId, products.id))
    .where(and(eq(recipeComponents.supplyItemId, supplyItemId), eq(products.hppSource, 'recipe')))
    .orderBy(sql`${products.name} COLLATE NOCASE`, asc(products.id))
    .all();
}

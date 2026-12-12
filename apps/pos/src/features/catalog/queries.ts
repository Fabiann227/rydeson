import 'server-only';
import { readTransaction } from '@/db/client';
import { recipeHpp } from '@/domain/cost';
import { DomainError } from '@/domain/errors';
import {
  findProduct,
  findSupplyItem,
  listCategoriesWithCounts,
  listProducts,
  listRecipeComponents,
  listSupplyItems,
} from './repository';
import type {
  CategoryWithCount,
  Product,
  ProductsAndCategories,
  RecipeView,
  SupplyItem,
  SupplyItemList,
} from './schema';
import { MAX_CATEGORIES, MAX_PRODUCTS, MAX_SUPPLY_ITEMS } from './service';

/**
 * Every product (active or not) with its HPP and its total stock across branches, and every
 * category with its product count. Owner only: the shape carries a cost field.
 */
export function listProductsAndCategories(): ProductsAndCategories {
  return readTransaction((tx) => ({
    products: listProducts(tx),
    categories: listCategoriesWithCounts(tx),
    limits: { maxProducts: MAX_PRODUCTS, maxCategories: MAX_CATEGORIES },
  }));
}

/** One product for the edit form, with the categories it can be moved to. */
export function getProduct(productId: string): {
  product: Product;
  categories: CategoryWithCount[];
} {
  return readTransaction((tx) => {
    const product = findProduct(tx, productId);
    if (!product) {
      throw new DomainError('not_found');
    }
    return { product, categories: listCategoriesWithCounts(tx) };
  });
}

/** FR-45: every ingredient and packaging item with its cost. Owner only. */
export function listSupplyItemsWithLimits(): SupplyItemList {
  return readTransaction((tx) => ({
    items: listSupplyItems(tx),
    limits: { maxSupplyItems: MAX_SUPPLY_ITEMS },
  }));
}

/** One item for the edit form. Its balances come from `features/supply` (ADR 0008). */
export function getSupplyItem(supplyItemId: string): SupplyItem {
  const item = readTransaction((tx) => findSupplyItem(tx, supplyItemId));
  if (!item) {
    throw new DomainError('not_found');
  }
  return item;
}

/**
 * FR-43: one product's recipe, the derived HPP, which source is in force, and the items the
 * owner may add. Owner only: every figure here is a cost.
 */
export function getRecipe(productId: string): RecipeView {
  return readTransaction((tx) => {
    const product = findProduct(tx, productId);
    if (!product) {
      throw new DomainError('not_found');
    }
    const rows = listRecipeComponents(tx, productId);
    const derivedHppAmount = recipeHpp(rows);
    return {
      product: {
        id: product.id,
        sku: product.sku,
        name: product.name,
        priceAmount: product.priceAmount,
        hppAmount: product.hppAmount,
        hppSource: product.hppSource,
        trackStock: product.trackStock,
      },
      components: rows.map((row) => ({
        ...row,
        lineCostAmount: row.quantityPerUnit * row.costPerUnitAmount,
      })),
      derivedHppAmount,
      items: listSupplyItems(tx).filter((item) => item.isActive),
      isStale: product.hppSource === 'recipe' && product.hppAmount !== derivedHppAmount,
    };
  });
}

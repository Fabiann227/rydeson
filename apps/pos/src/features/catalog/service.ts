import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError, validationError } from '@/domain/errors';
import { recipeHpp } from '@/domain/cost';
import { newId } from '@/domain/ids';
import { appendActivity } from '@/features/activity/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import {
  countCategories,
  countProducts,
  countProductsInCategory,
  countSupplyItems,
  deleteCategoryRow,
  findCategory,
  findCategoryIdByName,
  findProduct,
  findProductIdBySku,
  findSupplyItem,
  findSupplyItemIdByName,
  insertCategory,
  insertProduct,
  insertSupplyItem,
  listRecipeComponents,
  listRecipeProductsUsing,
  renameCategoryRow,
  replaceRecipeComponents,
  setProductHpp,
  updateProductRow,
  updateSupplyItemRow,
} from './repository';
import type {
  Category,
  CategoryRequest,
  CreateProductRequest,
  CreateSupplyItemRequest,
  Product,
  RecipeRequest,
  RecipeResponse,
  SupplyItem,
  UpdateProductRequest,
  UpdateSupplyItemRequest,
} from './schema';

/** FR-34: totals between two resets, the seeded rows included. */
export const MAX_PRODUCTS = 200;
export const MAX_CATEGORIES = 30;

/** A threshold belongs to tracked products only (FR-21). */
function thresholdProblem(trackStock: boolean, threshold: number | null): string | null {
  if (trackStock && threshold === null) {
    return 'required';
  }
  if (!trackStock && threshold !== null) {
    return 'not_applicable';
  }
  return null;
}

function collectProductProblems(
  tx: Executor,
  candidate: { sku?: string; categoryId?: string },
  ownProductId: string | null,
): Record<string, string> {
  const fields: Record<string, string> = {};
  if (candidate.sku !== undefined) {
    const holder = findProductIdBySku(tx, candidate.sku);
    if (holder !== null && holder !== ownProductId) {
      fields.sku = 'sku_taken';
    }
  }
  if (candidate.categoryId !== undefined && !findCategory(tx, candidate.categoryId)) {
    fields.categoryId = 'not_found';
  }
  return fields;
}

function throwIfAny(fields: Record<string, string>): void {
  if (Object.keys(fields).length > 0) {
    throw validationError(fields);
  }
}

function readBack(tx: Executor, productId: string): Product {
  const product = findProduct(tx, productId);
  if (!product) {
    throw new Error('The product that was just written could not be read back');
  }
  return product;
}

/**
 * FR-21, FR-42. Price and HPP are the same at every branch (PRD assumption 1); only stock and
 * the tax setting are per branch. HPP above the selling price is accepted and recorded: the
 * screen warns, the server does not refuse (F-6).
 */
export function createProduct(input: CreateProductRequest, actor: Actor, clock: Clock): Product {
  return writeTransaction((tx) => {
    const now = clock.now();
    consumeCap(tx, 'products', now, countProducts(tx));
    const fields = collectProductProblems(tx, input, null);
    const threshold = thresholdProblem(input.trackStock, input.lowStockThreshold);
    if (threshold) {
      fields.lowStockThreshold = threshold;
    }
    throwIfAny(fields);

    const id = newId();
    insertProduct(tx, { id, ...input }, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'product_created',
      recordKind: 'product',
      recordId: id,
      now,
    });
    return readBack(tx, id);
  });
}

/** FR-21, FR-42: a price or HPP change applies to the next sale and moves no stored figure. */
export function updateProduct(
  productId: string,
  input: UpdateProductRequest,
  actor: Actor,
  clock: Clock,
): Product {
  return writeTransaction((tx) => {
    const current = findProduct(tx, productId);
    if (!current) {
      throw new DomainError('not_found');
    }
    const fields = collectProductProblems(tx, input, productId);
    if (input.lowStockThreshold !== undefined) {
      const threshold = thresholdProblem(current.trackStock, input.lowStockThreshold);
      if (threshold) {
        fields.lowStockThreshold = threshold;
      }
    }
    throwIfAny(fields);

    const now = clock.now();
    updateProductRow(tx, productId, input, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'product_updated',
      recordKind: 'product',
      recordId: productId,
      now,
    });
    return readBack(tx, productId);
  });
}

export function createCategory(input: CategoryRequest, actor: Actor, clock: Clock): Category {
  return writeTransaction((tx) => {
    const now = clock.now();
    consumeCap(tx, 'categories', now, countCategories(tx));
    if (findCategoryIdByName(tx, input.name) !== null) {
      throw validationError({ name: 'name_taken' });
    }
    const category = insertCategory(tx, { id: newId(), name: input.name }, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'category_created',
      recordKind: 'category',
      recordId: category.id,
      now,
    });
    return category;
  });
}

export function renameCategory(
  categoryId: string,
  input: CategoryRequest,
  actor: Actor,
  clock: Clock,
): Category {
  return writeTransaction((tx) => {
    const current = findCategory(tx, categoryId);
    if (!current) {
      throw new DomainError('not_found');
    }
    const holder = findCategoryIdByName(tx, input.name);
    if (holder !== null && holder !== categoryId) {
      throw validationError({ name: 'name_taken' });
    }
    const now = clock.now();
    renameCategoryRow(tx, categoryId, input.name, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'category_renamed',
      recordKind: 'category',
      recordId: categoryId,
      now,
    });
    return { ...current, name: input.name };
  });
}

/** FR-22: only an empty category can be deleted. */
export function deleteCategory(categoryId: string, actor: Actor, clock: Clock): void {
  writeTransaction((tx) => {
    if (!findCategory(tx, categoryId)) {
      throw new DomainError('not_found');
    }
    if (countProductsInCategory(tx, categoryId) > 0) {
      throw new DomainError('category_not_empty');
    }
    const now = clock.now();
    // Logged before the delete: `activity_log.record_id` is plain text, not a foreign key.
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'category_deleted',
      recordKind: 'category',
      recordId: categoryId,
      now,
    });
    deleteCategoryRow(tx, categoryId);
  });
}

/* -------------------------------------------------------------------------- */
/* Supply items (FR-45) and recipes (FR-43)                                   */
/* -------------------------------------------------------------------------- */

/** FR-34 and architecture 10.3: a total between two resets, the seeded items included. */
export const MAX_SUPPLY_ITEMS = 100;

function readSupplyItem(tx: Executor, supplyItemId: string): SupplyItem {
  const item = findSupplyItem(tx, supplyItemId);
  if (!item) {
    throw new Error('The supply item that was just written could not be read back');
  }
  return item;
}

/** FR-43: round(sum of component quantity × component cost), from the stored components. */
function derivedHpp(tx: Executor, productId: string): number {
  return recipeHpp(listRecipeComponents(tx, productId));
}

/** FR-45. The item is held centrally and at every branch from the moment it exists. */
export function createSupplyItem(
  input: CreateSupplyItemRequest,
  actor: Actor,
  clock: Clock,
): { item: SupplyItem; replayed: boolean } {
  return writeTransaction((tx) => {
    const now = clock.now();
    // The client's id is the record's id, so a resend after a lost answer creates one item.
    if (findSupplyItem(tx, input.id)) {
      return { item: readSupplyItem(tx, input.id), replayed: true };
    }
    consumeCap(tx, 'supply_items', now, countSupplyItems(tx));
    if (findSupplyItemIdByName(tx, input.name) !== null) {
      throw validationError({ name: 'name_taken' });
    }
    insertSupplyItem(tx, input, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'supply_item_created',
      recordKind: 'supply_item',
      recordId: input.id,
      now,
    });
    return { item: readSupplyItem(tx, input.id), replayed: false };
  });
}

/**
 * The rewrite-on-cost-change rule (`docs/database.md`, "Rules not in the DDL", rule 2). A
 * change to `cost_per_unit_amount` recomputes `products.hpp_amount` for every product whose
 * `hpp_source = 'recipe'` and whose recipe holds this item, in the same transaction, and logs
 * one entry per rewritten product. Stored sales never move: each carries its own cost
 * snapshot (FR-42).
 */
export function updateSupplyItem(
  supplyItemId: string,
  input: UpdateSupplyItemRequest,
  actor: Actor,
  clock: Clock,
): { item: SupplyItem; rewrittenProductCount: number } {
  return writeTransaction((tx) => {
    const current = findSupplyItem(tx, supplyItemId);
    if (!current) {
      throw new DomainError('not_found');
    }
    if (input.name !== undefined) {
      const holder = findSupplyItemIdByName(tx, input.name);
      if (holder !== null && holder !== supplyItemId) {
        throw validationError({ name: 'name_taken' });
      }
    }
    const now = clock.now();
    updateSupplyItemRow(tx, supplyItemId, input, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'supply_item_updated',
      recordKind: 'supply_item',
      recordId: supplyItemId,
      now,
    });

    const costChanged =
      input.costPerUnitAmount !== undefined &&
      input.costPerUnitAmount !== current.costPerUnitAmount;
    if (!costChanged) {
      return { item: readSupplyItem(tx, supplyItemId), rewrittenProductCount: 0 };
    }
    const affected = listRecipeProductsUsing(tx, supplyItemId);
    for (const product of affected) {
      setProductHpp(tx, product.id, derivedHpp(tx, product.id), 'recipe', now);
      appendActivity(tx, {
        actorUserId: actor.userId,
        actorRole: actor.role,
        branchId: null,
        action: 'product_updated',
        recordKind: 'product',
        recordId: product.id,
        now,
      });
    }
    return { item: readSupplyItem(tx, supplyItemId), rewrittenProductCount: affected.length };
  });
}

/**
 * FR-43: replace a product's recipe and say which HPP is in force. With
 * `hppSource: 'recipe'` the product's cost becomes the derived figure at once and applies to
 * the next sale; with `manual` the components are kept and the entered cost stays.
 *
 * FR-44 is the absence of code here: nothing on this path touches supply stock.
 */
export function setRecipe(
  productId: string,
  input: RecipeRequest,
  actor: Actor,
  clock: Clock,
): RecipeResponse {
  return writeTransaction((tx) => {
    const product = findProduct(tx, productId);
    if (!product) {
      throw new DomainError('not_found');
    }
    const fields: Record<string, string> = {};
    const seen = new Set<string>();
    input.components.forEach((component, index) => {
      const field = `components.${index}.supplyItemId`;
      if (seen.has(component.supplyItemId)) {
        fields[field] = 'duplicate';
      }
      seen.add(component.supplyItemId);
      const item = findSupplyItem(tx, component.supplyItemId);
      if (!item) {
        fields[field] = 'not_found';
      } else if (!item.isActive) {
        fields[field] = 'item_inactive';
      }
    });
    if (input.hppSource === 'recipe' && input.components.length === 0) {
      fields.components = 'required';
    }
    throwIfAny(fields);

    const now = clock.now();
    replaceRecipeComponents(tx, productId, input.components, now);
    const derivedHppAmount = derivedHpp(tx, productId);
    const hppAmount = input.hppSource === 'recipe' ? derivedHppAmount : product.hppAmount;
    setProductHpp(tx, productId, hppAmount, input.hppSource, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'recipe_updated',
      recordKind: 'recipe',
      recordId: productId,
      now,
    });
    return {
      recipe: {
        productId,
        hppSource: input.hppSource,
        components: listRecipeComponents(tx, productId).map((component) => ({
          ...component,
          lineCostAmount: component.quantityPerUnit * component.costPerUnitAmount,
        })),
      },
      derivedHppAmount,
      hppAmount,
    };
  });
}

import { z } from 'zod';
import { isUuid } from '@/domain/ids';
import { MAX_PRICE_AMOUNT } from '@/domain/money';
import { MAX_LOW_STOCK_THRESHOLD, MAX_STOCK_ENTRY_QUANTITY } from '@/domain/stock';
import { SUPPLY_UNITS, type SupplyUnit } from '@/domain/supply';

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. Names are the only free text. */
const NAME_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]+$/u;
const SKU_CHARACTERS = /^[A-Z0-9-]+$/;

const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

const nameSchema = (maximumLength: number) =>
  z
    .string()
    .transform(collapseSpaces)
    .pipe(
      z
        .string()
        .min(2)
        .max(maximumLength)
        .refine((value) => NAME_CHARACTERS.test(value), 'invalid_characters'),
    );

const uuidSchema = z.string().refine(isUuid, 'invalid_format');

export const productNameSchema = nameSchema(60);
export const categoryNameSchema = nameSchema(30);

/** SKUs are stored uppercase; input in any case is accepted and uppercased first. */
export const skuSchema = z
  .string()
  .transform((value) => value.trim().toUpperCase())
  .pipe(
    z
      .string()
      .min(3)
      .max(20)
      .refine((value) => SKU_CHARACTERS.test(value), 'invalid_characters'),
  );

const priceSchema = z.int().min(0).max(MAX_PRICE_AMOUNT);
const thresholdSchema = z.int().min(0).max(MAX_LOW_STOCK_THRESHOLD).nullable();

export const createProductRequestSchema = z.strictObject({
  name: productNameSchema,
  sku: skuSchema,
  categoryId: uuidSchema,
  priceAmount: priceSchema,
  /** FR-42: the cost of one unit. Owner-only, on an owner-only route. */
  hppAmount: priceSchema,
  /** Fixed at creation (FR-21); a tracked product gets a balance row at every branch. */
  trackStock: z.boolean(),
  /** Required for tracked products, `null` otherwise. */
  lowStockThreshold: thresholdSchema,
  isActive: z.boolean(),
});
export type CreateProductRequest = z.infer<typeof createProductRequestSchema>;

/** `trackStock` is not accepted: a strict object rejects it as an unknown field. */
export const updateProductRequestSchema = z
  .strictObject({
    name: productNameSchema,
    sku: skuSchema,
    categoryId: uuidSchema,
    priceAmount: priceSchema,
    hppAmount: priceSchema,
    lowStockThreshold: thresholdSchema,
    isActive: z.boolean(),
  })
  .partial();
export type UpdateProductRequest = z.infer<typeof updateProductRequestSchema>;

export const categoryRequestSchema = z.strictObject({ name: categoryNameSchema });
export type CategoryRequest = z.infer<typeof categoryRequestSchema>;

/**
 * A product as the owner's screens and endpoints see it. It carries `hppAmount`, so this shape
 * is never returned by a staff-reachable route: the checkout catalogue has its own shape with
 * no cost field at all (architecture 8.4 mechanism 1).
 */
export type Product = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  priceAmount: number;
  hppAmount: number;
  hppSource: 'manual' | 'recipe';
  currency: 'IDR';
  trackStock: boolean;
  /** `null` when stock is not tracked. The sum over every branch's balance. */
  stockTotal: number | null;
  /** `null` when stock is not tracked. */
  lowStockThreshold: number | null;
  isActive: boolean;
};

/* -------------------------------------------------------------------------- */
/* Supply items (FR-45) and recipes (FR-43)                                   */
/* -------------------------------------------------------------------------- */

export const supplyItemNameSchema = nameSchema(60);

/** FR-45: name, unit from the fixed list, cost per unit, threshold, active flag. */
export const createSupplyItemRequestSchema = z.strictObject({
  id: uuidSchema,
  name: supplyItemNameSchema,
  unit: z.enum(SUPPLY_UNITS),
  /** Cost: owner-only, on an owner-only route (architecture §4 rule 7). */
  costPerUnitAmount: priceSchema,
  lowStockThreshold: z.int().min(0).max(MAX_LOW_STOCK_THRESHOLD),
  isActive: z.boolean(),
});
export type CreateSupplyItemRequest = z.infer<typeof createSupplyItemRequestSchema>;

export const updateSupplyItemRequestSchema = z
  .strictObject({
    name: supplyItemNameSchema,
    unit: z.enum(SUPPLY_UNITS),
    costPerUnitAmount: priceSchema,
    lowStockThreshold: z.int().min(0).max(MAX_LOW_STOCK_THRESHOLD),
    isActive: z.boolean(),
  })
  .partial();
export type UpdateSupplyItemRequest = z.infer<typeof updateSupplyItemRequestSchema>;

/**
 * FR-43: the components of one product's recipe, replaced as a whole, and which HPP is in
 * force. `hppSource: 'recipe'` requires at least one component — an empty recipe would
 * silently set the cost to Rp 0.
 */
export const recipeRequestSchema = z.strictObject({
  hppSource: z.enum(['manual', 'recipe']),
  components: z
    .array(
      z.strictObject({
        supplyItemId: uuidSchema,
        quantityPerUnit: z.int().min(1).max(MAX_STOCK_ENTRY_QUANTITY),
      }),
    )
    .max(30),
});
export type RecipeRequest = z.infer<typeof recipeRequestSchema>;

export type SupplyItem = {
  id: string;
  name: string;
  unit: SupplyUnit;
  costPerUnitAmount: number;
  currency: 'IDR';
  lowStockThreshold: number;
  isActive: boolean;
  /** How many products take this item in their recipe. */
  recipeCount: number;
};

export type SupplyItemList = { items: SupplyItem[]; limits: { maxSupplyItems: number } };

export type RecipeComponentView = {
  supplyItemId: string;
  name: string;
  unit: SupplyUnit;
  quantityPerUnit: number;
  costPerUnitAmount: number;
  lineCostAmount: number;
};

/** The recipe screen's read model. Owner only: it is nothing but cost (FR-43). */
export type RecipeView = {
  product: {
    id: string;
    sku: string;
    name: string;
    priceAmount: number;
    hppAmount: number;
    hppSource: 'manual' | 'recipe';
    trackStock: boolean;
  };
  components: RecipeComponentView[];
  derivedHppAmount: number;
  /** Active items the owner may add, newest cost included. */
  items: SupplyItem[];
  /**
   * True when the stored HPP no longer equals the derived one while the recipe is in force.
   * The service rewrites it on every cost change, so this is the screen's safety net.
   */
  isStale: boolean;
};

export type SupplyItemResponse = { item: SupplyItem };
export type RecipeResponse = {
  recipe: { productId: string; hppSource: 'manual' | 'recipe'; components: RecipeComponentView[] };
  derivedHppAmount: number;
  /** The product's HPP after the save: the derived figure, or the manual one unchanged. */
  hppAmount: number;
};

export type Category = { id: string; name: string; sortOrder: number };
export type CategoryWithCount = Category & { productCount: number };

export type ProductsAndCategories = {
  products: Product[];
  categories: CategoryWithCount[];
  limits: { maxProducts: number; maxCategories: number };
};

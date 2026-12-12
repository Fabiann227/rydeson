import { recipeHpp } from '@/domain/cost';
import type { SupplyUnit } from '@/domain/supply';
import { deterministicUuid } from './random';

/**
 * DEMO DATA. The ingredients and packaging of the fictional coffee shop "Kopi Sudut Pagi",
 * and the recipes that derive a few products' HPP from them (FR-43, FR-45). Every name, cost
 * and quantity is invented.
 *
 * Two rules the figures here must keep, both checked by tests:
 *
 * 1. **A branch balance never passes 999.** A branch's ingredient balances are the one supply
 *    figure a staff session can read (`/stok-harian`, F-14), and `cost-tokens.test.ts` treats
 *    any number above 999 that equals a seeded HPP as a cost leak. Keeping branch balances
 *    small keeps that check meaningful instead of coincidental.
 * 2. **A recipe product's HPP is the derived figure.** The generator sets
 *    `hpp_source = 'recipe'` and `hpp_amount = recipeHpp(components)` for the products below,
 *    so the recipe screen never opens with a stale-cost warning.
 */
export type SeedSupplyItem = {
  id: string;
  name: string;
  unit: SupplyUnit;
  /** Whole rupiah per unit; at least Rp 1, so a recipe line can never round to nothing. */
  costPerUnitAmount: number;
  lowStockThreshold: number;
  isActive: boolean;
  /** One central delivery, and the share one branch receives per distribution. */
  centralDelivery: number;
  branchPortion: number;
};

type SupplyDefinition = Omit<SeedSupplyItem, 'id'>;

const SUPPLY_DEFINITIONS: SupplyDefinition[] = [
  {
    name: 'Biji Kopi Arabika',
    unit: 'gram',
    costPerUnitAmount: 180,
    lowStockThreshold: 120,
    isActive: true,
    centralDelivery: 900,
    branchPortion: 180,
  },
  {
    name: 'Biji Kopi Robusta',
    unit: 'gram',
    costPerUnitAmount: 120,
    lowStockThreshold: 100,
    isActive: true,
    centralDelivery: 800,
    branchPortion: 160,
  },
  {
    name: 'Susu Segar',
    unit: 'millilitre',
    costPerUnitAmount: 18,
    lowStockThreshold: 150,
    isActive: true,
    centralDelivery: 1_200,
    branchPortion: 220,
  },
  {
    name: 'Gula Aren Cair',
    unit: 'millilitre',
    costPerUnitAmount: 25,
    lowStockThreshold: 80,
    isActive: true,
    centralDelivery: 600,
    branchPortion: 120,
  },
  {
    name: 'Sirup Vanila',
    unit: 'millilitre',
    costPerUnitAmount: 32,
    lowStockThreshold: 60,
    isActive: true,
    centralDelivery: 400,
    branchPortion: 70,
  },
  {
    name: 'Bubuk Cokelat',
    unit: 'gram',
    costPerUnitAmount: 95,
    lowStockThreshold: 60,
    isActive: true,
    centralDelivery: 400,
    branchPortion: 80,
  },
  {
    name: 'Teh Melati Kering',
    unit: 'gram',
    costPerUnitAmount: 60,
    lowStockThreshold: 50,
    isActive: true,
    centralDelivery: 350,
    branchPortion: 60,
  },
  {
    name: 'Bubuk Matcha',
    unit: 'gram',
    costPerUnitAmount: 320,
    lowStockThreshold: 40,
    isActive: true,
    centralDelivery: 250,
    branchPortion: 45,
  },
  {
    name: 'Es Batu Kristal',
    unit: 'gram',
    costPerUnitAmount: 2,
    lowStockThreshold: 200,
    isActive: true,
    centralDelivery: 1_500,
    branchPortion: 300,
  },
  {
    name: 'Gelas Plastik 16 oz',
    unit: 'piece',
    costPerUnitAmount: 650,
    lowStockThreshold: 100,
    isActive: true,
    centralDelivery: 800,
    branchPortion: 150,
  },
  {
    name: 'Tutup Gelas 16 oz',
    unit: 'piece',
    costPerUnitAmount: 250,
    lowStockThreshold: 100,
    isActive: true,
    centralDelivery: 800,
    branchPortion: 150,
  },
  {
    name: 'Sedotan Kertas',
    unit: 'piece',
    costPerUnitAmount: 150,
    lowStockThreshold: 100,
    isActive: true,
    centralDelivery: 700,
    branchPortion: 140,
  },
  {
    name: 'Kantong Kertas Kecil',
    unit: 'piece',
    costPerUnitAmount: 450,
    lowStockThreshold: 60,
    isActive: true,
    centralDelivery: 400,
    branchPortion: 70,
  },
  {
    name: 'Stiker Logo',
    unit: 'piece',
    costPerUnitAmount: 120,
    lowStockThreshold: 80,
    isActive: true,
    centralDelivery: 500,
    branchPortion: 90,
  },
  {
    /** Deliberately inactive, so the "no longer used" state is visible in the demo. */
    name: 'Cup Styrofoam 12 oz',
    unit: 'piece',
    costPerUnitAmount: 400,
    lowStockThreshold: 50,
    isActive: false,
    centralDelivery: 0,
    branchPortion: 0,
  },
];

export const SEED_SUPPLY_ITEMS: SeedSupplyItem[] = SUPPLY_DEFINITIONS.map((definition) => ({
  id: deterministicUuid(`supply:${definition.name}`),
  ...definition,
}));

export const SEED_DISTRIBUTABLE_ITEMS = SEED_SUPPLY_ITEMS.filter(
  (item) => item.isActive && item.branchPortion > 0,
);

const itemByName = new Map(SEED_SUPPLY_ITEMS.map((item) => [item.name, item]));

function itemId(name: string): string {
  const item = itemByName.get(name);
  if (!item) {
    throw new Error(`No seeded supply item named ${name}`);
  }
  return item.id;
}

function itemCost(name: string): number {
  const item = itemByName.get(name);
  if (!item) {
    throw new Error(`No seeded supply item named ${name}`);
  }
  return item.costPerUnitAmount;
}

/**
 * Five recipes (FR-43). `KOP-001` and `RTI-001` are deliberately **not** here: they are the
 * two products whose cost changed in the past (`SEED_COST_CHANGES`), and a derived cost and a
 * historical cost change would contradict each other.
 */
const RECIPE_DEFINITIONS: { sku: string; components: { name: string; quantity: number }[] }[] = [
  {
    sku: 'KOP-002',
    components: [
      { name: 'Biji Kopi Arabika', quantity: 18 },
      { name: 'Gelas Plastik 16 oz', quantity: 1 },
      { name: 'Tutup Gelas 16 oz', quantity: 1 },
      { name: 'Stiker Logo', quantity: 1 },
    ],
  },
  {
    sku: 'KOP-003',
    components: [
      { name: 'Biji Kopi Arabika', quantity: 18 },
      { name: 'Susu Segar', quantity: 120 },
      { name: 'Gula Aren Cair', quantity: 30 },
      { name: 'Es Batu Kristal', quantity: 120 },
      { name: 'Gelas Plastik 16 oz', quantity: 1 },
      { name: 'Tutup Gelas 16 oz', quantity: 1 },
      { name: 'Sedotan Kertas', quantity: 1 },
    ],
  },
  {
    sku: 'KOP-004',
    components: [
      { name: 'Biji Kopi Arabika', quantity: 18 },
      { name: 'Susu Segar', quantity: 180 },
      { name: 'Bubuk Cokelat', quantity: 3 },
      { name: 'Gelas Plastik 16 oz', quantity: 1 },
      { name: 'Tutup Gelas 16 oz', quantity: 1 },
    ],
  },
  {
    sku: 'KOP-006',
    components: [
      { name: 'Biji Kopi Robusta', quantity: 20 },
      { name: 'Gula Aren Cair', quantity: 20 },
      { name: 'Gelas Plastik 16 oz', quantity: 1 },
    ],
  },
  {
    sku: 'NON-001',
    components: [
      { name: 'Bubuk Cokelat', quantity: 25 },
      { name: 'Susu Segar', quantity: 200 },
      { name: 'Gelas Plastik 16 oz', quantity: 1 },
      { name: 'Tutup Gelas 16 oz', quantity: 1 },
    ],
  },
];

export type SeedRecipeComponent = {
  productId: string;
  supplyItemId: string;
  quantityPerUnit: number;
};

export const SEED_RECIPES: SeedRecipeComponent[] = RECIPE_DEFINITIONS.flatMap((recipe) =>
  recipe.components.map((component) => ({
    productId: deterministicUuid(`product:${recipe.sku}`),
    supplyItemId: itemId(component.name),
    quantityPerUnit: component.quantity,
  })),
);

const DERIVED_HPP = new Map(
  RECIPE_DEFINITIONS.map((recipe) => [
    recipe.sku,
    recipeHpp(
      recipe.components.map((component) => ({
        quantityPerUnit: component.quantity,
        costPerUnitAmount: itemCost(component.name),
      })),
    ),
  ]),
);

/** The HPP a recipe product carries, or `null` for a product whose cost is entered by hand. */
export function seededRecipeHpp(sku: string): number | null {
  return DERIVED_HPP.get(sku) ?? null;
}

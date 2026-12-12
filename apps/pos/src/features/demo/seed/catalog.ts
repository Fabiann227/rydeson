import type { BusinessDate } from '@/domain/time';
import { deterministicUuid } from './random';
import { seededRecipeHpp } from './supplies';

/**
 * DEMO DATA. The catalogue of the fictional coffee shop "Kopi Sudut Pagi". Every name, price
 * and cost is invented; none refers to a real business, brand or product. Names stay
 * Indonesian in both interface languages. Prices are whole rupiah in multiples of Rp 500 and
 * HPP is 30–45% of the selling price (architecture 11.1).
 *
 * Selling price and HPP are the same at every branch (PRD assumption 1); only stock and the
 * tax setting are per branch.
 */
export const SEED_SHOP = {
  businessName: 'Kopi Sudut Pagi (Demo)',
  city: 'Bandung',
  timezone: 'Asia/Jakarta',
  currency: 'IDR',
  lowStockDefault: 5,
} as const;

export type SeedCategory = { id: string; name: string; sortOrder: number };

const CATEGORY_NAMES = [
  'Kopi',
  'Non-Kopi',
  'Teh',
  'Makanan',
  'Roti & Camilan',
  'Kemasan',
  // Deliberately empty, so the "category without products" state can be seen.
  'Menu Musiman',
] as const;
type CategoryName = (typeof CATEGORY_NAMES)[number];

export const SEED_CATEGORIES: SeedCategory[] = CATEGORY_NAMES.map((name, index) => ({
  id: deterministicUuid(`category:${name}`),
  name,
  sortOrder: index + 1,
}));

export type SeedProduct = {
  id: string;
  sku: string;
  name: string;
  categoryId: string;
  categoryName: string;
  priceAmount: number;
  /** The cost in force at the reset boundary (FR-42). */
  hppAmount: number;
  /** `'recipe'` for the products of `SEED_RECIPES`, whose cost is derived (FR-43). */
  hppSource: 'manual' | 'recipe';
  trackStock: boolean;
  /** A branch's stock is derived from this base figure; `null` for untracked products. */
  stockBase: number | null;
  lowStockThreshold: number | null;
  isActive: boolean;
  /** Relative popularity in the seeded sales; 0 means never sold. */
  salesWeight: number;
};

type ProductDefinition = {
  sku: string;
  name: string;
  category: CategoryName;
  price: number;
  /** HPP in force now. A product in `SEED_COST_CHANGES` had a different one in the past. */
  hpp: number;
  weight: number;
  /** Present for tracked products: the base stock figure and the low-stock threshold. */
  stock?: { base: number; threshold: number };
  inactive?: true;
};

const BEST_SELLER = 14;

const PRODUCT_DEFINITIONS: ProductDefinition[] = [
  {
    sku: 'KOP-001',
    name: 'Es Kopi Susu',
    category: 'Kopi',
    price: 18_000,
    hpp: 6_500,
    weight: BEST_SELLER,
  },
  {
    sku: 'KOP-002',
    name: 'Americano',
    category: 'Kopi',
    price: 20_000,
    hpp: 6_000,
    weight: BEST_SELLER,
  },
  {
    sku: 'KOP-003',
    name: 'Es Kopi Gula Aren',
    category: 'Kopi',
    price: 20_000,
    hpp: 7_500,
    weight: BEST_SELLER,
  },
  { sku: 'KOP-004', name: 'Cappuccino', category: 'Kopi', price: 24_000, hpp: 9_000, weight: 4 },
  { sku: 'KOP-005', name: 'Caffe Latte', category: 'Kopi', price: 25_000, hpp: 9_500, weight: 4 },
  { sku: 'KOP-006', name: 'Kopi Tubruk', category: 'Kopi', price: 12_000, hpp: 3_800, weight: 3 },
  {
    sku: 'KOP-007',
    name: 'Kopi Susu Panas',
    category: 'Kopi',
    price: 17_000,
    hpp: 6_200,
    weight: 3,
  },

  {
    sku: 'NON-001',
    name: 'Cokelat Panas',
    category: 'Non-Kopi',
    price: 22_000,
    hpp: 8_500,
    weight: 3,
  },
  {
    sku: 'NON-002',
    name: 'Es Cokelat',
    category: 'Non-Kopi',
    price: 23_000,
    hpp: 9_000,
    weight: 3,
  },
  {
    sku: 'NON-003',
    name: 'Matcha Latte',
    category: 'Non-Kopi',
    price: 26_000,
    hpp: 11_000,
    weight: 3,
  },
  { sku: 'NON-004', name: 'Susu Jahe', category: 'Non-Kopi', price: 15_000, hpp: 5_200, weight: 2 },
  {
    sku: 'NON-005',
    name: 'Es Jeruk Peras',
    category: 'Non-Kopi',
    price: 14_000,
    hpp: 5_000,
    weight: 2,
  },

  {
    sku: 'TEH-001',
    name: 'Es Teh Manis',
    category: 'Teh',
    price: 8_000,
    hpp: 2_400,
    weight: BEST_SELLER,
  },
  { sku: 'TEH-002', name: 'Teh Tarik', category: 'Teh', price: 15_000, hpp: 5_500, weight: 4 },
  { sku: 'TEH-003', name: 'Teh Tawar Panas', category: 'Teh', price: 6_000, hpp: 1_800, weight: 2 },
  { sku: 'TEH-004', name: 'Es Lemon Tea', category: 'Teh', price: 14_000, hpp: 4_900, weight: 3 },
  // Deliberately inactive, so the "deactivated product" state can be seen.
  {
    sku: 'TEH-005',
    name: 'Es Teh Leci',
    category: 'Teh',
    price: 16_000,
    hpp: 5_600,
    weight: 0,
    inactive: true,
  },

  {
    sku: 'MKN-001',
    name: 'Nasi Goreng',
    category: 'Makanan',
    price: 25_000,
    hpp: 10_500,
    weight: 4,
  },
  { sku: 'MKN-002', name: 'Mie Goreng', category: 'Makanan', price: 23_000, hpp: 9_500, weight: 3 },
  {
    sku: 'MKN-003',
    name: 'Roti Bakar Cokelat',
    category: 'Makanan',
    price: 17_000,
    hpp: 6_000,
    weight: 4,
  },
  {
    sku: 'MKN-004',
    name: 'Roti Lapis Telur',
    category: 'Makanan',
    price: 20_000,
    hpp: 7_800,
    weight: 2,
  },
  {
    sku: 'MKN-005',
    name: 'Kentang Goreng',
    category: 'Makanan',
    price: 18_000,
    hpp: 6_300,
    weight: 3,
  },

  {
    sku: 'RTI-001',
    name: 'Croissant Mentega',
    category: 'Roti & Camilan',
    price: 18_000,
    hpp: 7_200,
    weight: BEST_SELLER,
    stock: { base: 18, threshold: 6 },
  },
  {
    sku: 'RTI-002',
    name: 'Roti Cokelat',
    category: 'Roti & Camilan',
    price: 15_000,
    hpp: 5_800,
    weight: 3,
    stock: { base: 16, threshold: 5 },
  },
  {
    sku: 'RTI-003',
    name: 'Donat Gula',
    category: 'Roti & Camilan',
    price: 9_000,
    hpp: 3_200,
    weight: 3,
    stock: { base: 20, threshold: 8 },
  },
  {
    sku: 'RTI-004',
    name: 'Bolu Pisang',
    category: 'Roti & Camilan',
    price: 14_000,
    hpp: 5_100,
    weight: 2,
    stock: { base: 14, threshold: 4 },
  },
  {
    sku: 'RTI-005',
    name: 'Kue Lapis',
    category: 'Roti & Camilan',
    price: 8_000,
    hpp: 2_900,
    weight: 2,
    stock: { base: 12, threshold: 5 },
  },
  {
    sku: 'RTI-006',
    name: 'Brownies Potong',
    category: 'Roti & Camilan',
    price: 16_000,
    hpp: 6_100,
    weight: 2,
    stock: { base: 15, threshold: 4 },
  },
  {
    sku: 'RTI-007',
    name: 'Risoles Sayur',
    category: 'Roti & Camilan',
    price: 7_000,
    hpp: 2_500,
    weight: 2,
    stock: { base: 22, threshold: 6 },
  },
  {
    sku: 'RTI-008',
    name: 'Keripik Singkong',
    category: 'Roti & Camilan',
    price: 12_000,
    hpp: 4_200,
    weight: 1,
    stock: { base: 24, threshold: 5 },
  },

  {
    sku: 'KMS-001',
    name: 'Air Mineral 600 ml',
    category: 'Kemasan',
    price: 6_000,
    hpp: 2_300,
    weight: 3,
    stock: { base: 26, threshold: 12 },
  },
  {
    sku: 'KMS-002',
    name: 'Teh Melati Botol 350 ml',
    category: 'Kemasan',
    price: 8_000,
    hpp: 3_000,
    weight: 2,
    stock: { base: 28, threshold: 10 },
  },
  {
    sku: 'KMS-003',
    name: 'Kopi Susu Botol 250 ml',
    category: 'Kemasan',
    price: 22_000,
    hpp: 9_200,
    weight: 2,
    stock: { base: 18, threshold: 6 },
  },
  {
    sku: 'KMS-004',
    name: 'Biji Kopi Arabika 200 g',
    category: 'Kemasan',
    price: 85_000,
    hpp: 36_000,
    weight: 1,
    stock: { base: 10, threshold: 3 },
  },
  {
    sku: 'KMS-005',
    name: 'Kopi Bubuk Robusta 200 g',
    category: 'Kemasan',
    price: 55_000,
    hpp: 22_000,
    weight: 1,
    stock: { base: 14, threshold: 3 },
  },
  {
    sku: 'KMS-006',
    name: 'Susu UHT Kotak 200 ml',
    category: 'Kemasan',
    price: 9_000,
    hpp: 3_400,
    weight: 1,
    stock: { base: 30, threshold: 10 },
  },
];

const categoryIdByName = new Map(SEED_CATEGORIES.map((category) => [category.name, category.id]));

export const SEED_PRODUCTS: SeedProduct[] = PRODUCT_DEFINITIONS.map((definition) => ({
  id: deterministicUuid(`product:${definition.sku}`),
  sku: definition.sku,
  name: definition.name,
  categoryId: categoryIdByName.get(definition.category) ?? '',
  categoryName: definition.category,
  priceAmount: definition.price,
  // A product with a recipe carries the derived cost, so the recipe screen and the product
  // agree from the first render (FR-43, `docs/database.md` rule 2).
  hppAmount: seededRecipeHpp(definition.sku) ?? definition.hpp,
  hppSource: seededRecipeHpp(definition.sku) === null ? 'manual' : 'recipe',
  trackStock: definition.stock !== undefined,
  stockBase: definition.stock?.base ?? null,
  lowStockThreshold: definition.stock?.threshold ?? null,
  isActive: definition.inactive !== true,
  salesWeight: definition.weight,
}));

export const SEED_TRACKED_PRODUCTS = SEED_PRODUCTS.filter((product) => product.trackStock);

/**
 * Two deliberate cost changes (architecture 11.1). The HPP of these products was `previousHpp`
 * until `daysAgo` business dates before today, so the snapshots on older sale lines differ
 * from today's figure and FR-42 can be checked by reading the data rather than trusting it.
 */
export const SEED_COST_CHANGES = [
  { sku: 'KOP-001', daysAgo: 30, previousHpp: 5_500 },
  { sku: 'RTI-001', daysAgo: 12, previousHpp: 6_400 },
] as const;

/** The HPP in force on a business date: what a sale line of that date snapshots. */
export function seededHppOn(
  product: SeedProduct,
  businessDate: BusinessDate,
  changeDates: Map<string, { changedOn: BusinessDate; previousHpp: number }>,
): number {
  const change = changeDates.get(product.sku);
  if (change && businessDate < change.changedOn) {
    return change.previousHpp;
  }
  return product.hppAmount;
}

/** Sample adjustments, one per reason, placed a fixed number of days before the reset. */
export const SEED_ADJUSTMENTS = [
  { daysAgo: 41, branchCode: 'DAG', sku: 'RTI-003', quantityDelta: -2, reason: 'damaged' },
  { daysAgo: 27, branchCode: 'BBT', sku: 'KMS-001', quantityDelta: -1, reason: 'lost' },
  { daysAgo: 13, branchCode: 'ANT', sku: 'RTI-007', quantityDelta: 3, reason: 'stock_count' },
  { daysAgo: 6, branchCode: 'DAG', sku: 'KMS-004', quantityDelta: -1, reason: 'other' },
] as const;

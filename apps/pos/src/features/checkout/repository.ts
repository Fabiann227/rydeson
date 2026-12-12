import 'server-only';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Executor } from '@/db/client';
import {
  branches,
  categories,
  productStock,
  products,
  saleItems,
  sales,
  saleSequences,
  users,
} from '@/db/schema';
import { MAX_SALE_SEQUENCE } from '@/domain/branch';
import { DomainError } from '@/domain/errors';
import type { Discount, PaymentMethod, TaxSetting } from '@/domain/sale';
import { findClaimForSale } from '@/features/promos/repository';
import { scopeAdmits, type BranchScope } from '@/lib/scope';
import type { CatalogResponse, Sale } from './schema';

const voiders = alias(users, 'voiders');

/**
 * Loads one sale with its lines and the people involved, shaped as the API returns it.
 * `sale_items.hpp_amount` is deliberately **not** selected: no staff-reachable shape has a
 * cost field (architecture 8.4).
 */
export function findSale(executor: Executor, saleId: string): Sale | null {
  const row = executor
    .select({
      sale: sales,
      branchCode: branches.code,
      branchName: branches.name,
      completedByRole: users.role,
      completedByName: users.displayName,
      voiderRole: voiders.role,
      voiderName: voiders.displayName,
    })
    .from(sales)
    .innerJoin(branches, eq(branches.id, sales.branchId))
    .innerJoin(users, eq(users.id, sales.completedById))
    .leftJoin(voiders, eq(voiders.id, sales.voidedById))
    .where(eq(sales.id, saleId))
    .get();
  if (!row) {
    return null;
  }

  const items = executor
    .select({
      lineNumber: saleItems.lineNumber,
      productId: saleItems.productId,
      productName: saleItems.productName,
      productSku: saleItems.productSku,
      unitPriceAmount: saleItems.unitPriceAmount,
      quantity: saleItems.quantity,
      lineTotalAmount: saleItems.lineTotalAmount,
    })
    .from(saleItems)
    .where(eq(saleItems.saleId, saleId))
    .orderBy(asc(saleItems.lineNumber))
    .all();

  const claim = claimedPromoOf(executor, saleId);
  const { sale } = row;
  const isVoid =
    sale.status === 'void' &&
    sale.voidedAt !== null &&
    sale.voidReason !== null &&
    row.voiderRole !== null &&
    row.voiderName !== null;
  return {
    id: sale.id,
    saleNumber: sale.saleNumber,
    branch: { id: sale.branchId, code: row.branchCode, name: row.branchName },
    businessDate: sale.businessDate,
    completedAt: sale.completedAt.toISOString(),
    status: sale.status,
    completedBy: { role: row.completedByRole, displayName: row.completedByName },
    items,
    subtotalAmount: sale.subtotalAmount,
    discount:
      sale.discountType && sale.discountValue !== null
        ? { type: sale.discountType, value: sale.discountValue, amount: sale.discountAmount }
        : null,
    promo: claim,
    promoDiscountAmount: sale.promoDiscountAmount,
    taxRatePercent: sale.taxRatePercent,
    taxAmount: sale.taxAmount,
    totalAmount: sale.totalAmount,
    currency: 'IDR',
    payment: {
      method: sale.paymentMethod,
      amountReceived: sale.amountReceived,
      changeAmount: sale.changeAmount,
    },
    void:
      isVoid && sale.voidedAt && sale.voidReason && row.voiderRole && row.voiderName
        ? {
            at: sale.voidedAt.toISOString(),
            by: { role: row.voiderRole, displayName: row.voiderName },
            reason: sale.voidReason,
          }
        : null,
  };
}

/** Rule S: a sale outside the scope does not exist for the caller (FR-41). */
export function findSaleInScope(
  executor: Executor,
  scope: BranchScope,
  saleId: string,
): Sale | null {
  const sale = findSale(executor, saleId);
  return sale && scopeAdmits(scope, sale.branch.id) ? sale : null;
}

export type SaleBranchRecord = {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  tax: TaxSetting;
};

/** The branch a sale is being completed at: its code for the number, and its tax (FR-36). */
export function readSaleBranch(executor: Executor, branchId: string): SaleBranchRecord | null {
  const row = executor
    .select({
      id: branches.id,
      code: branches.code,
      name: branches.name,
      isActive: branches.isActive,
      taxEnabled: branches.taxEnabled,
      taxRatePercent: branches.taxRatePercent,
    })
    .from(branches)
    .where(eq(branches.id, branchId))
    .get();
  return row
    ? {
        id: row.id,
        code: row.code,
        name: row.name,
        isActive: row.isActive,
        tax: { enabled: row.taxEnabled, ratePercent: row.taxRatePercent },
      }
    : null;
}

export type SaleProductRecord = {
  id: string;
  sku: string;
  name: string;
  categoryName: string;
  priceAmount: number;
  /**
   * The cost in force now, copied onto the line and never returned in a response. This is the
   * one place outside `features/reports` and `features/catalog` that reads the column, because
   * FR-42's snapshot has to be written by the sale itself.
   */
  hppAmount: number;
  trackStock: boolean;
  isActive: boolean;
};

export function findProductsForSale(executor: Executor, productIds: string[]): SaleProductRecord[] {
  return executor
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      categoryName: categories.name,
      priceAmount: products.priceAmount,
      hppAmount: products.hppAmount,
      trackStock: products.trackStock,
      isActive: products.isActive,
    })
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(inArray(products.id, productIds))
    .all();
}

/**
 * Takes the next number of a branch and business date inside the sale transaction. Unique by
 * construction and by constraint; never derived from a count of rows. The hourly reset raises
 * this counter and never lowers it (ADR 0011).
 */
export function nextSaleSequence(tx: Executor, branchId: string, businessDate: string): number {
  const current = tx
    .select({ lastValue: saleSequences.lastValue })
    .from(saleSequences)
    .where(and(eq(saleSequences.branchId, branchId), eq(saleSequences.businessDate, businessDate)))
    .get();
  if (current && current.lastValue >= MAX_SALE_SEQUENCE) {
    throw new DomainError('sale_number_exhausted');
  }
  const row = tx
    .insert(saleSequences)
    .values({ branchId, businessDate, lastValue: 1, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: [saleSequences.branchId, saleSequences.businessDate],
      set: { lastValue: sql`${saleSequences.lastValue} + 1` },
    })
    .returning({ lastValue: saleSequences.lastValue })
    .get();
  return row.lastValue;
}

/**
 * FR-56, FR-7: the promo this sale claimed, named for the receipt and the detail screen. It
 * is read from `promo_claims`, which is the record of what happened, rather than from
 * `sales.promo_id` alone, so the name on a receipt and the claim in the report can never
 * disagree (invariant M checks the pair).
 */
function claimedPromoOf(executor: Executor, saleId: string): { id: string; name: string } | null {
  const claim = findClaimForSale(executor, saleId);
  return claim === null ? null : { id: claim.promoId, name: claim.promoName };
}

export type NewSale = {
  id: string;
  saleNumber: string;
  branchId: string;
  businessDate: string;
  completedAt: Date;
  completedById: string;
  subtotalAmount: number;
  discount: Discount | null;
  discountAmount: number;
  /** FR-7: set only when the sale claimed a promo, and then `discount` is null. */
  promoId: string | null;
  promoDiscountAmount: number;
  taxRatePercent: number | null;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  amountReceived: number;
  changeAmount: number;
};

export type NewSaleItem = {
  lineNumber: number;
  productId: string;
  productName: string;
  productSku: string;
  categoryName: string;
  unitPriceAmount: number;
  /** FR-18, FR-42: the cost in force at completion. */
  hppAmount: number;
  quantity: number;
  lineTotalAmount: number;
};

export function insertSale(tx: Executor, sale: NewSale, items: NewSaleItem[]): void {
  tx.insert(sales)
    .values({
      id: sale.id,
      saleNumber: sale.saleNumber,
      branchId: sale.branchId,
      businessDate: sale.businessDate,
      completedAt: sale.completedAt,
      completedById: sale.completedById,
      status: 'completed',
      subtotalAmount: sale.subtotalAmount,
      discountType: sale.discount?.type ?? null,
      discountValue: sale.discount?.value ?? null,
      discountAmount: sale.discountAmount,
      promoId: sale.promoId,
      promoDiscountAmount: sale.promoDiscountAmount,
      taxRatePercent: sale.taxRatePercent,
      taxAmount: sale.taxAmount,
      totalAmount: sale.totalAmount,
      currency: 'IDR',
      paymentMethod: sale.paymentMethod,
      amountReceived: sale.amountReceived,
      changeAmount: sale.changeAmount,
      createdAt: sale.completedAt,
      updatedAt: sale.completedAt,
    })
    .run();
  tx.insert(saleItems)
    .values(items.map((item) => ({ ...item, saleId: sale.id, createdAt: sale.completedAt })))
    .run();
}

/** One branch's catalogue: active products, that branch's balances, and its categories. */
export function readBranchCatalog(
  executor: Executor,
  branchId: string,
): Pick<CatalogResponse, 'categories' | 'products'> {
  const categoryRows = executor
    .select({ id: categories.id, name: categories.name, sortOrder: categories.sortOrder })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.id))
    .all();
  const productRows = executor
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      categoryId: products.categoryId,
      priceAmount: products.priceAmount,
      trackStock: products.trackStock,
      quantityOnHand: productStock.quantityOnHand,
    })
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .leftJoin(
      productStock,
      and(eq(productStock.productId, products.id), eq(productStock.branchId, branchId)),
    )
    .where(eq(products.isActive, true))
    .orderBy(asc(categories.sortOrder), sql`${products.name} COLLATE NOCASE`, asc(products.id))
    .all();
  return {
    categories: categoryRows,
    products: productRows.map((product) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId,
      priceAmount: product.priceAmount,
      trackStock: product.trackStock,
      stockOnHand: product.trackStock ? (product.quantityOnHand ?? 0) : null,
    })),
  };
}

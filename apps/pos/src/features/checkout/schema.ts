import { z } from 'zod';
import { isUuid } from '@/domain/ids';
import { MAX_CASH_RECEIVED_AMOUNT, MAX_PRICE_AMOUNT } from '@/domain/money';
import type { Role } from '@/domain/permissions';
import type { PromoForStaff } from '@/features/promos/schema';
import {
  MAX_CART_LINES,
  MAX_LINE_QUANTITY,
  type PaymentMethod,
  type SaleStatus,
  type VoidReason,
} from '@/domain/sale';

/** Lowercase UUID text. Shared by every schema that takes an id. */
export const uuidSchema = z.string().refine(isUuid, 'invalid_format');

const saleItemRequestSchema = z.strictObject({
  productId: uuidSchema,
  quantity: z.int().min(1).max(MAX_LINE_QUANTITY),
  /** The unit price the staff member saw; the server rejects the sale if it has changed. */
  unitPriceAmount: z.int().min(0).max(MAX_PRICE_AMOUNT),
});

const discountSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('percent'), value: z.int().min(1).max(100) }),
  z.strictObject({ type: z.literal('amount'), value: z.int().min(1) }),
]);

const paymentSchema = z.discriminatedUnion('method', [
  z.strictObject({
    method: z.literal('cash'),
    amountReceived: z.int().min(0).max(MAX_CASH_RECEIVED_AMOUNT),
  }),
  z.strictObject({ method: z.literal('qris_sim') }),
]);

export const completeSaleRequestSchema = z
  .strictObject({
    /** Client-generated UUID: the sale id and the idempotency key (FR-17). */
    id: uuidSchema,
    /**
     * Which branch the sale belongs to. Staff may omit it or send their own; another branch
     * answers `404`. The owner at Kasir must send it (architecture 8.3).
     */
    branchId: uuidSchema.optional(),
    items: z
      .array(saleItemRequestSchema)
      .min(1)
      .max(MAX_CART_LINES)
      .refine(
        (items) => new Set(items.map((item) => item.productId)).size === items.length,
        'duplicate',
      ),
    discount: discountSchema.nullable(),
    /**
     * FR-7, FR-56: one promo claim, or none. A body carrying both a discount and a promo is
     * refused by the schema, so the sale calculation never has to choose between them.
     *
     * It defaults to `null` when the property is absent, so a client written before promos
     * existed keeps working unchanged. `discount` has been a required property since slice 1
     * and stays one: changing it would break that same client.
     */
    promo: z.strictObject({ promoId: uuidSchema }).nullable().default(null),
    payment: paymentSchema,
    /** What the screen showed; a difference means the order is outdated (FR-15). */
    expected: z.strictObject({
      taxRatePercent: z.int().min(1).max(25).nullable(),
      totalAmount: z.int().min(0),
    }),
  })
  .refine((body) => body.discount === null || body.promo === null, {
    error: 'one_reduction_only',
    path: ['promo'],
  });
export type CompleteSaleRequest = z.infer<typeof completeSaleRequestSchema>;

export type Person = { role: Role; displayName: string };
export type BranchRef = { id: string; code: string; name: string };

/** A sale line as every reader sees it. **No cost field exists on this shape** (BR-5). */
export type SaleItem = {
  lineNumber: number;
  productId: string;
  productName: string;
  productSku: string;
  unitPriceAmount: number;
  quantity: number;
  lineTotalAmount: number;
};

/**
 * A sale as the API returns it, to staff and to the owner alike. Receipts are rendered from
 * this and nothing else. It carries no HPP, no cost of goods and no margin: the cost snapshot
 * on `sale_items` is read only by `features/reports` on owner-only routes (architecture 8.4).
 */
export type Sale = {
  id: string;
  saleNumber: string;
  branch: BranchRef;
  businessDate: string;
  /** ISO 8601 UTC. */
  completedAt: string;
  status: SaleStatus;
  completedBy: Person;
  items: SaleItem[];
  subtotalAmount: number;
  discount: null | { type: 'percent' | 'amount'; value: number; amount: number };
  /** FR-7, FR-56: the promo claimed with this sale, or `null`. Never both with `discount`. */
  promo: null | { id: string; name: string };
  promoDiscountAmount: number;
  taxRatePercent: number | null;
  taxAmount: number;
  totalAmount: number;
  currency: 'IDR';
  payment: { method: PaymentMethod; amountReceived: number; changeAmount: number };
  void: null | { at: string; by: Person; reason: VoidReason };
};

/**
 * A promo as staff read it at Kasir (FR-56). One shape, declared in `features/promos`, is
 * used by the catalogue, by Klaim Promo and by the row component both screens render, so the
 * terms a cashier reads at the counter cannot differ from the terms on the menu screen.
 */
export type ActivePromo = PromoForStaff;

/**
 * Everything Kasir needs for one branch. **It carries no cost field for any role** — the
 * checkout has no use for HPP, so adding one would mean changing a type the owner's screens
 * do not share (architecture 8.4 mechanism 1).
 */
export type CatalogResponse = {
  branch: BranchRef;
  businessDate: string;
  currency: 'IDR';
  tax: { enabled: boolean; ratePercent: number };
  categories: { id: string; name: string; sortOrder: number }[];
  products: {
    id: string;
    sku: string;
    name: string;
    categoryId: string;
    priceAmount: number;
    trackStock: boolean;
    /** This branch's balance; `null` when stock is not tracked. */
    stockOnHand: number | null;
  }[];
  activePromos: ActivePromo[];
};

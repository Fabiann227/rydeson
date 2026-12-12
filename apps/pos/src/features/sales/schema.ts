import { z } from 'zod';
import { TRANSACTION_NUMBER_PATTERN } from '@/domain/branch';
import { isUuid } from '@/domain/ids';
import { SALE_STATUSES, VOID_REASONS, type PaymentMethod, type SaleStatus } from '@/domain/sale';
import { isBusinessDate } from '@/domain/time';

export const voidSaleRequestSchema = z.strictObject({
  reason: z.enum(VOID_REASONS),
});
export type VoidSaleRequest = z.infer<typeof voidSaleRequestSchema>;

export const SALES_PAGE_SIZE = 50;

const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/**
 * The URL parameters of the transaction list (FR-27). All optional. `branchId` is honoured for
 * the owner and refused for staff, who always see their own branch (architecture 8.3).
 */
export const salesListParamsSchema = z.object({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  status: z.enum(SALE_STATUSES).optional(),
  branchId: z.string().refine(isUuid, 'invalid_format').optional(),
  /** Exact transaction number, `CODE-YYMMDD-NNNN`. */
  number: z
    .string()
    .trim()
    .toUpperCase()
    .refine((value) => TRANSACTION_NUMBER_PATTERN.test(value), 'invalid_format')
    .optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type SalesListParams = z.infer<typeof salesListParamsSchema>;

/** A list row. No cost field: staff read this list for their own branch (FR-41, BR-5). */
export type SaleSummary = {
  id: string;
  saleNumber: string;
  branchId: string;
  branchName: string;
  businessDate: string;
  /** ISO 8601 UTC. */
  completedAt: string;
  totalAmount: number;
  currency: 'IDR';
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  itemCount: number;
};

export type SalesList = {
  range: { from: string; to: string };
  status: SaleStatus | null;
  number: string | null;
  /** The branch the list is scoped to, or `null` for every branch the actor may see. */
  branchId: string | null;
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  items: SaleSummary[];
};

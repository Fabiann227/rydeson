import 'server-only';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { sales } from '@/db/schema';
import type { PaymentMethod, SaleStatus, VoidReason } from '@/domain/sale';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import type { SaleSummary } from './schema';

export type SalesFilter = {
  from: string;
  to: string;
  status: SaleStatus | null;
  number: string | null;
};

/**
 * Rule S: the `branch_id` predicate is built here from the scope, never by a caller. Removing
 * it would make a staff session see every branch, which is what the isolation suite proves it
 * does not.
 */
function filterCondition(scope: BranchScope, filter: SalesFilter): SQL {
  const conditions: SQL[] = [sql`sales.business_date BETWEEN ${filter.from} AND ${filter.to}`];
  const branchIds = scopeBranchIds(scope);
  if (branchIds !== null) {
    conditions.push(
      sql`sales.branch_id IN (${sql.join(
        branchIds.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    );
  }
  if (filter.status) {
    conditions.push(sql`sales.status = ${filter.status}`);
  }
  if (filter.number) {
    conditions.push(sql`sales.sale_number = ${filter.number}`);
  }
  return sql.join(conditions, sql` AND `);
}

export function countSales(executor: Executor, scope: BranchScope, filter: SalesFilter): number {
  const row = executor.get<{ total: number }>(
    sql`SELECT COUNT(*) AS total FROM sales WHERE ${filterCondition(scope, filter)}`,
  );
  return row?.total ?? 0;
}

type SaleSummaryRow = {
  id: string;
  sale_number: string;
  branch_id: string;
  branch_name: string;
  business_date: string;
  completed_at: number;
  total_amount: number;
  payment_method: PaymentMethod;
  status: SaleStatus;
  item_count: number;
};

/** Newest first; `id` breaks ties so pages are stable. */
export function listSaleSummaries(
  executor: Executor,
  scope: BranchScope,
  filter: SalesFilter,
  page: { limit: number; offset: number },
): SaleSummary[] {
  const rows = executor.all<SaleSummaryRow>(sql`
    SELECT sales.id, sales.sale_number, sales.branch_id, branches.name AS branch_name,
           sales.business_date, sales.completed_at, sales.total_amount, sales.payment_method,
           sales.status,
           (SELECT COUNT(*) FROM sale_items WHERE sale_items.sale_id = sales.id) AS item_count
    FROM sales
    JOIN branches ON branches.id = sales.branch_id
    WHERE ${filterCondition(scope, filter)}
    ORDER BY sales.business_date DESC, sales.completed_at DESC, sales.id DESC
    LIMIT ${page.limit} OFFSET ${page.offset}
  `);
  return rows.map((row) => ({
    id: row.id,
    saleNumber: row.sale_number,
    branchId: row.branch_id,
    branchName: row.branch_name,
    businessDate: row.business_date,
    completedAt: new Date(row.completed_at).toISOString(),
    totalAmount: row.total_amount,
    currency: 'IDR',
    paymentMethod: row.payment_method,
    status: row.status,
    itemCount: row.item_count,
  }));
}

/**
 * The only change a sale ever undergoes. The status condition makes a second void a no-op:
 * `false` means the sale is missing or already void. `sales_only_void_transition` is the
 * trigger that refuses anything else.
 */
export function markSaleVoid(
  tx: Executor,
  input: { saleId: string; reason: VoidReason; userId: string; now: Date },
): boolean {
  const updated = tx
    .update(sales)
    .set({
      status: 'void',
      voidedAt: input.now,
      voidedById: input.userId,
      voidReason: input.reason,
      updatedAt: input.now,
    })
    .where(and(eq(sales.id, input.saleId), eq(sales.status, 'completed')))
    .returning({ id: sales.id })
    .all();
  return updated.length === 1;
}

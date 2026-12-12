import 'server-only';
import { writeTransaction } from '@/db/client';
import { DomainError } from '@/domain/errors';
import type { VoidReason } from '@/domain/sale';
import { appendActivity } from '@/features/activity/repository';
import { findSale } from '@/features/checkout/repository';
import type { Sale } from '@/features/checkout/schema';
import { applyProductMovement, listSaleMovements } from '@/features/stock/repository';
import type { Actor } from '@/lib/actor';
import type { Clock } from '@/lib/clock';
import { scopeAdmits, type BranchScope } from '@/lib/scope';
import { markSaleVoid } from './repository';

/**
 * FR-28: owner only, the whole sale, irreversible. One transaction marks the sale void and
 * returns each tracked line to **that sale's branch** as a new `void` movement; the original
 * sale and its movements stay as they were.
 *
 * The sale's cash leaves its branch and date's expected cash automatically, because expected
 * cash is computed from non-void sales (slice 3).
 */
export function voidSale(
  saleId: string,
  reason: VoidReason,
  scope: BranchScope,
  actor: Actor,
  clock: Clock,
): Sale {
  return writeTransaction((tx) => {
    const now = clock.now();
    const before = findSale(tx, saleId);
    if (!before || !scopeAdmits(scope, before.branch.id)) {
      throw new DomainError('not_found');
    }

    const changed = markSaleVoid(tx, { saleId, reason, userId: actor.userId, now });
    if (!changed) {
      throw new DomainError('sale_already_void');
    }

    for (const movement of listSaleMovements(tx, saleId)) {
      const outcome = applyProductMovement(tx, {
        branchId: movement.branchId,
        productId: movement.productId,
        type: 'void',
        quantityDelta: -movement.quantityDelta,
        reason: null,
        saleId,
        stockCountId: null,
        userId: actor.userId,
        idempotencyKey: null,
        now,
      });
      if (!outcome.applied) {
        throw new Error(
          `Stock of product ${movement.productId} at branch ${movement.branchId} could not be restored`,
        );
      }
    }

    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: before.branch.id,
      action: 'sale_voided',
      recordKind: 'sale',
      recordId: saleId,
      now,
    });

    const sale = findSale(tx, saleId);
    if (!sale) {
      throw new Error('The sale that was just voided could not be read back');
    }
    return sale;
  });
}

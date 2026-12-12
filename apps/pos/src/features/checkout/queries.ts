import 'server-only';
import { readTransaction } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { businessDateOf } from '@/domain/time';
import { readActivePromos } from '@/features/promos/queries';
import type { Clock } from '@/lib/clock';
import { readBranchCatalog, readSaleBranch } from './repository';
import type { CatalogResponse } from './schema';

/**
 * Everything Kasir needs for one branch, read in one snapshot: active products, that branch's
 * stock for tracked items, and the branch's tax setting (FR-4, FR-6, FR-36).
 *
 * The branch has already been resolved from the session or from the owner's choice
 * (architecture 8.3). An unknown branch is `not_found`; an inactive one is refused, because
 * no sale may be completed there.
 */
export function getCatalog(branchId: string, clock: Clock): CatalogResponse {
  return readTransaction((tx) => {
    const branch = readSaleBranch(tx, branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    if (!branch.isActive) {
      throw new DomainError('branch_inactive');
    }
    const businessDate = businessDateOf(clock.now());
    return {
      branch: { id: branch.id, code: branch.code, name: branch.name },
      businessDate,
      currency: 'IDR',
      tax: branch.tax,
      ...readBranchCatalog(tx, branchId),
      // FR-56: the promos active today for this branch, with their terms. A promo that has
      // reached its maximum stays in the list so the slip can say why it cannot be used.
      activePromos: readActivePromos(tx, branchId, businessDate),
    };
  });
}

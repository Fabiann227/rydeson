import 'server-only';
import { readTransaction, type Executor } from '@/db/client';
import { DomainError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { businessDateOf, monthStartOf } from '@/domain/time';
import { findBranch } from '@/features/branches/repository';
import type { Clock } from '@/lib/clock';
import { type BranchScope } from '@/lib/scope';
import { promoCaption } from './caption';
import {
  findPromoRecord,
  listActivePromosForBranch,
  listBranchRefs,
  listClaimsByBranch,
  listPromoOverlaps,
  listPromoRecords,
  readPromoFigures,
  type StaffPromoRow,
} from './repository';
import { MAX_PROMOS, toPromoView } from './service';
import type { ClaimPromoSheet, PromoDetail, PromoForStaff, PromoList } from './schema';

/**
 * The read models of the promo screens (FR-55 to FR-57). None of them selects a cost column,
 * because none of these tables has one, and `PromoForStaff` has no cost property at all
 * (architecture 8.4 mechanism 1).
 */

export function toStaffPromo(row: StaffPromoRow): PromoForStaff {
  return {
    id: row.id,
    name: row.name,
    terms: row.terms,
    rule:
      row.ruleType === 'percent'
        ? { type: 'percent', value: row.ruleValue }
        : { type: 'amount', value: row.ruleValue },
    startsOn: row.startsOn,
    endsOn: row.endsOn,
    maxClaims: row.maxClaims,
    claimsUsed: row.claimsUsed,
    claimsLeft: Math.max(0, row.maxClaims - row.claimsUsed),
    claimsAtThisBranch: row.claimsAtThisBranch,
  };
}

/** FR-56: what Kasir and Klaim Promo show, read inside the caller's transaction. */
export function readActivePromos(
  executor: Executor,
  branchId: string,
  businessDate: string,
): PromoForStaff[] {
  return listActivePromosForBranch(executor, branchId, businessDate).map(toStaffPromo);
}

/** What `/promo` renders (plan 13.25). Owner only, like every route that carries it. */
export function listPromos(clock: Clock): PromoList {
  return readTransaction((tx) => {
    const today = businessDateOf(clock.now());
    const records = listPromoRecords(tx);
    return {
      businessDate: today,
      promos: records.map((record) => toPromoView(tx, record, today).view),
      branches: listBranchRefs(tx),
      limits: { maxPromos: MAX_PROMOS },
      figures: readPromoFigures(tx, today, monthStartOf(today)),
    };
  });
}

/** What `/promo/[id]` renders: the promo, its caption and its claim report (FR-57). */
export function getPromo(promoId: string, clock: Clock, locale: Locale): PromoDetail {
  return readTransaction((tx) => {
    const today = businessDateOf(clock.now());
    const record = findPromoRecord(tx, promoId);
    if (!record) {
      throw new DomainError('not_found');
    }
    const { view, branchNames } = toPromoView(tx, record, today);
    return {
      businessDate: today,
      promo: view,
      caption: promoCaption(view, branchNames, locale),
      claimsByBranch: listClaimsByBranch(tx, promoId),
      overlaps: listPromoOverlaps(tx, promoId),
      branches: listBranchRefs(tx),
    };
  });
}

/**
 * What `/klaim-promo` renders (plan 13.7): the promos running today at one branch with their
 * terms. The branch has already been resolved from the session, or from the owner's choice
 * (architecture 8.3); a branch the caller may not see is answered exactly as an unknown one
 * is (FR-41).
 */
export function getClaimPromoSheet(
  branchId: string,
  scope: BranchScope,
  clock: Clock,
): ClaimPromoSheet {
  return readTransaction((tx) => {
    // Rule S: a branch outside the scope does not exist for this caller (FR-41).
    const branch = findBranch(tx, scope, branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    const businessDate = businessDateOf(clock.now());
    return {
      branch: { id: branch.id, name: branch.name, code: branch.code },
      businessDate,
      promos: readActivePromos(tx, branchId, businessDate),
    };
  });
}

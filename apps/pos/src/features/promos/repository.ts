import 'server-only';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { branches, promoBranches, promoClaims, promos } from '@/db/schema';
import type { PromoRule, PromoRuleType } from '@/domain/promo';
import type { BusinessDate } from '@/domain/time';
import type { PromoBranchRef, PromoClaimRow } from './schema';

/**
 * Reads and writes of `promos`, `promo_branches` and `promo_claims`.
 *
 * The one function that needs care is `applyPromoClaim`: it is the **only** writer of
 * `promo_claims`, and it is a guarded conditional insert, the same discipline as
 * `cash.applyPettyCashEntry` and `supply.applySupplyMovement`. Every condition FR-56 states
 * is in its `WHERE`, including the count against the maximum, so the decision and the write
 * are one statement and `changes` is the answer. Invariant M in `src/db/integrity.ts` is what
 * proves it held over the whole table.
 */

export type PromoRecord = {
  id: string;
  name: string;
  terms: string;
  rule: PromoRule;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
  isActive: boolean;
  branchIds: string[];
  claimsUsed: number;
  discountGivenAmount: number;
  limitReachedOn: string | null;
};

type PromoRow = {
  id: string;
  name: string;
  terms: string;
  ruleType: PromoRuleType;
  ruleValue: number;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
  isActive: number;
  claimsUsed: number;
  discountGivenAmount: number;
  limitReachedOn: string | null;
};

/**
 * Every promo with the three figures that cannot be stored on it: how many claims it holds,
 * what they gave away, and the business date the maximum was reached. All three are derived
 * from `promo_claims`, which is append-only, so no counter can drift from its ledger.
 *
 * `limitReachedOn` is the business date of the newest claim, and only once the count has
 * reached the maximum: that claim is the one that closed the promo (plan 13.25).
 */
function selectPromoRows(executor: Executor, promoId: string | null): PromoRow[] {
  return executor.all<PromoRow>(sql`
    SELECT promo.id, promo.name, promo.terms,
           promo.rule_type AS ruleType, promo.rule_value AS ruleValue,
           promo.starts_on AS startsOn, promo.ends_on AS endsOn,
           promo.max_claims AS maxClaims, promo.is_active AS isActive,
           (SELECT COUNT(*) FROM promo_claims AS claim WHERE claim.promo_id = promo.id)
             AS claimsUsed,
           COALESCE((SELECT SUM(claim.discount_amount) FROM promo_claims AS claim
                      WHERE claim.promo_id = promo.id), 0) AS discountGivenAmount,
           (SELECT sale.business_date FROM promo_claims AS claim
              JOIN sales AS sale ON sale.id = claim.sale_id
             WHERE claim.promo_id = promo.id
               AND (SELECT COUNT(*) FROM promo_claims AS counted
                     WHERE counted.promo_id = promo.id) >= promo.max_claims
             ORDER BY claim.created_at DESC, claim.id DESC LIMIT 1) AS limitReachedOn
      FROM promos AS promo
     WHERE ${promoId === null ? sql`1 = 1` : sql`promo.id = ${promoId}`}
     ORDER BY promo.starts_on DESC, promo.name COLLATE NOCASE ASC, promo.id ASC
  `);
}

function branchIdsByPromo(executor: Executor, promoIds: string[]): Map<string, string[]> {
  const index = new Map<string, string[]>();
  if (promoIds.length === 0) {
    return index;
  }
  const rows = executor
    .select({
      promoId: promoBranches.promoId,
      branchId: promoBranches.branchId,
      code: branches.code,
    })
    .from(promoBranches)
    .innerJoin(branches, eq(branches.id, promoBranches.branchId))
    .where(inArray(promoBranches.promoId, promoIds))
    .orderBy(asc(branches.code))
    .all();
  for (const row of rows) {
    index.set(row.promoId, [...(index.get(row.promoId) ?? []), row.branchId]);
  }
  return index;
}

function toRecord(row: PromoRow, branchIds: string[]): PromoRecord {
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
    isActive: row.isActive === 1,
    branchIds,
    claimsUsed: row.claimsUsed,
    discountGivenAmount: row.discountGivenAmount,
    limitReachedOn: row.limitReachedOn,
  };
}

export function listPromoRecords(executor: Executor): PromoRecord[] {
  const rows = selectPromoRows(executor, null);
  const byPromo = branchIdsByPromo(
    executor,
    rows.map((row) => row.id),
  );
  return rows.map((row) => toRecord(row, byPromo.get(row.id) ?? []));
}

export function findPromoRecord(executor: Executor, promoId: string): PromoRecord | null {
  const row = selectPromoRows(executor, promoId)[0];
  if (!row) {
    return null;
  }
  return toRecord(row, branchIdsByPromo(executor, [row.id]).get(row.id) ?? []);
}

/** FR-55: the name is unique, case-insensitively, as `promos_name_unique` enforces. */
export function findPromoIdByName(executor: Executor, name: string): string | null {
  const row = executor
    .select({ id: promos.id })
    .from(promos)
    .where(sql`${promos.name} = ${name} COLLATE NOCASE`)
    .get();
  return row?.id ?? null;
}

export type NewPromo = {
  id: string;
  name: string;
  terms: string;
  rule: PromoRule;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
};

export function insertPromo(tx: Executor, promo: NewPromo, now: Date): void {
  tx.insert(promos)
    .values({
      id: promo.id,
      name: promo.name,
      terms: promo.terms,
      ruleType: promo.rule.type,
      ruleValue: promo.rule.value,
      startsOn: promo.startsOn,
      endsOn: promo.endsOn,
      maxClaims: promo.maxClaims,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

export type PromoFields = {
  name?: string;
  terms?: string;
  rule?: PromoRule;
  startsOn?: string;
  endsOn?: string;
  maxClaims?: number;
  isActive?: boolean;
};

export function updatePromoRow(
  tx: Executor,
  promoId: string,
  fields: PromoFields,
  now: Date,
): void {
  tx.update(promos)
    .set({
      ...(fields.name === undefined ? {} : { name: fields.name }),
      ...(fields.terms === undefined ? {} : { terms: fields.terms }),
      ...(fields.rule === undefined
        ? {}
        : { ruleType: fields.rule.type, ruleValue: fields.rule.value }),
      ...(fields.startsOn === undefined ? {} : { startsOn: fields.startsOn }),
      ...(fields.endsOn === undefined ? {} : { endsOn: fields.endsOn }),
      ...(fields.maxClaims === undefined ? {} : { maxClaims: fields.maxClaims }),
      ...(fields.isActive === undefined ? {} : { isActive: fields.isActive }),
      updatedAt: now,
    })
    .where(eq(promos.id, promoId))
    .run();
}

/**
 * The branch set of a promo, rewritten whole. Only reachable for a claim-free promo (FR-55),
 * which is why the delete is safe: no claim can be left pointing at a branch the promo no
 * longer applies to, and invariant M would catch it if one were.
 */
export function replacePromoBranches(tx: Executor, promoId: string, branchIds: string[]): void {
  tx.delete(promoBranches).where(eq(promoBranches.promoId, promoId)).run();
  tx.insert(promoBranches)
    .values(branchIds.map((branchId) => ({ promoId, branchId })))
    .run();
}

export function countPromos(executor: Executor): number {
  return executor.get<{ total: number }>(sql`SELECT COUNT(*) AS total FROM promos`)?.total ?? 0;
}

export function countPromoClaims(executor: Executor, promoId: string): number {
  return (
    executor.get<{ total: number }>(
      sql`SELECT COUNT(*) AS total FROM promo_claims WHERE promo_id = ${promoId}`,
    )?.total ?? 0
  );
}

export type PromoClaimOutcome =
  { applied: true; claimsUsed: number } | { applied: false; claimsUsed: number };

export type NewPromoClaim = {
  promoId: string;
  branchId: string;
  saleId: string;
  userId: string;
  discountAmount: number;
  businessDate: BusinessDate;
  now: Date;
};

/**
 * FR-56: records one claim, or records nothing and says so.
 *
 * Every condition is in the statement's `WHERE`, so the count against the maximum and the
 * insert cannot be separated by another writer: `writeTransaction` holds SQLite's write lock
 * (`BEGIN IMMEDIATE`) for the whole sale, and this statement would still be safe without it.
 * `changes === 0` means a condition failed; the caller reads the promo again to name which
 * one, exactly as `applyPettyCashEntry` returns the balance it refused to go below.
 *
 * The claim is inserted after the sale row, because `sale_id` is a foreign key to it, and
 * inside the sale's transaction, so a claim can never exist without its sale.
 */
export function applyPromoClaim(tx: Executor, input: NewPromoClaim): PromoClaimOutcome {
  const result = tx.run(sql`
    INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount, created_at)
    SELECT promo.id, ${input.branchId}, ${input.saleId}, ${input.userId},
           ${input.discountAmount}, ${input.now.getTime()}
      FROM promos AS promo
     WHERE promo.id = ${input.promoId}
       AND promo.is_active = 1
       AND ${input.businessDate} >= promo.starts_on
       AND ${input.businessDate} <= promo.ends_on
       AND EXISTS (SELECT 1 FROM promo_branches AS link
                    WHERE link.promo_id = promo.id AND link.branch_id = ${input.branchId})
       AND (SELECT COUNT(*) FROM promo_claims AS claim WHERE claim.promo_id = promo.id)
           < promo.max_claims
  `);
  const claimsUsed = countPromoClaims(tx, input.promoId);
  return { applied: result.changes === 1, claimsUsed };
}

/* -------------------------------------------------------------------------- */
/* Reads for the screens and the report                                       */
/* -------------------------------------------------------------------------- */

export function listBranchRefs(executor: Executor): PromoBranchRef[] {
  return executor
    .select({
      id: branches.id,
      code: branches.code,
      name: branches.name,
      isActive: branches.isActive,
    })
    .from(branches)
    .orderBy(asc(branches.code))
    .all();
}

export type StaffPromoRow = {
  id: string;
  name: string;
  terms: string;
  ruleType: PromoRuleType;
  ruleValue: number;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
  claimsUsed: number;
  claimsAtThisBranch: number;
};

/**
 * FR-56: the promos active today for one branch, with their terms. Rule S: the branch
 * predicate is built here, not by the caller.
 *
 * A promo that has reached its maximum is **kept** in the list: plan 13.7 shows the row in
 * `ink-muted` with "the limit has been reached" rather than hiding it, because a customer may
 * still arrive with the post in their hand and the staff member needs to be able to say why.
 */
export function listActivePromosForBranch(
  executor: Executor,
  branchId: string,
  today: BusinessDate,
): StaffPromoRow[] {
  return executor.all<StaffPromoRow>(sql`
    SELECT promo.id, promo.name, promo.terms,
           promo.rule_type AS ruleType, promo.rule_value AS ruleValue,
           promo.starts_on AS startsOn, promo.ends_on AS endsOn,
           promo.max_claims AS maxClaims,
           (SELECT COUNT(*) FROM promo_claims AS claim WHERE claim.promo_id = promo.id)
             AS claimsUsed,
           (SELECT COUNT(*) FROM promo_claims AS claim
             WHERE claim.promo_id = promo.id AND claim.branch_id = ${branchId})
             AS claimsAtThisBranch
      FROM promos AS promo
      JOIN promo_branches AS link ON link.promo_id = promo.id
     WHERE link.branch_id = ${branchId}
       AND promo.is_active = 1
       AND ${today} >= promo.starts_on
       AND ${today} <= promo.ends_on
     ORDER BY promo.name COLLATE NOCASE ASC, promo.id ASC
  `);
}

/** FR-57: claims and the rupiah given away, per branch, for one promo. */
export function listClaimsByBranch(executor: Executor, promoId: string): PromoClaimRow[] {
  return executor.all<PromoClaimRow>(sql`
    SELECT branches.id AS branchId, branches.code AS branchCode, branches.name AS branchName,
           branches.is_active AS isActive,
           (SELECT COUNT(*) FROM promo_claims AS claim
             WHERE claim.promo_id = ${promoId} AND claim.branch_id = branches.id) AS claimCount,
           COALESCE((SELECT SUM(claim.discount_amount) FROM promo_claims AS claim
                      WHERE claim.promo_id = ${promoId} AND claim.branch_id = branches.id), 0)
             AS discountGivenAmount
      FROM branches
      JOIN promo_branches AS link ON link.branch_id = branches.id
     WHERE link.promo_id = ${promoId}
     ORDER BY branches.code ASC
  `);
}

/**
 * Plan 13.25: the other promos that share a branch with this one and overlap its dates. Two
 * overlapping promos are allowed (flow 8 1b) — a sale may still use only one — so this is a
 * warning the owner reads, never a refusal.
 */
export function listPromoOverlaps(
  executor: Executor,
  promoId: string,
): { promoId: string; promoName: string; branchName: string }[] {
  return executor.all(sql`
    SELECT DISTINCT other.id AS promoId, other.name AS promoName, branches.name AS branchName
      FROM promos AS promo
      JOIN promo_branches AS link ON link.promo_id = promo.id
      JOIN promo_branches AS otherLink ON otherLink.branch_id = link.branch_id
      JOIN promos AS other ON other.id = otherLink.promo_id
      JOIN branches ON branches.id = link.branch_id
     WHERE promo.id = ${promoId}
       AND other.id <> promo.id
       AND other.is_active = 1
       AND other.starts_on <= promo.ends_on
       AND other.ends_on >= promo.starts_on
     ORDER BY other.name COLLATE NOCASE ASC, branches.code ASC
  `);
}

/** The figure band of plan 13.25: running today, and this calendar month's claims. */
export function readPromoFigures(
  executor: Executor,
  today: BusinessDate,
  monthStart: BusinessDate,
): { runningToday: number; claimsThisMonth: number; discountThisMonthAmount: number } {
  const row = executor.get<{
    runningToday: number;
    claimsThisMonth: number;
    discountThisMonthAmount: number;
  }>(sql`
    SELECT (SELECT COUNT(*) FROM promos AS promo
             WHERE promo.is_active = 1
               AND ${today} >= promo.starts_on AND ${today} <= promo.ends_on
               AND (SELECT COUNT(*) FROM promo_claims AS claim
                     WHERE claim.promo_id = promo.id) < promo.max_claims) AS runningToday,
           (SELECT COUNT(*) FROM promo_claims AS claim
              JOIN sales AS sale ON sale.id = claim.sale_id
             WHERE sale.business_date BETWEEN ${monthStart} AND ${today}) AS claimsThisMonth,
           COALESCE((SELECT SUM(claim.discount_amount) FROM promo_claims AS claim
                       JOIN sales AS sale ON sale.id = claim.sale_id
                      WHERE sale.business_date BETWEEN ${monthStart} AND ${today}), 0)
             AS discountThisMonthAmount
  `);
  return row ?? { runningToday: 0, claimsThisMonth: 0, discountThisMonthAmount: 0 };
}

/** Which of the named branches exist and are active, for the create and edit forms (FR-38). */
export function findBranchStates(
  executor: Executor,
  branchIds: string[],
): { id: string; isActive: boolean }[] {
  if (branchIds.length === 0) {
    return [];
  }
  return executor
    .select({ id: branches.id, isActive: branches.isActive })
    .from(branches)
    .where(inArray(branches.id, branchIds))
    .all();
}

/** The claim of one sale, for the receipt and the transaction detail. */
export function findClaimForSale(
  executor: Executor,
  saleId: string,
): { promoId: string; promoName: string; discountAmount: number } | null {
  const row = executor
    .select({
      promoId: promoClaims.promoId,
      promoName: promos.name,
      discountAmount: promoClaims.discountAmount,
    })
    .from(promoClaims)
    .innerJoin(promos, eq(promos.id, promoClaims.promoId))
    .where(eq(promoClaims.saleId, saleId))
    .get();
  return row ?? null;
}

/** Used by the seed tests and the integrity tests: the claims of one promo at one branch. */
export function countClaimsAt(executor: Executor, promoId: string, branchId: string): number {
  return (
    executor.get<{ total: number }>(
      sql`SELECT COUNT(*) AS total FROM promo_claims
           WHERE promo_id = ${promoId} AND branch_id = ${branchId}`,
    )?.total ?? 0
  );
}

/** Every promo id the given branch is listed for, whatever its period or state. */
export function listPromoIdsForBranch(executor: Executor, branchId: string): string[] {
  return executor
    .select({ promoId: promoBranches.promoId })
    .from(promoBranches)
    .where(and(eq(promoBranches.branchId, branchId)))
    .all()
    .map((row) => row.promoId);
}

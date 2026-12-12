import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { DomainError, validationError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import {
  isPromoClaimable,
  isPromoEditable,
  promoDiscount,
  promoStatus,
  type PromoRefusalReason,
} from '@/domain/promo';
import type { BusinessDate } from '@/domain/time';
import { appendActivity } from '@/features/activity/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import { promoCaption } from './caption';
import { appendPromoLimitReached } from './notifications';
import {
  applyPromoClaim,
  findBranchStates,
  findPromoIdByName,
  findPromoRecord,
  insertPromo,
  listBranchRefs,
  replacePromoBranches,
  updatePromoRow,
  type PromoRecord,
} from './repository';
import {
  PROMO_EDIT_FIELDS,
  type CreatePromoRequest,
  type PromoResponse,
  type PromoView,
  type UpdatePromoRequest,
} from './schema';

/**
 * The promo use cases (FR-55 to FR-57). Creating and editing are each one `BEGIN IMMEDIATE`
 * transaction; the claim is **not** a use case of its own — it runs inside the sale's
 * transaction, because FR-56 says a claim exists only as part of a stored sale.
 *
 * Nothing here makes an outbound request, and nothing could: ESLint forbids `fetch` and the
 * Node HTTP modules under `src/features` and `src/lib`, and there is no code path that would
 * want one. "Promo Instagram" means the owner posts the caption by hand (FR-57).
 */

/** FR-34, architecture 10.3: at most 50 promos between two resets. */
export const MAX_PROMOS = 50;

/** The branch names a promo applies to, in code order, for the caption and the view. */
function branchRefsOf(tx: Executor, promo: PromoRecord) {
  const all = listBranchRefs(tx);
  return promo.branchIds
    .map((branchId) => all.find((branch) => branch.id === branchId))
    .filter((branch): branch is (typeof all)[number] => branch !== undefined);
}

export function toPromoView(
  tx: Executor,
  promo: PromoRecord,
  today: BusinessDate,
): { view: PromoView; branchNames: string[] } {
  const branches = branchRefsOf(tx, promo);
  return {
    view: {
      id: promo.id,
      name: promo.name,
      terms: promo.terms,
      rule: promo.rule,
      startsOn: promo.startsOn,
      endsOn: promo.endsOn,
      maxClaims: promo.maxClaims,
      isActive: promo.isActive,
      branches,
      claimsUsed: promo.claimsUsed,
      claimsLeft: Math.max(0, promo.maxClaims - promo.claimsUsed),
      discountGivenAmount: promo.discountGivenAmount,
      status: promoStatus(promo, today, promo.claimsUsed),
      isEditable: isPromoEditable(promo.claimsUsed),
      limitReachedOn: promo.limitReachedOn,
    },
    branchNames: branches.map((branch) => branch.name),
  };
}

function readBack(
  tx: Executor,
  promoId: string,
  today: BusinessDate,
  locale: Locale,
): PromoResponse {
  const record = findPromoRecord(tx, promoId);
  if (!record) {
    throw new Error('The promo that was just written could not be read back');
  }
  const { view, branchNames } = toPromoView(tx, record, today);
  return { promo: view, caption: promoCaption(view, branchNames, locale) };
}

/** FR-55: the name is unique, case-insensitively, across every promo. */
function assertNameFree(tx: Executor, name: string, ownPromoId: string | null): void {
  const holder = findPromoIdByName(tx, name);
  if (holder !== null && holder !== ownPromoId) {
    throw validationError({ name: 'name_taken' });
  }
}

/**
 * FR-55, FR-38: every branch named must exist and be active. An unknown branch is `404`, as
 * naming any unknown record is; an inactive one is refused in words, because a promo for a
 * branch that accepts no sale could never be claimed there.
 */
function assertBranchesUsable(tx: Executor, branchIds: string[]): void {
  const found = findBranchStates(tx, branchIds);
  if (found.length !== branchIds.length) {
    throw new DomainError('not_found');
  }
  if (found.some((branch) => !branch.isActive)) {
    throw validationError({ branchIds: 'branch_inactive' });
  }
}

export function createPromo(
  input: CreatePromoRequest,
  actor: Actor,
  locale: Locale,
  clock: Clock,
  today: BusinessDate,
): { result: PromoResponse; replayed: boolean } {
  return writeTransaction((tx) => {
    const existing = findPromoRecord(tx, input.id);
    if (existing) {
      return { result: readBack(tx, input.id, today, locale), replayed: true };
    }

    const now = clock.now();
    consumeCap(tx, 'promos', now);
    assertNameFree(tx, input.name, null);
    assertBranchesUsable(tx, input.branchIds);

    insertPromo(
      tx,
      {
        id: input.id,
        name: input.name,
        terms: input.terms,
        rule: input.rule,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        maxClaims: input.maxClaims,
      },
      now,
    );
    replacePromoBranches(tx, input.id, input.branchIds);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      // A promo spans one or more branches, so no single branch owns the entry.
      branchId: null,
      action: 'promo_created',
      recordKind: 'promo',
      recordId: input.id,
      now,
    });
    return { result: readBack(tx, input.id, today, locale), replayed: false };
  });
}

/**
 * FR-55: the owner edits a promo until its first claim, and may deactivate it for ever after.
 *
 * The rule is enforced here, on the server, from the stored claim count — not by hiding the
 * form. An edit of a claimed promo answers `409 promo_has_claims` and changes nothing, and so
 * does an attempt to switch a claimed promo back on: what the claims were earned under must
 * stay readable exactly as it was.
 */
export function updatePromo(
  promoId: string,
  input: UpdatePromoRequest,
  actor: Actor,
  locale: Locale,
  clock: Clock,
  today: BusinessDate,
): PromoResponse {
  return writeTransaction((tx) => {
    const current = findPromoRecord(tx, promoId);
    if (!current) {
      throw new DomainError('not_found');
    }

    const editsRequested = PROMO_EDIT_FIELDS.some((field) => input[field] !== undefined);
    if (!isPromoEditable(current.claimsUsed) && (editsRequested || input.isActive === true)) {
      throw new DomainError('promo_has_claims');
    }

    const startsOn = input.startsOn ?? current.startsOn;
    const endsOn = input.endsOn ?? current.endsOn;
    if (endsOn < startsOn) {
      throw validationError({ endsOn: 'range_end_before_start' });
    }
    if (input.name !== undefined) {
      assertNameFree(tx, input.name, promoId);
    }
    if (input.branchIds !== undefined) {
      assertBranchesUsable(tx, input.branchIds);
    }

    const now = clock.now();
    updatePromoRow(tx, promoId, input, now);
    if (input.branchIds !== undefined) {
      replacePromoBranches(tx, promoId, input.branchIds);
    }
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: input.isActive === false && !editsRequested ? 'promo_deactivated' : 'promo_updated',
      recordKind: 'promo',
      recordId: promoId,
      now,
    });
    return readBack(tx, promoId, today, locale);
  });
}

/* -------------------------------------------------------------------------- */
/* The claim, inside the sale's transaction (FR-56)                           */
/* -------------------------------------------------------------------------- */

export type PromoClaimPlan = { promo: PromoRecord; discountAmount: number };

/** FR-56: the refusal that names its reason and carries the figures the message states. */
function refused(promo: PromoRecord, reason: PromoRefusalReason): DomainError {
  return new DomainError('promo_refused', {
    details: {
      kind: 'promo_refused',
      reason,
      promoName: promo.name,
      startsOn: promo.startsOn,
      endsOn: promo.endsOn,
      maxClaims: promo.maxClaims,
    },
  });
}

/**
 * FR-56, first half: may this branch claim this promo today, and what would it give away?
 *
 * Called by `checkout.completeSale` **inside its transaction**, before the sale row is
 * written, because the sale stores the promo discount and the totals are computed from it.
 * `isPromoClaimable` names the reason, which is what the screen shows.
 */
export function preparePromoClaim(
  tx: Executor,
  input: {
    promoId: string;
    branchId: string;
    businessDate: BusinessDate;
    subtotalAmount: number;
  },
): PromoClaimPlan {
  const promo = findPromoRecord(tx, input.promoId);
  if (!promo) {
    // An unknown promo is answered exactly like any unknown record (FR-41).
    throw new DomainError('not_found');
  }
  const decision = isPromoClaimable(promo, input.branchId, input.businessDate, promo.claimsUsed);
  if (!decision.ok) {
    throw refused(promo, decision.reason);
  }
  return { promo, discountAmount: promoDiscount(promo.rule, input.subtotalAmount) };
}

/**
 * FR-56, second half: records the claim, or records nothing and refuses with the reason named.
 *
 * Runs after the sale row exists — `promo_claims.sale_id` is a foreign key to it — and inside
 * the sale's transaction, so anything thrown here rolls the whole sale back. A claim can
 * therefore never exist without its sale, and a sale can never carry a promo discount without
 * its claim: the two halves invariant M checks.
 *
 * The write is a guarded conditional insert, the discipline of `cash.applyPettyCashEntry` and
 * `supply.applySupplyMovement`: every condition FR-56 states, the count against the maximum
 * included, is in the `WHERE` of one statement, so no two sales can take the same last claim.
 * When it writes nothing the promo is read again and whatever changed is named; if nothing
 * appears to have changed the answer is `limit_reached`, because the count is the only
 * condition another writer in the same instant can have moved.
 */
export function recordPromoClaim(
  tx: Executor,
  input: {
    plan: PromoClaimPlan;
    branchId: string;
    branchName: string;
    saleId: string;
    businessDate: BusinessDate;
    actor: Actor;
    locale: Locale;
    now: Date;
  },
): { promoId: string; promoName: string; discountAmount: number; limitReached: boolean } {
  const { promo, discountAmount } = input.plan;
  // FR-34, architecture 6.6 step 7: the claim is one of the capped areas of its own, so a
  // demo that has been filled with claims refuses the next one rather than growing for ever.
  consumeCap(tx, 'promo_claims', input.now);
  const outcome = applyPromoClaim(tx, {
    promoId: promo.id,
    branchId: input.branchId,
    saleId: input.saleId,
    userId: input.actor.userId,
    discountAmount,
    businessDate: input.businessDate,
    now: input.now,
  });
  if (!outcome.applied) {
    const fresh = findPromoRecord(tx, promo.id);
    if (!fresh) {
      throw new DomainError('not_found');
    }
    const second = isPromoClaimable(fresh, input.branchId, input.businessDate, fresh.claimsUsed);
    throw refused(fresh, second.ok ? 'limit_reached' : second.reason);
  }

  // The claim that reached the maximum is the one that notifies the owner (architecture 10.4).
  const limitReached = outcome.claimsUsed >= promo.maxClaims;
  if (limitReached) {
    appendPromoLimitReached(
      tx,
      { id: promo.id, name: promo.name, maxClaims: promo.maxClaims },
      { branchName: input.branchName, businessDate: input.businessDate },
      input.locale,
      input.now,
    );
  }
  return { promoId: promo.id, promoName: promo.name, discountAmount, limitReached };
}

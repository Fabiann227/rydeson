import { z } from 'zod';
import { ACTIVITY_ACTIONS, type ActivityAction, type ActivityRecordKind } from '@/domain/activity';
import { isUuid } from '@/domain/ids';
import type { Role } from '@/domain/permissions';
import { isBusinessDate } from '@/domain/time';

/** FR-61: "50 per page", in words. */
export const ACTIVITY_PAGE_SIZE = 50;

const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/**
 * The URL parameters of `/log-aktivitas` (FR-61). `strictObject`, so a parameter nobody
 * declared is refused rather than ignored: the screen is read-only and every filter it has
 * is named here, and a typo in a hand-edited URL should show the range error rather than
 * quietly widen the result.
 *
 * `cabang` is **not** here. The branch scope is resolved from it by `readBranchScope`
 * against the branches the actor may see, and reaches the query as a `BranchScope`
 * (ADR 0010), so no branch id is ever read straight out of the URL into a predicate.
 */
export const activityListParamsSchema = z.strictObject({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  action: z.enum(ACTIVITY_ACTIONS).optional(),
  actorUserId: z.string().refine(isUuid, 'invalid_format').optional(),
  page: z.coerce.number().int().min(1).max(10_000).optional(),
});
export type ActivityListParams = z.infer<typeof activityListParamsSchema>;

/**
 * Where an entry happened. The database has one nullable `branch_id`, and the two meanings
 * of a null are told apart by the action: an action in `BUSINESS_WIDE_ACTIONS` is about the
 * business as a whole, and any other null is the central store — a supply movement at
 * `stock_location = 'central'` belongs to no branch (04-ui-plan.md 13.27 asks for both
 * words, and this is what distinguishes them without a second column).
 */
export type ActivityPlace =
  | { kind: 'branch'; branchId: string; branchName: string }
  | { kind: 'central' }
  | { kind: 'business' };

/**
 * One row of the log as the owner reads it.
 *
 * `actorName` is the account's **display name** and nothing else: `users.sign_in_name` is an
 * address and never leaves the sign-in page and the staff admin screens (NFR-7, BR-6).
 */
export type ActivityEntryView = {
  id: number;
  /** ISO 8601 UTC. */
  at: string;
  actorUserId: string;
  actorName: string;
  actorRole: Role;
  place: ActivityPlace;
  action: ActivityAction;
  recordKind: ActivityRecordKind;
  recordId: string | null;
};

/** One option of the "Akun" filter: an account that really appears in the log. */
export type ActivityActorOption = { userId: string; displayName: string; role: Role };

export type ActivityList = {
  range: { from: string; to: string };
  action: ActivityAction | null;
  actorUserId: string | null;
  /** The branch the list is scoped to, or `null` for every branch the actor may see. */
  branchId: string | null;
  /**
   * The page actually shown. A request for a page past the last one is served the last page
   * rather than an empty one, and `pageRequested` says what was asked for, so the screen can
   * say that the address was adjusted instead of showing an impossible range.
   */
  page: number;
  pageRequested: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Figure band (04-ui-plan.md 13.27): distinct accounts and distinct actions in range. */
  actorCount: number;
  actionCount: number;
  actors: ActivityActorOption[];
  items: ActivityEntryView[];
};

import { z } from 'zod';
import { isUuid } from '@/domain/ids';
import {
  MAX_PROMO_AMOUNT,
  MAX_PROMO_CLAIMS,
  MAX_PROMO_NAME_LENGTH,
  MAX_PROMO_PERCENT,
  MAX_PROMO_TERMS_LENGTH,
  MIN_PROMO_AMOUNT,
  MIN_PROMO_CLAIMS,
  MIN_PROMO_NAME_LENGTH,
  MIN_PROMO_PERCENT,
  MIN_PROMO_TERMS_LENGTH,
  type PromoRule,
  type PromoStatus,
} from '@/domain/promo';
import { isBusinessDate } from '@/domain/time';

/**
 * The request and response shapes of `features/promos` (FR-55 to FR-57).
 *
 * Every object is a `strictObject`, so an unexpected property is **refused** with
 * `422 validation_failed` rather than ignored. There is no property anywhere in this file for
 * an image, a schedule, an Instagram handle, a token or a metric: the application publishes
 * nothing, and the shape is where that starts (FR-57, ADR 0009).
 */
const uuidSchema = z.string().refine(isUuid, 'invalid_format');
const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. */
const PROMO_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]*$/u;
const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

/**
 * The length is measured **after** the spaces are collapsed, which is the string the
 * database stores and the one its CHECK measures, so the form and the column can never
 * disagree about a name of exactly 60 characters.
 */
const freeText = (minimum: number, maximum: number) =>
  z
    .string()
    .transform(collapseSpaces)
    .pipe(
      z
        .string()
        .min(minimum)
        .max(maximum)
        .refine((value) => PROMO_CHARACTERS.test(value), 'invalid_characters'),
    );

export const promoNameSchema = freeText(MIN_PROMO_NAME_LENGTH, MAX_PROMO_NAME_LENGTH);
/**
 * The terms are prose the customer reads in the Instagram post and the staff member reads at
 * the counter, so they are longer and keep the same allow-list: no markup, no links.
 */
export const promoTermsSchema = freeText(MIN_PROMO_TERMS_LENGTH, MAX_PROMO_TERMS_LENGTH);

/** FR-55: an integer percentage 1–100 **or** a rupiah amount 1–10.000.000, never both. */
export const promoRuleSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('percent'),
    value: z.int().min(MIN_PROMO_PERCENT).max(MAX_PROMO_PERCENT),
  }),
  z.strictObject({
    type: z.literal('amount'),
    value: z.int().min(MIN_PROMO_AMOUNT).max(MAX_PROMO_AMOUNT),
  }),
]);

export const maxClaimsSchema = z.int().min(MIN_PROMO_CLAIMS).max(MAX_PROMO_CLAIMS);

/** One or more branches, each named once (FR-55). The upper bound is the branch cap. */
export const branchIdsSchema = z
  .array(uuidSchema)
  .min(1)
  .max(8)
  .refine((ids) => new Set(ids).size === ids.length, 'duplicate');

const periodFields = {
  startsOn: businessDateSchema,
  endsOn: businessDateSchema,
};

/** FR-55: the end is never before the start; the column's CHECK says the same. */
const endsAfterStart = (body: { startsOn?: string; endsOn?: string }) =>
  body.startsOn === undefined || body.endsOn === undefined || body.endsOn >= body.startsOn;

export const createPromoRequestSchema = z
  .strictObject({
    /** Client-generated UUID: resending the same request creates the promo once (FR-17). */
    id: uuidSchema,
    name: promoNameSchema,
    terms: promoTermsSchema,
    rule: promoRuleSchema,
    ...periodFields,
    branchIds: branchIdsSchema,
    maxClaims: maxClaimsSchema,
  })
  .refine(endsAfterStart, { error: 'range_end_before_start', path: ['endsOn'] });
export type CreatePromoRequest = z.infer<typeof createPromoRequestSchema>;

/**
 * FR-55: `{ isActive: false }` alone is the deactivation, which stays available for ever.
 * Everything else is an edit, and an edit is refused with `409 promo_has_claims` once the
 * promo has been claimed — the service decides that, not this schema, because the schema
 * cannot see the claims.
 */
export const updatePromoRequestSchema = z
  .strictObject({
    name: promoNameSchema,
    terms: promoTermsSchema,
    rule: promoRuleSchema,
    ...periodFields,
    branchIds: branchIdsSchema,
    maxClaims: maxClaimsSchema,
    isActive: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'required')
  .refine(endsAfterStart, { error: 'range_end_before_start', path: ['endsOn'] });
export type UpdatePromoRequest = z.infer<typeof updatePromoRequestSchema>;

/** Which fields of an update are an edit rather than the deactivation FR-55 always allows. */
export const PROMO_EDIT_FIELDS = [
  'name',
  'terms',
  'rule',
  'startsOn',
  'endsOn',
  'branchIds',
  'maxClaims',
] as const;

/* -------------------------------------------------------------------------- */
/* Response shapes                                                            */
/* -------------------------------------------------------------------------- */

export type PromoBranchRef = { id: string; code: string; name: string; isActive: boolean };

/**
 * A promo as the owner reads it (FR-55, FR-57). **No cost field exists on this shape**, and
 * none could be useful: a promo gives money away, it does not cost goods (architecture 8.4).
 */
export type PromoView = {
  id: string;
  name: string;
  terms: string;
  rule: PromoRule;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
  isActive: boolean;
  branches: PromoBranchRef[];
  claimsUsed: number;
  claimsLeft: number;
  /** The rupiah the promo has given away over every claim, void sales included (FR-29). */
  discountGivenAmount: number;
  status: PromoStatus;
  /** FR-55: false once the first claim exists. Only deactivation is still open. */
  isEditable: boolean;
  /** The business date the maximum was reached, or `null` while it has not been. */
  limitReachedOn: string | null;
};

export type PromoResponse = { promo: PromoView; caption: string };

/** One row of the claim report: FR-57's "claims and the rupiah given per branch". */
export type PromoClaimRow = {
  branchId: string;
  branchCode: string;
  branchName: string;
  isActive: boolean;
  claimCount: number;
  discountGivenAmount: number;
};

/** What `/promo` renders (plan 13.25). */
export type PromoList = {
  businessDate: string;
  promos: PromoView[];
  /** The branches the form offers; an inactive one cannot be chosen (FR-38). */
  branches: PromoBranchRef[];
  limits: { maxPromos: number };
  /** The figure band of plan 13.25, over the current calendar month. */
  figures: { runningToday: number; claimsThisMonth: number; discountThisMonthAmount: number };
};

/** What `/promo/[id]` renders: the promo, its copy-ready caption and its claim report. */
export type PromoDetail = {
  businessDate: string;
  promo: PromoView;
  /** Derived at read time by `promoCaption`, never stored (ADR 0009, integration 3). */
  caption: string;
  claimsByBranch: PromoClaimRow[];
  /** Other promos running at a shared branch on an overlapping date (plan 13.25, flow 8 1b). */
  overlaps: { promoId: string; promoName: string; branchName: string }[];
  branches: PromoBranchRef[];
};

/**
 * A promo as staff read it at Kasir and on Klaim Promo (FR-56). It carries the terms, the
 * rule and how much of the maximum is left — and **no cost field**, like every other
 * staff-reachable shape (architecture 8.4 mechanism 1).
 */
export type PromoForStaff = {
  id: string;
  name: string;
  terms: string;
  rule: PromoRule;
  startsOn: string;
  endsOn: string;
  maxClaims: number;
  claimsUsed: number;
  claimsLeft: number;
  /** How many of those claims were recorded at this branch (plan 13.7). */
  claimsAtThisBranch: number;
};

/** What `/klaim-promo` renders (plan 13.7). */
export type ClaimPromoSheet = {
  branch: { id: string; name: string; code: string };
  businessDate: string;
  /** Running today at this branch, including those that have reached their limit. */
  promos: PromoForStaff[];
};

import { z } from 'zod';
import { isBranchCode, normaliseBranchCode } from '@/domain/branch';
import { isUuid } from '@/domain/ids';

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. */
const NAME_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]+$/u;
const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

const freeText = (minimum: number, maximum: number) =>
  z
    .string()
    .transform(collapseSpaces)
    .pipe(
      z
        .string()
        .min(minimum)
        .max(maximum)
        .refine((value) => NAME_CHARACTERS.test(value), 'invalid_characters'),
    );

export const uuidSchema = z.string().refine(isUuid, 'invalid_format');
export const branchNameSchema = freeText(2, 60);
export const branchCitySchema = freeText(2, 60);

/** Stored upper case; `CENTRAL` is refused so a code can never collide with the central store. */
export const branchCodeSchema = z
  .string()
  .transform(normaliseBranchCode)
  .pipe(z.string().refine(isBranchCode, 'invalid_format'));

const taxRateSchema = z.int().min(1).max(25);

export const createBranchRequestSchema = z.strictObject({
  /** Client-generated UUID: resending the same request creates the branch once (FR-17). */
  id: uuidSchema,
  code: branchCodeSchema,
  name: branchNameSchema,
  city: branchCitySchema,
  taxEnabled: z.boolean(),
  taxRatePercent: taxRateSchema,
});
export type CreateBranchRequest = z.infer<typeof createBranchRequestSchema>;

/** The code is fixed at creation: it is printed on every transaction number (ADR 0011). */
export const updateBranchRequestSchema = z
  .strictObject({
    name: branchNameSchema,
    city: branchCitySchema,
    isActive: z.boolean(),
    taxEnabled: z.boolean(),
    taxRatePercent: taxRateSchema,
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'required');
export type UpdateBranchRequest = z.infer<typeof updateBranchRequestSchema>;

export type Branch = {
  id: string;
  code: string;
  name: string;
  city: string;
  isActive: boolean;
  /** A seeded branch: a visitor may rename it but not deactivate or delete it. */
  isProtected: boolean;
  tax: { enabled: boolean; ratePercent: number };
};

export type BranchWithCounts = Branch & {
  staffCount: number;
  saleCount: number;
  /** False when the branch has no sale, staff account, stock movement or cash record. */
  hasRecords: boolean;
};

export type BranchList = {
  branches: BranchWithCounts[];
  limits: { maxBranches: number };
};

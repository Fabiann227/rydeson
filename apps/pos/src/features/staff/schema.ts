import { z } from 'zod';
import { isUuid } from '@/domain/ids';

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. */
const NAME_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]+$/u;
const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

export const uuidSchema = z.string().refine(isUuid, 'invalid_format');

export const displayNameSchema = z
  .string()
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .min(2)
      .max(60)
      .refine((value) => NAME_CHARACTERS.test(value), 'invalid_characters'),
  );

/** Lower case, no spaces, 3–120 characters, as the column's CHECK requires. */
export const signInNameSchema = z
  .string()
  .transform((value) => value.trim().toLowerCase())
  .pipe(
    z
      .string()
      .min(3)
      .max(120)
      .refine((value) => !/\s/.test(value), 'invalid_format'),
  );

/**
 * `role` is deliberately absent from every request schema: `POST /api/v1/staff` always writes
 * `role = 'staff'`, and the partial unique index allows exactly one owner row, so no request
 * can create or escalate to an owner (architecture 10.1).
 */
export const createStaffRequestSchema = z.strictObject({
  id: uuidSchema,
  displayName: displayNameSchema,
  signInName: signInNameSchema,
  branchId: uuidSchema,
  password: z.string().min(8).max(200),
});
export type CreateStaffRequest = z.infer<typeof createStaffRequestSchema>;

export const updateStaffRequestSchema = z
  .strictObject({
    displayName: displayNameSchema,
    /** FR-40: moving a staff member changes what they create and read from the next request. */
    branchId: uuidSchema,
    isActive: z.boolean(),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'required');
export type UpdateStaffRequest = z.infer<typeof updateStaffRequestSchema>;

/** No password hash and no password ever leaves the server. */
export type StaffAccount = {
  id: string;
  displayName: string;
  signInName: string;
  role: 'owner' | 'staff';
  branchId: string | null;
  branchName: string | null;
  isActive: boolean;
  /** A seeded account: a visitor may rename it but not deactivate it. */
  isProtected: boolean;
};

export type StaffAccountList = {
  accounts: StaffAccount[];
  limits: { maxAccounts: number };
};

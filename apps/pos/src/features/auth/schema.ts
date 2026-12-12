import { z } from 'zod';
import { ROLES } from '@/domain/permissions';

export const signInNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(120)
  .refine((value) => !value.includes(' '), 'invalid_format');

export const passwordSchema = z.string().min(8).max(200);

export const signInRequestSchema = z.strictObject({
  signInName: signInNameSchema,
  password: z.string().min(1).max(200),
});
export type SignInRequest = z.infer<typeof signInRequestSchema>;

export const signInResponseSchema = z.object({
  role: z.enum(ROLES),
  displayName: z.string(),
  /** `null` for the owner, who is not bound to a branch. */
  branch: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  redirectTo: z.string(),
});
export type SignInResponse = z.infer<typeof signInResponseSchema>;

/** One row of the published-accounts list on the sign-in page. */
export type DemoAccountView = {
  signInName: string;
  password: string;
  displayName: string;
  role: 'owner' | 'staff';
  branchName: string | null;
  isActive: boolean;
};

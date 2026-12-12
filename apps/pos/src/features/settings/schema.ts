import { z } from 'zod';
import { MAX_LOW_STOCK_THRESHOLD } from '@/domain/stock';

/** FR-23: letters, digits, spaces and `. , - ( ) / & ' %`. */
const NAME_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]+$/u;
const collapseSpaces = (value: string) => value.trim().replace(/\s+/g, ' ');

export const businessNameSchema = z
  .string()
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .min(2)
      .max(60)
      .refine((value) => NAME_CHARACTERS.test(value), 'invalid_characters'),
  );

/**
 * FR-63. The tax setting is **not** here: it moved to the branch, so
 * `PATCH /api/v1/branches/{id}` carries it (ADR 0008, FR-36).
 */
export const updateSettingsRequestSchema = z
  .strictObject({
    businessName: businessNameSchema,
    /** Prefills the low-stock threshold on the product form; changes no product. */
    lowStockDefault: z.int().min(0).max(MAX_LOW_STOCK_THRESHOLD),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'required');
export type UpdateSettingsRequest = z.infer<typeof updateSettingsRequestSchema>;

export type BusinessSettings = {
  businessName: string;
  city: string;
  timezone: string;
  currency: 'IDR';
  lowStockDefault: number;
};

/** What `/pengaturan` shows: the business settings and each branch's tax (read-only there). */
export type SettingsView = BusinessSettings & {
  branchTaxes: {
    branchId: string;
    code: string;
    name: string;
    enabled: boolean;
    ratePercent: number;
  }[];
};

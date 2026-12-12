import 'server-only';
import { asc, eq } from 'drizzle-orm';
import type { Executor } from '@/db/client';
import { branches, shopSettings } from '@/db/schema';
import type { BusinessSettings, SettingsView } from './schema';

export function readBusinessSettings(executor: Executor): BusinessSettings {
  const row = executor
    .select({
      businessName: shopSettings.businessName,
      city: shopSettings.city,
      timezone: shopSettings.timezone,
      lowStockDefault: shopSettings.lowStockDefault,
    })
    .from(shopSettings)
    .where(eq(shopSettings.id, 1))
    .get();
  if (!row) {
    throw new Error('shop_settings has no row; the seed has not been applied');
  }
  return { ...row, currency: 'IDR' };
}

/** The per-branch tax settings, shown read-only beside the business settings (FR-36, FR-63). */
export function readBranchTaxes(executor: Executor): SettingsView['branchTaxes'] {
  return executor
    .select({
      branchId: branches.id,
      code: branches.code,
      name: branches.name,
      enabled: branches.taxEnabled,
      ratePercent: branches.taxRatePercent,
    })
    .from(branches)
    .orderBy(asc(branches.code))
    .all();
}

export type SettingsChanges = { businessName?: string; lowStockDefault?: number };

export function updateBusinessSettings(tx: Executor, changes: SettingsChanges, now: Date): void {
  tx.update(shopSettings)
    .set({ ...changes, updatedAt: now })
    .where(eq(shopSettings.id, 1))
    .run();
}

import 'server-only';
import { readTransaction } from '@/db/client';
import { readBranchTaxes, readBusinessSettings } from './repository';
import type { SettingsView } from './schema';

/** The business settings and every branch's tax setting, in one snapshot (FR-63). */
export function getSettings(): SettingsView {
  return readTransaction((tx) => ({
    ...readBusinessSettings(tx),
    branchTaxes: readBranchTaxes(tx),
  }));
}

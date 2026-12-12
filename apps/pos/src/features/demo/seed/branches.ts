import { deterministicUuid } from './random';

/**
 * DEMO DATA. The four branches of the fictional coffee shop "Kopi Sudut Pagi". Every name,
 * code and city is invented; none refers to a real business or outlet.
 *
 * All four are `is_protected`, so a visitor may rename them but cannot deactivate or delete
 * one and lock the next visitor out (architecture 10.1). The central supply store is not here:
 * it is the literal `'central'` in `stock_location` (ADR 0008).
 */
export type SeedBranch = {
  id: string;
  code: string;
  name: string;
  city: string;
  isActive: boolean;
  taxEnabled: boolean;
  taxRatePercent: number;
  /**
   * Business dates before today on which the branch traded. `null` means "every date in the
   * window"; a number means it stopped trading that many days before today, which is how the
   * deactivated branch keeps its history (FR-38).
   */
  closedDaysAgo: number | null;
};

type BranchDefinition = Omit<SeedBranch, 'id'>;

const BRANCH_DEFINITIONS: BranchDefinition[] = [
  {
    code: 'DAG',
    name: 'Cabang Dago',
    city: 'Bandung',
    isActive: true,
    taxEnabled: false,
    taxRatePercent: 11,
    closedDaysAgo: null,
  },
  {
    code: 'BBT',
    name: 'Cabang Buah Batu',
    city: 'Bandung',
    isActive: true,
    // One branch charges tax, so FR-36's per-branch setting is visible without changing data.
    taxEnabled: true,
    taxRatePercent: 11,
    closedDaysAgo: null,
  },
  {
    code: 'ANT',
    name: 'Cabang Antapani',
    city: 'Bandung',
    isActive: true,
    taxEnabled: false,
    taxRatePercent: 11,
    closedDaysAgo: null,
  },
  {
    /** Deactivated 14 days ago, with its staff account, and keeps all of its history. */
    code: 'CHP',
    name: 'Cabang Cihampelas',
    city: 'Bandung',
    isActive: false,
    taxEnabled: false,
    taxRatePercent: 11,
    closedDaysAgo: 14,
  },
];

export const SEED_BRANCHES: SeedBranch[] = BRANCH_DEFINITIONS.map((definition) => ({
  id: deterministicUuid(`branch:${definition.code}`),
  ...definition,
}));

export const SEED_ACTIVE_BRANCHES = SEED_BRANCHES.filter((branch) => branch.isActive);

export function seedBranchByCode(code: string): SeedBranch {
  const branch = SEED_BRANCHES.find((candidate) => candidate.code === code);
  if (!branch) {
    throw new Error(`No seeded branch with code ${code}`);
  }
  return branch;
}

/**
 * The slice of the demo shop that the landing page's simulation sells from: four products and
 * the four branches, copied from the seed so that the landing page never opens the database.
 *
 * The landing page is public, and a public page that read the running demo would show every
 * branch's figures to every visitor, including a signed-in member of one branch's staff
 * (NFR-12). So the simulation starts from nothing and counts only what the visitor sells on the
 * page. `simulation.test.ts` fails if a name, a price or a tax setting here drifts from
 * `features/demo/seed`, which owns these facts.
 *
 * No cost figure belongs here: this list ships to every browser that opens the page (NFR-13).
 */
export type SampleProduct = {
  sku: string;
  name: string;
  priceAmount: number;
};

export type SampleBranch = {
  code: string;
  name: string;
  isActive: boolean;
  taxEnabled: boolean;
  taxRatePercent: number;
};

/** The three products of the UI plan's primary journey (§3), and one meal. */
export const SAMPLE_PRODUCTS: readonly SampleProduct[] = [
  { sku: 'KOP-001', name: 'Es Kopi Susu', priceAmount: 18_000 },
  { sku: 'RTI-001', name: 'Croissant Mentega', priceAmount: 18_000 },
  { sku: 'TEH-001', name: 'Es Teh Manis', priceAmount: 8_000 },
  { sku: 'MKN-001', name: 'Nasi Goreng', priceAmount: 25_000 },
];

export const SAMPLE_BRANCHES: readonly SampleBranch[] = [
  { code: 'DAG', name: 'Cabang Dago', isActive: true, taxEnabled: false, taxRatePercent: 11 },
  { code: 'BBT', name: 'Cabang Buah Batu', isActive: true, taxEnabled: true, taxRatePercent: 11 },
  { code: 'ANT', name: 'Cabang Antapani', isActive: true, taxEnabled: false, taxRatePercent: 11 },
  {
    code: 'CHP',
    name: 'Cabang Cihampelas',
    isActive: false,
    taxEnabled: false,
    taxRatePercent: 11,
  },
];

/** `Cabang Buah Batu` → `Buah Batu`: the branch chooser's pills are short. */
export function shortBranchName(name: string): string {
  return name.replace(/^Cabang /, '');
}

/** The branch the sign-in page suggests starting at, and so the simulation's first branch. */
export const FIRST_BRANCH_CODE = 'DAG';

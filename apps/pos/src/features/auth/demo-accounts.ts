import type { Role } from '@/domain/permissions';

/**
 * The five seeded accounts (architecture 8.1): one owner and one staff account per seeded
 * branch, one of them deactivated along with its branch so the inactive state is visible.
 *
 * Their passwords are public by design (D1): they are shown on the sign-in page and in the
 * README and protect nothing. They are stored only as bcrypt hashes. This is demo data, not a
 * secret. The owner may create up to 24 accounts in total; those vanish at the next reset.
 */
export type DemoAccount = {
  id: string;
  role: Role;
  signInName: string;
  /** Seeded data, shown as stored in both interface languages. */
  displayName: string;
  password: string;
  /** `null` for the owner. Otherwise the `code` of the seeded branch (see `seed/branches.ts`). */
  branchCode: string | null;
  landingPath: string;
};

export const OWNER_LANDING_PATH = '/dasbor';
export const STAFF_LANDING_PATH = '/kasir';

export const DEMO_OWNER: DemoAccount = {
  id: '0b7a5c1e-0000-4000-8000-000000000001',
  role: 'owner',
  signInName: 'pemilik@example.com',
  displayName: 'Pemilik (Demo)',
  password: 'demo-pemilik',
  branchCode: null,
  landingPath: OWNER_LANDING_PATH,
};

export const DEMO_STAFF: DemoAccount[] = [
  {
    id: '0b7a5c1e-0000-4000-8000-000000000002',
    role: 'staff',
    signInName: 'staf.dago@example.com',
    displayName: 'Staf Dago (Demo)',
    password: 'demo-dago',
    branchCode: 'DAG',
    landingPath: STAFF_LANDING_PATH,
  },
  {
    id: '0b7a5c1e-0000-4000-8000-000000000003',
    role: 'staff',
    signInName: 'staf.buahbatu@example.com',
    displayName: 'Staf Buah Batu (Demo)',
    password: 'demo-buahbatu',
    branchCode: 'BBT',
    landingPath: STAFF_LANDING_PATH,
  },
  {
    id: '0b7a5c1e-0000-4000-8000-000000000004',
    role: 'staff',
    signInName: 'staf.antapani@example.com',
    displayName: 'Staf Antapani (Demo)',
    password: 'demo-antapani',
    branchCode: 'ANT',
    landingPath: STAFF_LANDING_PATH,
  },
  {
    /** Deactivated, with its branch, so FR-38 and FR-40 are visible without changing data. */
    id: '0b7a5c1e-0000-4000-8000-000000000005',
    role: 'staff',
    signInName: 'staf.cihampelas@example.com',
    displayName: 'Staf Cihampelas (Demo)',
    password: 'demo-cihampelas',
    branchCode: 'CHP',
    landingPath: STAFF_LANDING_PATH,
  },
];

export const DEMO_ACCOUNT_LIST: DemoAccount[] = [DEMO_OWNER, ...DEMO_STAFF];

export function landingPathFor(role: Role): string {
  return role === 'owner' ? OWNER_LANDING_PATH : STAFF_LANDING_PATH;
}

export function demoAccountById(userId: string): DemoAccount | null {
  return DEMO_ACCOUNT_LIST.find((account) => account.id === userId) ?? null;
}

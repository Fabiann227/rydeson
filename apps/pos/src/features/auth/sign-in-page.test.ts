import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { updateBranch } from '@/features/branches/service';
import { seedBranchByCode } from '@/features/demo/seed/branches';
import { updateStaffAccount } from '@/features/staff/service';
import {
  BRANCH_A,
  ownerActor,
  setupTestDatabase,
  STAFF_A,
  type TestDatabase,
} from '@/test/helpers';
import { DEMO_STAFF } from './demo-accounts';
import { listDemoAccounts } from './queries';

let database: TestDatabase;

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(async () => {
  await database.reset();
});

afterAll(() => {
  database.cleanup();
});

/**
 * `/masuk` is served to visitors who have not signed in, and every visitor may rename a seeded
 * account or branch. Reading those names from the database let one visitor put chosen text in
 * front of every other visitor until the next hourly reset (security finding S-1).
 */
describe('the accounts published on the sign-in page (FR-1, FR-32)', () => {
  it('names the seeded account and branch even after a visitor renames both', () => {
    const owner = ownerActor();
    updateStaffAccount(
      STAFF_A.id,
      { displayName: 'Pakai POS Lain (iklan)' },
      owner,
      database.clock,
    );
    updateBranch(BRANCH_A.id, { name: 'Hubungi 0812 untuk promo' }, owner, database.clock);

    const published = JSON.stringify(listDemoAccounts());

    expect(published).not.toContain('Pakai POS Lain');
    expect(published).not.toContain('Hubungi 0812');
    expect(published).toContain(DEMO_STAFF[0].displayName);
    expect(published).toContain(seedBranchByCode(DEMO_STAFF[0].branchCode as string).name);
  });

  it('still shows the seeded deactivated account as deactivated, which is a stored fact', () => {
    const published = listDemoAccounts();
    const deactivated = DEMO_STAFF[DEMO_STAFF.length - 1];

    expect(published.find((row) => row.signInName === deactivated.signInName)?.isActive).toBe(
      false,
    );
    expect(published.find((row) => row.signInName === DEMO_STAFF[0].signInName)?.isActive).toBe(
      true,
    );
  });
});

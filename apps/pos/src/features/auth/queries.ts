import 'server-only';
import { readTransaction } from '@/db/client';
import { seedBranchByCode } from '@/features/demo/seed/branches';
import { DEMO_ACCOUNT_LIST } from './demo-accounts';
import { listPublishedAccounts } from './repository';
import type { DemoAccountView } from './schema';

/**
 * The accounts the sign-in page publishes (FR-1, FR-32): the constants from
 * `demo-accounts.ts` joined to the database's active flag only, so a deactivated account is
 * shown as deactivated.
 *
 * The names shown here are the seeded constants, never the stored rows. `/masuk` is served to
 * visitors who have not signed in, and every visitor may rename a seeded account or branch
 * (FR-38); reading the rows let one visitor put chosen text in front of every other visitor
 * until the next reset (security finding S-1). Inside the application, where the reader has
 * signed in and can see the rename for what it is, the stored name is still what is shown.
 */
export function listDemoAccounts(): DemoAccountView[] {
  const stored = readTransaction((tx) =>
    listPublishedAccounts(
      tx,
      DEMO_ACCOUNT_LIST.map((account) => account.id),
    ),
  );
  const byName = new Map(stored.map((account) => [account.signInName.toLowerCase(), account]));
  return DEMO_ACCOUNT_LIST.flatMap((account) => {
    const row = byName.get(account.signInName.toLowerCase());
    if (!row) {
      return [];
    }
    return [
      {
        signInName: account.signInName,
        password: account.password,
        displayName: account.displayName,
        role: account.role,
        branchName: account.branchCode === null ? null : seedBranchByCode(account.branchCode).name,
        isActive: row.isActive,
      },
    ];
  });
}

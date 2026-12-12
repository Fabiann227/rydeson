import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { newId } from '@/domain/ids';
import { signIn } from '@/features/auth/service';
import { loadActor } from '@/lib/actor';
import { getDb } from '@/db/client';
import {
  BRANCH_A,
  BRANCH_B,
  BRANCH_INACTIVE,
  countRows,
  ownerActor,
  setupTestDatabase,
  STAFF_A,
  TEST_NOW,
  type TestDatabase,
} from '@/test/helpers';
import { getStaffAccount, listStaffAccounts } from './queries';
import { createStaffAccount, MAX_ACCOUNTS, updateStaffAccount } from './service';

let database: TestDatabase;

const request = (overrides: Record<string, unknown> = {}) => ({
  id: newId(),
  displayName: 'Staf Baru',
  signInName: `staf.baru.${crypto.randomUUID().slice(0, 8)}@example.com`,
  branchId: BRANCH_A.id,
  password: 'kata-sandi-panjang',
  ...overrides,
});

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(async () => {
  await database.reset();
});

afterAll(() => {
  database.cleanup();
});

describe('creating a staff account (FR-40)', () => {
  it('stores it active, as staff, at the branch it was given', async () => {
    const { account } = await createStaffAccount(request() as never, ownerActor(), database.clock);

    expect(account).toMatchObject({
      role: 'staff',
      branchId: BRANCH_A.id,
      branchName: BRANCH_A.name,
      isActive: true,
      isProtected: false,
    });
    expect(Object.keys(account)).not.toContain('passwordHash');
  });

  it('lets the new account sign in and lands it on Kasir', async () => {
    const input = request();
    await createStaffAccount(input as never, ownerActor(), database.clock);

    const result = await signIn({ signInName: input.signInName, password: input.password });

    expect(result.response).toMatchObject({
      role: 'staff',
      redirectTo: '/kasir',
      branch: { id: BRANCH_A.id, code: BRANCH_A.code },
    });
  });

  it('stores the password only as a hash', async () => {
    const input = request();
    await createStaffAccount(input as never, ownerActor(), database.clock);

    const row = getSqlite()
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(input.id) as { password_hash: string };

    expect(row.password_hash).not.toContain(input.password);
    expect(row.password_hash.startsWith('$2')).toBe(true);
  });

  it('answers the same account twice for the same request id (FR-17)', async () => {
    const input = request();

    const first = await createStaffAccount(input as never, ownerActor(), database.clock);
    const second = await createStaffAccount(input as never, ownerActor(), database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(countRows('users')).toBe(6);
  });

  it('refuses a sign-in name that is already in use, ignoring case', async () => {
    await expect(
      createStaffAccount(
        request({ signInName: STAFF_A.signInName.toUpperCase() }) as never,
        ownerActor(),
        database.clock,
      ),
    ).rejects.toThrow(expect.objectContaining({ fields: { signInName: 'sign_in_name_taken' } }));
  });

  it('refuses an unknown branch and an inactive one', async () => {
    await expect(
      createStaffAccount(request({ branchId: newId() }) as never, ownerActor(), database.clock),
    ).rejects.toThrow(expect.objectContaining({ fields: { branchId: 'not_found' } }));

    await expect(
      createStaffAccount(
        request({ branchId: BRANCH_INACTIVE.id }) as never,
        ownerActor(),
        database.clock,
      ),
    ).rejects.toThrow(expect.objectContaining({ fields: { branchId: 'branch_inactive' } }));
  });

  it('refuses to pass the cap of 24, the seeded five included (FR-34)', async () => {
    for (let index = 0; index < MAX_ACCOUNTS - 5; index += 1) {
      await createStaffAccount(request() as never, ownerActor(), database.clock);
    }

    await expect(
      createStaffAccount(request() as never, ownerActor(), database.clock),
    ).rejects.toThrow(expect.objectContaining({ code: 'staff_accounts_cap_reached' }));
    expect(countRows('users')).toBe(MAX_ACCOUNTS);
  });

  it('cannot create a second owner: the role is not in the request at all', async () => {
    const { account } = await createStaffAccount(
      request({ role: 'owner' } as never) as never,
      ownerActor(),
      database.clock,
    );

    expect(account.role).toBe('staff');
    expect(countRows('users', "role = 'owner'")).toBe(1);
  });
});

describe('moving and deactivating an account (FR-40)', () => {
  it('moves a staff member to another branch, which the next request reads', async () => {
    const account = updateStaffAccount(
      STAFF_A.id,
      { branchId: BRANCH_B.id },
      ownerActor(),
      database.clock,
    );

    expect(account.branchId).toBe(BRANCH_B.id);
    expect(
      loadActor(getDb(), {
        userId: STAFF_A.id,
        role: 'staff',
        issuedAt: TEST_NOW.getTime(),
        refreshedAt: TEST_NOW.getTime(),
      }),
    ).toMatchObject({ branchId: BRANCH_B.id, branchName: BRANCH_B.name });
  });

  it('leaves records the staff member created at their original branch', async () => {
    const before = countRows('sales', 'branch_id = ?', BRANCH_A.id);

    updateStaffAccount(STAFF_A.id, { branchId: BRANCH_B.id }, ownerActor(), database.clock);

    expect(countRows('sales', 'branch_id = ?', BRANCH_A.id)).toBe(before);
  });

  it('refuses to deactivate a seeded account (409)', () => {
    expect(() =>
      updateStaffAccount(STAFF_A.id, { isActive: false }, ownerActor(), database.clock),
    ).toThrow(expect.objectContaining({ code: 'account_protected' }));
  });

  it('stops a deactivated account from signing in', async () => {
    const input = request();
    await createStaffAccount(input as never, ownerActor(), database.clock);

    updateStaffAccount(input.id, { isActive: false }, ownerActor(), database.clock);

    await expect(
      signIn({ signInName: input.signInName, password: input.password }),
    ).rejects.toThrow(expect.objectContaining({ code: 'invalid_credentials' }));
  });

  it('stops an existing session of a deactivated account at the next request', async () => {
    const input = request();
    await createStaffAccount(input as never, ownerActor(), database.clock);
    updateStaffAccount(input.id, { isActive: false }, ownerActor(), database.clock);

    expect(() =>
      loadActor(getDb(), {
        userId: input.id,
        role: 'staff',
        issuedAt: TEST_NOW.getTime(),
        refreshedAt: TEST_NOW.getTime(),
      }),
    ).toThrow(expect.objectContaining({ code: 'session_invalid' }));
  });

  it("treats the owner's own row as not found for this endpoint", () => {
    const owner = ownerActor();

    expect(() =>
      updateStaffAccount(owner.userId, { displayName: 'Bukan Pemilik' }, owner, database.clock),
    ).toThrow(expect.objectContaining({ code: 'not_found' }));
  });
});

describe('reading accounts (FR-40)', () => {
  it('lists every account with its branch and no password hash', () => {
    const { accounts, limits } = listStaffAccounts();

    expect(accounts).toHaveLength(5);
    expect(limits.maxAccounts).toBe(MAX_ACCOUNTS);
    expect(JSON.stringify(accounts)).not.toContain('$2');
  });

  it('answers 404 for an account that does not exist', () => {
    expect(() => getStaffAccount(newId())).toThrow(expect.objectContaining({ code: 'not_found' }));
  });
});

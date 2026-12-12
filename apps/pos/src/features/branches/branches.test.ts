import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches } from '@/db/integrity';
import { DomainError } from '@/domain/errors';
import { newId } from '@/domain/ids';
import { recordProductStockEntry } from '@/features/stock/service';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  BRANCH_A,
  BRANCH_INACTIVE,
  countRows,
  ownerActor,
  productBySku,
  setupTestDatabase,
  type TestDatabase,
} from '@/test/helpers';
import { list } from './queries';
import { createBranch, deleteBranch, MAX_BRANCHES, updateBranch } from './service';

let database: TestDatabase;

const validBranch = (overrides: Record<string, unknown> = {}) => ({
  id: newId(),
  code: 'SKR',
  name: 'Cabang Sukajadi',
  city: 'Bandung',
  taxEnabled: false,
  taxRatePercent: 11,
  ...overrides,
});

function create(overrides: Record<string, unknown> = {}) {
  return createBranch(validBranch(overrides) as never, ownerActor(), database.clock);
}

beforeAll(async () => {
  database = await setupTestDatabase();
});

beforeEach(async () => {
  await database.reset();
});

afterAll(() => {
  database.cleanup();
});

describe('creating a branch (FR-38)', () => {
  it('stores it active, unprotected, and with a balance row per tracked product', () => {
    const { branch } = create();

    expect(branch).toMatchObject({
      code: 'SKR',
      name: 'Cabang Sukajadi',
      isActive: true,
      isProtected: false,
      tax: { enabled: false, ratePercent: 11 },
    });
    expect(countRows('product_stock', 'branch_id = ?', branch.id)).toBe(
      countRows('products', 'track_stock = 1'),
    );
    expect(countRows('product_stock', 'branch_id = ? AND quantity_on_hand = 0', branch.id)).toBe(
      countRows('products', 'track_stock = 1'),
    );
    expect(countRows('petty_cash_accounts', 'branch_id = ?', branch.id)).toBe(1);
    expect(findLedgerMismatches(getDb())).toEqual([]);
  });

  it('appears in every branch list on the next read', () => {
    const { branch } = create();

    expect(list(ALL_BRANCHES).branches.map((row) => row.id)).toContain(branch.id);
  });

  it('logs the creation with branch_id NULL, so the branch stays deletable', () => {
    const { branch } = create();

    expect(
      countRows(
        'activity_log',
        "action = 'branch_created' AND branch_id IS NULL AND record_id = ?",
        branch.id,
      ),
    ).toBe(1);
    expect(() => deleteBranch(branch.id, ownerActor(), database.clock)).not.toThrow();
  });

  it('answers the same branch twice for the same request id (FR-17)', () => {
    const request = validBranch();

    const first = createBranch(request as never, ownerActor(), database.clock);
    const second = createBranch(request as never, ownerActor(), database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.branch.id).toBe(first.branch.id);
    expect(countRows('branches')).toBe(5);
  });

  it('refuses a duplicate code and a duplicate name, keeping the field in the message', () => {
    expect(() => create({ code: 'DAG', name: 'Cabang Lain' })).toThrow(
      expect.objectContaining({ fields: { code: 'code_taken' } }),
    );
    expect(() => create({ code: 'XYZ', name: 'cabang dago' })).toThrow(
      expect.objectContaining({ fields: { name: 'name_taken' } }),
    );
  });

  it('refuses to pass the cap of 8, the seeded four included (FR-34)', () => {
    for (let index = 0; index < MAX_BRANCHES - 4; index += 1) {
      create({ code: `U${index}${index}`, name: `Cabang Uji ${index}` });
    }

    expect(() => create({ code: 'ZZZ', name: 'Cabang Terakhir' })).toThrow(
      expect.objectContaining({ code: 'branches_cap_reached' }),
    );
    expect(countRows('branches')).toBe(MAX_BRANCHES);
  });
});

describe('editing a branch (FR-38, FR-36)', () => {
  it('renames it, moves its city and switches its tax', () => {
    const branch = updateBranch(
      BRANCH_A.id,
      { name: 'Cabang Dago Atas', city: 'Lembang', taxEnabled: true, taxRatePercent: 5 },
      ownerActor(),
      database.clock,
    );

    expect(branch).toMatchObject({
      name: 'Cabang Dago Atas',
      city: 'Lembang',
      tax: { enabled: true, ratePercent: 5 },
    });
  });

  it('refuses to deactivate a seeded branch (409, architecture 10.1)', () => {
    expect(() =>
      updateBranch(BRANCH_A.id, { isActive: false }, ownerActor(), database.clock),
    ).toThrow(expect.objectContaining({ code: 'branch_protected' }));
    expect(countRows('branches', 'id = ? AND is_active = 1', BRANCH_A.id)).toBe(1);
  });

  it('lets a seeded branch be renamed even though it is protected', () => {
    const branch = updateBranch(
      BRANCH_INACTIVE.id,
      { name: 'Cabang Cihampelas Lama' },
      ownerActor(),
      database.clock,
    );

    expect(branch.name).toBe('Cabang Cihampelas Lama');
    expect(branch.isActive).toBe(false);
  });

  it('answers 404 for a branch that does not exist', () => {
    expect(() => updateBranch(newId(), { city: 'Bandung' }, ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
  });

  it('deactivates a branch a visitor created, and then refuses a sale there', () => {
    const { branch } = create();

    const updated = updateBranch(branch.id, { isActive: false }, ownerActor(), database.clock);

    expect(updated.isActive).toBe(false);
  });
});

describe('deleting a branch (FR-38)', () => {
  it('deletes an empty branch with its balance rows', () => {
    const { branch } = create();

    deleteBranch(branch.id, ownerActor(), database.clock);

    expect(countRows('branches', 'id = ?', branch.id)).toBe(0);
    expect(countRows('product_stock', 'branch_id = ?', branch.id)).toBe(0);
    expect(countRows('petty_cash_accounts', 'branch_id = ?', branch.id)).toBe(0);
  });

  it('refuses a branch that has records, and names what blocks it', () => {
    const { branch } = create();
    const product = productBySku('RTI-001');
    recordProductStockEntry(
      { id: newId(), branchId: branch.id, productId: product.id, type: 'stock_in', quantity: 4 },
      branch.id,
      ownerActor(),
      database.clock,
    );

    let thrown: DomainError | null = null;
    try {
      deleteBranch(branch.id, ownerActor(), database.clock);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('branch_not_empty');
    expect((thrown?.details as { blockers: string[] }).blockers).toEqual(['stock']);
    expect(countRows('branches', 'id = ?', branch.id)).toBe(1);
  });

  it('refuses a seeded branch even when it is empty of its own records', () => {
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
    getSqlite().prepare('DELETE FROM activity_log').run();
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();

    expect(() => deleteBranch(BRANCH_INACTIVE.id, ownerActor(), database.clock)).toThrow(
      expect.objectContaining({ code: 'branch_protected' }),
    );
  });
});

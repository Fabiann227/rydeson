import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getDb, getSqlite } from '@/db/client';
import { findLedgerMismatches, findPromoMismatches } from '@/db/integrity';
import { DomainError } from '@/domain/errors';
import { completeSale } from '@/features/checkout/service';
import { getCatalog } from '@/features/checkout/queries';
import { voidSale } from '@/features/sales/service';
import { promoCaption } from './caption';
import { getClaimPromoSheet, getPromo, listPromos } from './queries';
import { countPromoClaims, findPromoRecord } from './repository';
import { createPromo, updatePromo } from './service';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  BRANCH_A,
  BRANCH_B,
  BRANCH_C,
  BRANCH_INACTIVE,
  countRows,
  ownerActor,
  productBySku,
  saleRequest,
  setStock,
  setupTestDatabase,
  staffActorA,
  TEST_TODAY,
  type TestDatabase,
} from '@/test/helpers';
import { addDays } from '@/domain/time';
import { calculateSale, type Discount, type SaleReduction } from '@/domain/sale';

/**
 * FR-55, FR-56, FR-57 and FR-7's promo clause against a real temporary SQLite file, with the
 * migrations applied and a fixed clock.
 *
 * Nothing here mocks the database: the rules being tested are the ones the schema, the guarded
 * insert and the service enforce together, and a mock would test none of them.
 */
let database: TestDatabase;

const SEEDED = {
  runningToday: 'Promo Akhir Pekan (Demo)',
  notStarted: 'Promo Pelajar (Demo)',
  finished: 'Promo Botol Kedua (Demo)',
  deactivated: 'Promo Hujan Sore (Demo)',
};

function newPromoBody(overrides: Record<string, unknown> = {}) {
  return {
    id: crypto.randomUUID(),
    name: `Promo Uji ${crypto.randomUUID().slice(0, 8)}`,
    terms: 'Potongan uji untuk pengujian otomatis. Satu potongan per transaksi.',
    rule: { type: 'percent' as const, value: 20 },
    startsOn: TEST_TODAY,
    endsOn: addDays(TEST_TODAY, 3),
    branchIds: [BRANCH_A.id],
    maxClaims: 50,
    ...overrides,
  };
}

/** Creates a promo through the service, as the endpoint does, and returns its id. */
function create(overrides: Record<string, unknown> = {}): string {
  const body = newPromoBody(overrides);
  const { result } = createPromo(body as never, ownerActor(), 'id', database.clock, TEST_TODAY);
  return result.promo.id;
}

/**
 * One sale at a branch, with at most one reduction (FR-7).
 *
 * `expected` is recomputed with that reduction in place, exactly as the screen does from the
 * rule the branch catalogue gave it (FR-15): a request whose expected total ignores the promo
 * is `cart_outdated`, and rightly so.
 */
function sell(
  branchId: string,
  promoId: string | null,
  options: { sku?: string; quantity?: number; discount?: Discount } = {},
) {
  const sku = options.sku ?? 'KOP-002';
  const quantity = options.quantity ?? 1;
  const base = saleRequest(branchId, [{ sku, quantity }]);
  const promo = promoId === null ? null : findPromoRecord(getDb(), promoId);
  const reduction: SaleReduction =
    options.discount !== undefined
      ? { kind: 'discount', discount: options.discount }
      : promo !== null && promoId !== null
        ? { kind: 'promo', promoId, rule: promo.rule }
        : null;
  const totals = calculateSale({
    lines: base.items,
    reduction,
    tax: {
      enabled: base.expected.taxRatePercent !== null,
      ratePercent: base.expected.taxRatePercent ?? 11,
    },
  });
  const request = {
    ...base,
    discount: options.discount ?? null,
    promo: promoId === null ? null : { promoId },
    payment: { method: 'cash' as const, amountReceived: totals.totalAmount },
    expected: { taxRatePercent: totals.taxRatePercent, totalAmount: totals.totalAmount },
  };
  const actor = branchId === BRANCH_A.id ? staffActorA() : ownerActor();
  return completeSale(request as never, branchId, actor, 'id', database.clock).sale;
}

beforeAll(async () => {
  database = await setupTestDatabase();
});

afterAll(() => {
  database.cleanup();
});

describe('creating a promo (FR-55)', () => {
  it('stores the rule, the period, the branches and the maximum', () => {
    const id = create({ branchIds: [BRANCH_A.id, BRANCH_C.id], maxClaims: 7 });

    const promo = findPromoRecord(getDb(), id);
    expect(promo).toMatchObject({
      rule: { type: 'percent', value: 20 },
      startsOn: TEST_TODAY,
      endsOn: addDays(TEST_TODAY, 3),
      maxClaims: 7,
      isActive: true,
      claimsUsed: 0,
    });
    expect(promo?.branchIds.toSorted()).toEqual([BRANCH_A.id, BRANCH_C.id].toSorted());
  });

  it('answers with the caption, derived and not stored (FR-57)', () => {
    const body = newPromoBody({ name: 'Promo Caption (Demo)', branchIds: [BRANCH_A.id] });
    const { result } = createPromo(body as never, ownerActor(), 'id', database.clock, TEST_TODAY);

    expect(result.caption).toContain('Promo Caption (Demo)');
    expect(result.caption).toContain('20%');
    expect(result.caption).toContain(BRANCH_A.name);
    // No column holds it: the only place the text exists is this response.
    const columns = getSqlite().prepare('PRAGMA table_info(promos)').all() as { name: string }[];
    expect(columns.map((column) => column.name)).not.toContain('caption');
  });

  it('refuses a name another promo already holds, whatever the case (FR-55)', () => {
    create({ name: 'Promo Nama Unik (Demo)' });

    try {
      create({ name: 'promo NAMA unik (demo)' });
      expect.unreachable('a duplicate name must be refused');
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe('validation_failed');
      expect((error as DomainError).fields).toEqual({ name: 'name_taken' });
    }
  });

  it('answers not_found for a branch that does not exist', () => {
    expect(() => create({ branchIds: [crypto.randomUUID()] })).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
  });

  it('refuses a deactivated branch in words, because no sale could claim it there (FR-38)', () => {
    try {
      create({ branchIds: [BRANCH_INACTIVE.id] });
      expect.unreachable('an inactive branch must be refused');
    } catch (error) {
      expect((error as DomainError).fields).toEqual({ branchIds: 'branch_inactive' });
    }
  });

  it('creates one promo when the same request arrives twice (FR-17)', () => {
    const body = newPromoBody();
    const first = createPromo(body as never, ownerActor(), 'id', database.clock, TEST_TODAY);
    const second = createPromo(body as never, ownerActor(), 'id', database.clock, TEST_TODAY);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(countRows('promos', 'id = ?', body.id)).toBe(1);
  });

  it('appends exactly one activity entry, naming no branch (FR-61)', () => {
    const before = countRows('activity_log');

    const id = create();

    expect(countRows('activity_log')).toBe(before + 1);
    expect(
      countRows(
        'activity_log',
        "record_id = ? AND action = 'promo_created' AND branch_id IS NULL",
        id,
      ),
    ).toBe(1);
  });
});

describe('editing and deactivating a promo (FR-55)', () => {
  it('edits every field of a promo that has no claim', () => {
    const id = create();

    const result = updatePromo(
      id,
      {
        name: 'Promo Diubah (Demo)',
        terms: 'Syarat yang sudah diperbarui oleh pemilik untuk pengujian.',
        rule: { type: 'amount', value: 2_500 },
        startsOn: addDays(TEST_TODAY, 1),
        endsOn: addDays(TEST_TODAY, 9),
        branchIds: [BRANCH_B.id],
        maxClaims: 11,
      } as never,
      ownerActor(),
      'id',
      database.clock,
      TEST_TODAY,
    );

    expect(result.promo).toMatchObject({
      name: 'Promo Diubah (Demo)',
      rule: { type: 'amount', value: 2_500 },
      maxClaims: 11,
    });
    expect(result.promo.branches.map((branch) => branch.id)).toEqual([BRANCH_B.id]);
  });

  it('refuses an end date before the start date', () => {
    const id = create();

    try {
      updatePromo(
        id,
        { endsOn: addDays(TEST_TODAY, -1) } as never,
        ownerActor(),
        'id',
        database.clock,
        TEST_TODAY,
      );
      expect.unreachable('an end before the start must be refused');
    } catch (error) {
      expect((error as DomainError).fields).toEqual({ endsOn: 'range_end_before_start' });
    }
  });

  it('refuses every edit once the promo has a claim, and changes nothing (FR-55)', () => {
    const id = create({ branchIds: [BRANCH_A.id], maxClaims: 10 });
    sell(BRANCH_A.id, id);
    const before = findPromoRecord(getDb(), id);

    expect(() =>
      updatePromo(
        id,
        { maxClaims: 9_999 } as never,
        ownerActor(),
        'id',
        database.clock,
        TEST_TODAY,
      ),
    ).toThrow(expect.objectContaining({ code: 'promo_has_claims' }));
    expect(findPromoRecord(getDb(), id)).toEqual(before);
  });

  it('still deactivates a claimed promo, and keeps its claims (FR-55)', () => {
    const id = create({ branchIds: [BRANCH_A.id], maxClaims: 10 });
    sell(BRANCH_A.id, id);

    const result = updatePromo(
      id,
      { isActive: false } as never,
      ownerActor(),
      'id',
      database.clock,
      TEST_TODAY,
    );

    expect(result.promo.isActive).toBe(false);
    expect(result.promo.status).toBe('inactive');
    expect(result.promo.claimsUsed).toBe(1);
    expect(countRows('promo_claims', 'promo_id = ?', id)).toBe(1);
    expect(countRows('activity_log', "record_id = ? AND action = 'promo_deactivated'", id)).toBe(1);
  });

  it('refuses switching a claimed promo back on, so its claims keep their terms', () => {
    const id = create({ branchIds: [BRANCH_A.id], maxClaims: 10 });
    sell(BRANCH_A.id, id);
    updatePromo(id, { isActive: false } as never, ownerActor(), 'id', database.clock, TEST_TODAY);

    expect(() =>
      updatePromo(id, { isActive: true } as never, ownerActor(), 'id', database.clock, TEST_TODAY),
    ).toThrow(expect.objectContaining({ code: 'promo_has_claims' }));
    expect(findPromoRecord(getDb(), id)?.isActive).toBe(false);
  });

  it('answers not_found for a promo that does not exist', () => {
    expect(() =>
      updatePromo(
        crypto.randomUUID(),
        { isActive: false } as never,
        ownerActor(),
        'id',
        database.clock,
        TEST_TODAY,
      ),
    ).toThrow(expect.objectContaining({ code: 'not_found' }));
  });
});

describe('claiming a promo inside a sale (FR-56, FR-7)', () => {
  it('stores the claim, the promo id and the discount it gave, and no transaction discount', () => {
    const id = create({ rule: { type: 'amount', value: 3_000 }, branchIds: [BRANCH_A.id] });
    const product = productBySku('KOP-002');

    const sale = sell(BRANCH_A.id, id);

    expect(sale.promo).toEqual({ id, name: expect.any(String) });
    expect(sale.promoDiscountAmount).toBe(3_000);
    expect(sale.discount).toBeNull();
    expect(sale.totalAmount).toBe(product.price_amount - 3_000);
    const claim = getSqlite()
      .prepare('SELECT * FROM promo_claims WHERE sale_id = ?')
      .get(sale.id) as Record<string, unknown>;
    expect(claim).toMatchObject({
      promo_id: id,
      branch_id: BRANCH_A.id,
      discount_amount: 3_000,
    });
    expect(findPromoMismatches(getDb())).toEqual([]);
  });

  it('counts the claim against the demo cap (FR-34)', () => {
    const id = create({ branchIds: [BRANCH_A.id] });
    const used = () =>
      (
        getSqlite()
          .prepare("SELECT used_count AS n FROM visitor_counters WHERE area = 'promo_claims'")
          .get() as { n: number }
      ).n;
    const before = used();

    sell(BRANCH_A.id, id);

    expect(used()).toBe(before + 1);
  });

  it('refuses `inactive` by name and stores no sale at all (FR-10)', () => {
    const id = create({ branchIds: [BRANCH_A.id] });
    updatePromo(id, { isActive: false } as never, ownerActor(), 'id', database.clock, TEST_TODAY);
    const before = countRows('sales');

    try {
      sell(BRANCH_A.id, id);
      expect.unreachable('a deactivated promo must be refused');
    } catch (error) {
      expect((error as DomainError).code).toBe('promo_refused');
      expect((error as DomainError).details).toMatchObject({ reason: 'inactive' });
    }
    expect(countRows('sales')).toBe(before);
    expect(countRows('promo_claims', 'promo_id = ?', id)).toBe(0);
  });

  it('refuses `outside_period` by name, and names the period in the detail', () => {
    const id = create({
      startsOn: addDays(TEST_TODAY, 2),
      endsOn: addDays(TEST_TODAY, 4),
      branchIds: [BRANCH_A.id],
    });

    try {
      sell(BRANCH_A.id, id);
      expect.unreachable('a promo that has not started must be refused');
    } catch (error) {
      expect((error as DomainError).details).toMatchObject({
        reason: 'outside_period',
        startsOn: addDays(TEST_TODAY, 2),
        endsOn: addDays(TEST_TODAY, 4),
      });
    }
  });

  it('refuses `other_branch` by name for a branch the promo does not list', () => {
    const id = create({ branchIds: [BRANCH_C.id] });

    try {
      sell(BRANCH_A.id, id);
      expect.unreachable('a promo for another branch must be refused');
    } catch (error) {
      expect((error as DomainError).details).toMatchObject({ reason: 'other_branch' });
    }
  });

  it('refuses `limit_reached` by name once the maximum is used up, and names the maximum', () => {
    const id = create({ maxClaims: 2, branchIds: [BRANCH_A.id] });
    sell(BRANCH_A.id, id);
    sell(BRANCH_A.id, id);

    try {
      sell(BRANCH_A.id, id);
      expect.unreachable('a promo at its limit must be refused');
    } catch (error) {
      expect((error as DomainError).details).toMatchObject({
        reason: 'limit_reached',
        maxClaims: 2,
      });
    }
    expect(countPromoClaims(getDb(), id)).toBe(2);
  });

  it('answers not_found for a promo id that does not exist (FR-41)', () => {
    expect(() => sell(BRANCH_A.id, crypto.randomUUID())).toThrow(
      expect.objectContaining({ code: 'not_found' }),
    );
  });

  it('keeps the claim when the sale is voided, because the claim happened', () => {
    const id = create({ branchIds: [BRANCH_A.id], maxClaims: 5 });
    const sale = sell(BRANCH_A.id, id);

    voidSale(sale.id, 'customer_cancelled', ALL_BRANCHES, ownerActor(), database.clock);

    expect(countRows('promo_claims', 'sale_id = ?', sale.id)).toBe(1);
    expect(countPromoClaims(getDb(), id)).toBe(1);
    expect(findPromoMismatches(getDb())).toEqual([]);
  });

  it('appends exactly one promo_limit_reached message, which nothing can send (ADR 0009)', () => {
    const id = create({ maxClaims: 2, branchIds: [BRANCH_A.id] });

    sell(BRANCH_A.id, id);
    expect(
      countRows('message_outbox', "event = 'promo_limit_reached' AND reference_id = ?", id),
    ).toBe(0);
    sell(BRANCH_A.id, id);

    const rows = getSqlite()
      .prepare(
        `SELECT recipient_role, recipient_label, status, message_text, branch_id
           FROM message_outbox WHERE event = 'promo_limit_reached' AND reference_id = ?`,
      )
      .all(id) as Record<string, unknown>[];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      recipient_role: 'owner',
      recipient_label: 'Pemilik',
      status: 'not_sent',
      branch_id: null,
    });
    expect(String(rows[0].message_text)).toContain('2 klaim');
  });

  it('renders the limit message in the actor language (NFR-13 catalogue, ADR 0009)', () => {
    const id = create({
      maxClaims: 1,
      branchIds: [BRANCH_A.id],
      rule: { type: 'amount', value: 1_000 },
    });
    const base = saleRequest(BRANCH_A.id, [{ sku: 'KOP-002', quantity: 1 }]);
    const request = {
      ...base,
      promo: { promoId: id },
      payment: { method: 'cash' as const, amountReceived: base.expected.totalAmount - 1_000 },
      expected: { ...base.expected, totalAmount: base.expected.totalAmount - 1_000 },
    };

    completeSale(request as never, BRANCH_A.id, staffActorA(), 'en', database.clock);

    const row = getSqlite()
      .prepare(
        `SELECT locale, message_text FROM message_outbox
          WHERE event = 'promo_limit_reached' AND reference_id = ?`,
      )
      .get(id) as { locale: string; message_text: string };
    expect(row.locale).toBe('en');
    expect(row.message_text).toContain('has reached its limit of 1 claims');
  });

  it('leaves every invariant intact after a run of promo sales and a void', () => {
    const id = create({ maxClaims: 4, branchIds: [BRANCH_A.id] });
    setStock(BRANCH_A.id, productBySku('RTI-001').id, 40);
    const first = sell(BRANCH_A.id, id);
    sell(BRANCH_A.id, id, { sku: 'RTI-001' });
    voidSale(first.id, 'wrong_item', ALL_BRANCHES, ownerActor(), database.clock);

    expect(findLedgerMismatches(getDb())).toEqual([]);
  });
});

describe('FR-7: one reduction per sale, never both', () => {
  it('refuses a body carrying a discount and a promo, at the schema boundary', async () => {
    const { completeSaleRequestSchema } = await import('@/features/checkout/schema');
    const id = create({ branchIds: [BRANCH_A.id] });
    const body = saleRequest(BRANCH_A.id, [{ sku: 'KOP-002', quantity: 1 }], {
      discount: { type: 'percent', value: 10 },
      promo: { promoId: id },
    });

    const parsed = completeSaleRequestSchema.safeParse(body);

    expect(parsed.success).toBe(false);
  });

  it('refuses the pair in the database as well, whatever the service does', () => {
    const id = create({ branchIds: [BRANCH_A.id] });
    const sale = sell(BRANCH_A.id, id);

    // The sale already holds a promo; adding a transaction discount to the stored row must
    // be impossible, so `sales_promo_check` is the backstop behind the schema and the service.
    expect(() =>
      getSqlite()
        .prepare("UPDATE sales SET discount_type = 'percent', discount_value = 10 WHERE id = ?")
        .run(sale.id),
    ).toThrow();
  });

  it('keeps the promo discount at zero on a sale that carries a transaction discount', () => {
    const sale = sell(BRANCH_A.id, null, { discount: { type: 'percent', value: 10 } });

    expect(sale.promoDiscountAmount).toBe(0);
    expect(sale.promo).toBeNull();
    expect(countRows('promo_claims', 'sale_id = ?', sale.id)).toBe(0);
  });
});

describe('what staff and the owner read (FR-56, FR-57)', () => {
  it('shows the branch the promos running today, with their terms and no cost field', () => {
    const sheet = getClaimPromoSheet(BRANCH_A.id, ALL_BRANCHES, database.clock);

    expect(sheet.branch.id).toBe(BRANCH_A.id);
    const running = sheet.promos.find((promo) => promo.name === SEEDED.runningToday);
    expect(running).toBeDefined();
    expect(running?.terms.length).toBeGreaterThan(20);
    expect(JSON.stringify(sheet)).not.toContain('hppAmount');
    expect(JSON.stringify(sheet)).not.toContain('costAmount');
  });

  it('leaves a promo of another branch out of the branch sheet', () => {
    const id = create({ branchIds: [BRANCH_C.id], name: 'Promo Hanya Antapani (Demo)' });

    const sheet = getClaimPromoSheet(BRANCH_A.id, ALL_BRANCHES, database.clock);

    expect(sheet.promos.map((promo) => promo.id)).not.toContain(id);
  });

  it('keeps a promo at its limit in the sheet, so the counter can say why (plan 13.7)', () => {
    const id = create({ maxClaims: 1, branchIds: [BRANCH_A.id], name: 'Promo Penuh (Demo)' });
    sell(BRANCH_A.id, id);

    const sheet = getClaimPromoSheet(BRANCH_A.id, ALL_BRANCHES, database.clock);

    const full = sheet.promos.find((promo) => promo.id === id);
    expect(full).toMatchObject({ claimsLeft: 0, claimsUsed: 1, claimsAtThisBranch: 1 });
  });

  it('shows the owner every promo with its status word and its claim report', () => {
    const list = listPromos(database.clock);

    const byName = new Map(list.promos.map((promo) => [promo.name, promo]));
    expect(byName.get(SEEDED.runningToday)?.status).toBe('running');
    expect(byName.get(SEEDED.notStarted)?.status).toBe('not_started');
    expect(byName.get(SEEDED.deactivated)?.status).toBe('inactive');
    expect(byName.get(SEEDED.notStarted)?.isEditable).toBe(true);
  });

  it('reports claims and the rupiah given away per branch for one promo (FR-57)', () => {
    const id = create({
      rule: { type: 'amount', value: 2_000 },
      branchIds: [BRANCH_A.id, BRANCH_C.id],
      maxClaims: 10,
      name: 'Promo Dua Cabang (Demo)',
    });
    sell(BRANCH_A.id, id);
    sell(BRANCH_A.id, id);
    sell(BRANCH_C.id, id);

    const detail = getPromo(id, database.clock, 'id');

    const rows = new Map(detail.claimsByBranch.map((row) => [row.branchId, row]));
    expect(rows.get(BRANCH_A.id)).toMatchObject({ claimCount: 2, discountGivenAmount: 4_000 });
    expect(rows.get(BRANCH_C.id)).toMatchObject({ claimCount: 1, discountGivenAmount: 2_000 });
    expect(detail.promo.claimsUsed).toBe(3);
    expect(detail.promo.discountGivenAmount).toBe(6_000);
  });

  it('warns about an overlapping promo at a shared branch instead of refusing it (flow 8 1b)', () => {
    const first = create({
      branchIds: [BRANCH_A.id],
      name: 'Promo Tumpang A (Demo)',
      startsOn: TEST_TODAY,
      endsOn: addDays(TEST_TODAY, 5),
    });
    const second = create({
      branchIds: [BRANCH_A.id],
      name: 'Promo Tumpang B (Demo)',
      startsOn: addDays(TEST_TODAY, 2),
      endsOn: addDays(TEST_TODAY, 8),
    });

    const detail = getPromo(first, database.clock, 'id');

    expect(detail.overlaps.map((overlap) => overlap.promoId)).toContain(second);
  });

  it('offers the promos to Kasir on the branch catalogue, and no cost with them', () => {
    const catalog = getCatalog(BRANCH_A.id, database.clock);

    expect(catalog.activePromos.length).toBeGreaterThan(0);
    expect(catalog.activePromos.every((promo) => promo.terms.length >= 10)).toBe(true);
    expect(JSON.stringify(catalog)).not.toContain('hppAmount');
  });

  it('writes the caption in both languages, from the catalogue and not from the database', () => {
    const promo = {
      name: 'Promo Dua Bahasa (Demo)',
      terms: 'Potongan 10% untuk semua minuman panas.',
      rule: { type: 'percent' as const, value: 10 },
      startsOn: '2026-12-01',
      endsOn: '2026-12-07',
    };

    const indonesian = promoCaption(promo, ['Cabang Dago'], 'id');
    const english = promoCaption(promo, ['Cabang Dago'], 'en');

    expect(indonesian).toContain('Berlaku: 1 Des 2026 – 7 Des 2026');
    expect(indonesian).toContain('Cabang: Cabang Dago');
    expect(english).toContain('Valid: 1 Dec 2026 – 7 Dec 2026');
    expect(english).toContain('Discount: 10%');
  });
});

describe('invariant M, broken deliberately', () => {
  beforeEach(() => {
    expect(findPromoMismatches(getDb())).toEqual([]);
  });

  it('reports a promo that holds more claims than its maximum', () => {
    const id = create({ maxClaims: 2, branchIds: [BRANCH_A.id] });
    sell(BRANCH_A.id, id);
    sell(BRANCH_A.id, id);
    // Raising the count is impossible through the service, so the maximum is lowered under it.
    getSqlite().prepare('UPDATE promos SET max_claims = 1 WHERE id = ?').run(id);

    expect(findPromoMismatches(getDb())).toEqual([
      expect.objectContaining({ problem: 'promo_claims_above_limit', itemId: id }),
    ]);

    getSqlite().prepare('UPDATE promos SET max_claims = 2 WHERE id = ?').run(id);
  });

  it('reports a claim whose branch the promo does not apply to', () => {
    const id = create({ branchIds: [BRANCH_A.id, BRANCH_C.id], maxClaims: 5 });
    sell(BRANCH_C.id, id);
    // `promo_branches` may be rewritten outside the reset, which is exactly what makes this
    // invariant necessary: no constraint ties an existing claim to the new branch set.
    getSqlite()
      .prepare('DELETE FROM promo_branches WHERE promo_id = ? AND branch_id = ?')
      .run(id, BRANCH_C.id);

    expect(findPromoMismatches(getDb())).toEqual([
      expect.objectContaining({ problem: 'promo_claim_branch_not_in_promo', itemId: id }),
    ]);

    getSqlite()
      .prepare('INSERT INTO promo_branches (promo_id, branch_id) VALUES (?, ?)')
      .run(id, BRANCH_C.id);
  });

  it('reports a promo with no branch at all', () => {
    const id = create({ branchIds: [BRANCH_A.id] });
    getSqlite().prepare('DELETE FROM promo_branches WHERE promo_id = ?').run(id);

    expect(findPromoMismatches(getDb())).toEqual([
      expect.objectContaining({ problem: 'promo_without_branch', itemId: id }),
    ]);

    getSqlite()
      .prepare('INSERT INTO promo_branches (promo_id, branch_id) VALUES (?, ?)')
      .run(id, BRANCH_A.id);
  });

  it('reports a sale that carries a promo discount with no claim behind it', () => {
    const id = create({ branchIds: [BRANCH_A.id], maxClaims: 5 });
    const sale = sell(BRANCH_A.id, id);
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
    getSqlite().prepare('DELETE FROM promo_claims WHERE sale_id = ?').run(sale.id);
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();

    expect(findPromoMismatches(getDb())).toEqual([
      expect.objectContaining({ problem: 'promo_sale_without_claim', itemId: sale.id }),
    ]);

    getSqlite()
      .prepare(
        `INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount,
           created_at)
         SELECT promo_id, branch_id, id, completed_by_id, promo_discount_amount, completed_at
           FROM sales WHERE id = ?`,
      )
      .run(sale.id);
  });

  it('reports a claim whose discount disagrees with its sale', () => {
    const id = create({ branchIds: [BRANCH_A.id], maxClaims: 5 });
    const sale = sell(BRANCH_A.id, id);
    const original = getSqlite()
      .prepare('SELECT discount_amount AS amount FROM promo_claims WHERE sale_id = ?')
      .get(sale.id) as { amount: number };
    // `promo_claims_no_update` forbids an UPDATE, so the row is replaced while the reset
    // flag is held — which is the only way the data could ever get into this state.
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
    getSqlite().prepare('DELETE FROM promo_claims WHERE sale_id = ?').run(sale.id);
    getSqlite()
      .prepare(
        `INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount,
           created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, BRANCH_A.id, sale.id, staffActorA().userId, original.amount + 1, Date.now());
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();

    expect(findPromoMismatches(getDb())).toEqual([
      expect.objectContaining({ problem: 'promo_claim_disagrees_with_sale', itemId: sale.id }),
    ]);

    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 1 WHERE id = 1').run();
    getSqlite().prepare('DELETE FROM promo_claims WHERE sale_id = ?').run(sale.id);
    getSqlite()
      .prepare(
        `INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount,
           created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(id, BRANCH_A.id, sale.id, staffActorA().userId, original.amount, Date.now());
    getSqlite().prepare('UPDATE demo_state SET reset_in_progress = 0 WHERE id = 1').run();
  });
});

import { describe, expect, it } from 'vitest';
import { calculateSale } from '@/domain/sale';
import { addDays, businessDateOf, HISTORY_DAYS } from '@/domain/time';
import { DEMO_OWNER } from '@/features/auth/demo-accounts';
import { SEED_BRANCHES, seedBranchByCode } from './branches';
import { SEED_COST_CHANGES, SEED_PRODUCTS, SEED_TRACKED_PRODUCTS } from './catalog';
import { generateDaySales, generateSeed } from './generate';
import { createRandom, deterministicUuid } from './random';

/** Wednesday 25 Nov 2026, 10.30 WIB. */
const NOW = new Date('2026-11-25T03:30:00.000Z');
const TODAY = businessDateOf(NOW);
const BRANCH = seedBranchByCode('DAG');
const STAFF_ID = '0b7a5c1e-0000-4000-8000-000000000002';

const costChanges = new Map(
  SEED_COST_CHANGES.map((change) => [
    change.sku,
    { changedOn: addDays(TODAY, -change.daysAgo), previousHpp: change.previousHpp },
  ]),
);

describe('the cash seed (FR-48 to FR-51)', () => {
  it('keeps every petty-cash balance equal to the sum of its ledger (invariant C)', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    expect(data.pettyCashAccounts).toHaveLength(data.branches.length);
    for (const account of data.pettyCashAccounts) {
      const ledger = data.pettyCashEntries
        .filter((entry) => entry.branchId === account.branchId)
        .reduce((sum, entry) => sum + entry.amountDelta, 0);
      expect(account.balanceAmount).toBe(ledger);
      expect(account.balanceAmount).toBeGreaterThanOrEqual(0);
    }
  });

  it('gives every petty-cash expense its ledger row, and a voided one its reversal', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const pettyCashExpenses = data.expenses.filter((expense) => expense.source === 'petty_cash');
    expect(pettyCashExpenses.length).toBeGreaterThan(0);
    for (const expense of pettyCashExpenses) {
      const rows = data.pettyCashEntries.filter((entry) => entry.expenseId === expense.id);
      expect(rows.filter((entry) => entry.kind === 'expense')).toHaveLength(1);
      expect(rows.filter((entry) => entry.kind === 'expense_void')).toHaveLength(
        expense.status === 'void' ? 1 : 0,
      );
    }
    // And no ledger row belongs to an expense paid from the till.
    const tillIds = new Set(
      data.expenses.filter((expense) => expense.source === 'till').map((expense) => expense.id),
    );
    expect(data.pettyCashEntries.some((entry) => tillIds.has(entry.expenseId ?? ''))).toBe(false);
  });

  it('leaves one branch nearly empty, so the below-zero refusal is reachable', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const antapani = seedBranchByCode('ANT');
    const account = data.pettyCashAccounts.find((row) => row.branchId === antapani.id);
    expect(account?.balanceAmount).toBe(25_000);
  });

  it('snapshots the FR-50 figure each deposit was submitted against', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    expect(data.deposits.length).toBeGreaterThan(0);
    for (const deposit of data.deposits) {
      const cashSales = data.sales
        .filter(
          (sale) =>
            sale.branchId === deposit.branchId &&
            sale.businessDate === deposit.businessDate &&
            sale.status === 'completed' &&
            sale.paymentMethod === 'cash',
        )
        .reduce((sum, sale) => sum + sale.totalAmount, 0);
      const tillExpenses = data.expenses
        .filter(
          (expense) =>
            expense.branchId === deposit.branchId &&
            expense.businessDate === deposit.businessDate &&
            expense.source === 'till' &&
            expense.status === 'recorded',
        )
        .reduce((sum, expense) => sum + expense.amount, 0);

      expect(deposit.expectedCashAmount).toBe(cashSales - tillExpenses);
      expect(deposit.varianceAmount).toBe(deposit.amount - deposit.expectedCashAmount);
    }
  });

  it('leaves Cabang Dago free to deposit today and the owner something to decide', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const dago = seedBranchByCode('DAG');
    const liveToday = data.deposits.filter(
      (deposit) => deposit.businessDate === TODAY && deposit.status !== 'rejected',
    );
    expect(liveToday.some((deposit) => deposit.branchId === dago.id)).toBe(false);
    expect(
      data.deposits.filter((deposit) => deposit.status === 'submitted').length,
    ).toBeGreaterThan(0);
  });

  it('stores every outbox message as not sent, with a role and a branch name', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const dailyClosing = data.messages.filter((message) => message.event === 'daily_closing');
    // Mostly `daily_closing`, which is seed-only: no request can produce one (architecture 11.1).
    expect(dailyClosing.length).toBeGreaterThan(data.messages.length / 2);
    expect(data.messages.some((message) => message.event === 'deposit_submitted')).toBe(true);
    expect(data.messages.some((message) => message.event === 'deposit_decided')).toBe(true);
    for (const message of data.messages) {
      expect(message.messageText.length).toBeGreaterThan(10);
      expect(message.recipientLabel).not.toMatch(/\d{6}/);
      expect(message.locale).toBe('id');
    }
  });
});

describe('the seed is deterministic (PRD section 10)', () => {
  it('generates the same sales for the same branch and date every time', () => {
    const first = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);
    const second = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);

    expect(second).toEqual(first);
  });

  it('generates different sales for two branches on the same date', () => {
    const atDago = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);
    const atBuahBatu = generateDaySales(
      seedBranchByCode('BBT'),
      STAFF_ID,
      '2026-11-20',
      costChanges,
    );

    expect(atBuahBatu.map((sale) => sale.id)).not.toEqual(atDago.map((sale) => sale.id));
  });

  it('derives ids from names, so a seeded receipt address survives a reset', () => {
    expect(deterministicUuid('sale:DAG:2026-11-20:1')).toBe(
      deterministicUuid('sale:DAG:2026-11-20:1'),
    );
    expect(deterministicUuid('sale:DAG:2026-11-20:1')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('draws the same pseudo-random sequence from the same seed text', () => {
    const first = Array.from({ length: 5 }, () => createRandom('x').next());
    const second = Array.from({ length: 5 }, () => createRandom('x').next());

    expect(second).toEqual(first);
  });
});

describe("one business date's sales", () => {
  it('numbers them CODE-YYMMDD-NNNN in completion order', () => {
    const sales = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);

    expect(sales[0].saleNumber).toBe('DAG-261120-0001');
    expect(sales[1].saleNumber).toBe('DAG-261120-0002');
    expect(sales[0].completedAt).toBeLessThanOrEqual(sales[1].completedAt);
  });

  it('stays inside the 40 to 90 band of architecture 11.1', () => {
    const sales = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);

    expect(sales.length).toBeGreaterThanOrEqual(40);
    expect(sales.length).toBeLessThanOrEqual(90);
  });

  it('computes every total with the same function the application uses', () => {
    const sales = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);

    for (const sale of sales.slice(0, 20)) {
      const totals = calculateSale({
        lines: sale.items.map((item) => ({
          unitPriceAmount: item.product.priceAmount,
          quantity: item.quantity,
        })),
        reduction: sale.discount ? { kind: 'discount', discount: sale.discount } : null,
        tax: { enabled: BRANCH.taxEnabled, ratePercent: BRANCH.taxRatePercent },
      });
      expect(sale.totalAmount).toBe(totals.totalAmount);
      expect(sale.changeAmount).toBe(sale.amountReceived - sale.totalAmount);
    }
  });

  it('snapshots the HPP in force on that date, not the current one (FR-42)', () => {
    const change = SEED_COST_CHANGES[0];
    const before = generateDaySales(
      BRANCH,
      STAFF_ID,
      addDays(TODAY, -(change.daysAgo + 1)),
      costChanges,
    );
    const after = generateDaySales(BRANCH, STAFF_ID, TODAY, costChanges);
    const product = SEED_PRODUCTS.find((candidate) => candidate.sku === change.sku);

    const lineBefore = before
      .flatMap((sale) => sale.items)
      .find((item) => item.product.sku === change.sku);
    const lineAfter = after
      .flatMap((sale) => sale.items)
      .find((item) => item.product.sku === change.sku);
    expect(lineBefore?.hppAmount).toBe(change.previousHpp);
    expect(lineAfter?.hppAmount).toBe(product?.hppAmount);
  });

  it('attributes the sale to that branch and its staff account', () => {
    const sales = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges);

    expect(sales.every((sale) => sale.branchId === BRANCH.id)).toBe(true);
    expect(sales.every((sale) => sale.completedById === STAFF_ID)).toBe(true);
  });

  it('voids a few sales, always by the owner and after they were completed', () => {
    const voided = generateDaySales(BRANCH, STAFF_ID, '2026-11-20', costChanges).filter(
      (sale) => sale.status === 'void',
    );

    for (const sale of voided) {
      expect(sale.voidedById).toBe(DEMO_OWNER.id);
      expect(sale.voidedAt!).toBeGreaterThan(sale.completedAt);
      expect(sale.voidReason).not.toBeNull();
    }
  });
});

describe('the whole dataset', () => {
  it('covers the history window plus today, four branches and five accounts', async () => {
    const data = await generateSeed(NOW, { historyDays: 3 });

    expect(data.branches).toHaveLength(4);
    expect(data.users).toHaveLength(5);
    expect(data.users.filter((user) => user.role === 'owner')).toHaveLength(1);
    expect(data.users.every((user) => user.passwordHash.startsWith('$2'))).toBe(true);
    const dates = [...new Set(data.sales.map((sale) => sale.businessDate))].sort();
    expect(dates[0]).toBe(addDays(TODAY, -3));
    expect(dates[dates.length - 1]).toBe(TODAY);
  });

  it('stops at the current instant on today (PRD section 10)', async () => {
    const data = await generateSeed(NOW, { historyDays: 1 });

    const todaysSales = data.sales.filter((sale) => sale.businessDate === TODAY);
    expect(todaysSales.length).toBeGreaterThan(0);
    expect(todaysSales.every((sale) => sale.completedAt <= NOW.getTime())).toBe(true);
  });

  it('deactivates the staff account of the deactivated branch (architecture 8.1)', async () => {
    const data = await generateSeed(NOW, { historyDays: 1 });

    const inactiveBranch = data.branches.find((branch) => !branch.isActive);
    const theirStaff = data.users.find((user) => user.branchId === inactiveBranch?.id);
    expect(inactiveBranch).toBeDefined();
    expect(theirStaff?.isActive).toBe(false);
  });

  it('gives every (branch, tracked product) pair one balance row', async () => {
    const data = await generateSeed(NOW, { historyDays: 1 });

    expect(data.productStock).toHaveLength(SEED_BRANCHES.length * SEED_TRACKED_PRODUCTS.length);
  });

  it('builds a ledger that lands exactly on each balance and never dips below zero', async () => {
    const data = await generateSeed(NOW, { historyDays: 4 });

    const running = new Map<string, number>();
    const lowest = new Map<string, number>();
    for (const movement of data.movements) {
      const key = `${movement.branchId}|${movement.productId}`;
      const next = (running.get(key) ?? 0) + movement.quantityDelta;
      running.set(key, next);
      lowest.set(key, Math.min(lowest.get(key) ?? 0, next));
    }
    for (const balance of data.productStock) {
      const key = `${balance.branchId}|${balance.productId}`;
      expect(running.get(key) ?? 0).toBe(balance.quantityOnHand);
      expect(lowest.get(key) ?? 0).toBeGreaterThanOrEqual(0);
    }
  });

  it('orders the ledger oldest first', async () => {
    const data = await generateSeed(NOW, { historyDays: 2 });

    for (let index = 1; index < data.movements.length; index += 1) {
      expect(data.movements[index].createdAt).toBeGreaterThanOrEqual(
        data.movements[index - 1].createdAt,
      );
    }
  });

  it('records one sequence row per branch and date that traded', async () => {
    const data = await generateSeed(NOW, { historyDays: 2 });

    for (const sequence of data.sequences) {
      const count = data.sales.filter(
        (sale) =>
          sale.branchId === sequence.branchId && sale.businessDate === sequence.businessDate,
      ).length;
      expect(sequence.lastValue).toBe(count);
    }
  });

  it('samples the activity log over every action type rather than one row per sale', async () => {
    const data = await generateSeed(NOW, { historyDays: 3 });

    expect(data.activity.length).toBeLessThan(data.sales.length);
    expect(new Set(data.activity.map((entry) => entry.action)).size).toBeGreaterThan(8);
    expect(
      data.activity.every((entry) => entry.action !== 'branch_created' || entry.branchId === null),
    ).toBe(true);
  });

  it('defaults to the 60 complete business dates of the PRD', () => {
    expect(HISTORY_DAYS).toBe(60);
  });
});

describe('the seeded attendance and notes (slice 4: FR-52, FR-53, FR-54)', () => {
  it('gives every clock-out a clock-in for the same account and shift (invariant A)', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    expect(data.attendance.length).toBeGreaterThan(20);
    const openings = new Set(
      data.attendance
        .filter((record) => record.kind === 'clock_in')
        .map((record) => `${record.staffUserId}|${record.businessDate}`),
    );
    const orphans = data.attendance.filter(
      (record) =>
        record.kind === 'clock_out' &&
        !openings.has(`${record.staffUserId}|${record.businessDate}`),
    );

    expect(orphans).toEqual([]);
  });

  it('records at most one of each kind per account and shift', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const seen = new Set<string>();
    const duplicates = data.attendance.filter((record) => {
      const key = `${record.staffUserId}|${record.businessDate}|${record.kind}`;
      if (seen.has(key)) {
        return true;
      }
      seen.add(key);
      return false;
    });

    expect(duplicates).toEqual([]);
  });

  it('keeps every instant inside the business date it carries, in WIB', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const wrong = data.attendance.filter(
      (record) => businessDateOf(new Date(record.recordedAt)) !== record.businessDate,
    );

    expect(wrong).toEqual([]);
  });

  it('shows both photo markers, so the camera-denied path is visible (FR-53)', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const markers = new Set(data.attendance.map((record) => record.photoMarker));

    expect([...markers].sort()).toEqual(['foto_simulasi', 'tanpa_foto']);
  });

  it('leaves Cabang Dago free today, so a visitor can clock in', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const dagoToday = data.attendance.filter(
      (record) => record.branchId === BRANCH.id && record.businessDate === TODAY,
    );
    const elsewhereToday = data.attendance.filter(
      (record) => record.branchId !== BRANCH.id && record.businessDate === TODAY,
    );

    expect(dagoToday).toEqual([]);
    expect(elsewhereToday.length).toBeGreaterThan(0);
  });

  it('records no instant in the future and none for a branch after it closed (FR-38)', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    expect(data.attendance.every((record) => record.recordedAt <= NOW.getTime())).toBe(true);
    const closed = data.branches.filter((branch) => !branch.isActive).map((branch) => branch.id);
    const afterClosing = data.attendance.filter(
      (record) => closed.includes(record.branchId) && record.businessDate === TODAY,
    );
    expect(afterClosing).toEqual([]);
  });

  it('writes one seed-only no_clock_in message for the one date with no clock-in', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const noClockIn = data.messages.filter((message) => message.event === 'no_clock_in');
    expect(noClockIn).toHaveLength(1);
    expect(noClockIn[0].referenceKind).toBe('attendance_date');
    expect(noClockIn[0].recipientRole).toBe('owner');
    // The date it names really has no clock-in at that branch.
    const onThatDate = data.attendance.filter(
      (record) =>
        record.branchId === noClockIn[0].branchId &&
        record.businessDate === noClockIn[0].referenceId,
    );
    expect(onThatDate).toEqual([]);
  });

  it('leaves the message log out of a window too short to hold that date', async () => {
    const data = await generateSeed(NOW, { historyDays: 3 });

    expect(data.messages.filter((message) => message.event === 'no_clock_in')).toEqual([]);
    // And the attendance itself is still generated for the short window.
    expect(data.attendance.length).toBeGreaterThan(0);
  });

  it('writes notes inside FR-52 and FR-23, with unread ones for the owner to find', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    expect(data.notes.length).toBeGreaterThan(3);
    for (const note of data.notes) {
      expect(note.body.length).toBeGreaterThanOrEqual(10);
      expect(note.body.length).toBeLessThanOrEqual(500);
      expect(note.body).toMatch(/^[\p{L}\p{Nd} .,\-()/&'%]*$/u);
      expect(note.body).toContain('(demo)');
      expect(note.createdAt).toBeLessThanOrEqual(NOW.getTime());
      // The pair the column's CHECK ties together.
      expect(note.readById === null).toBe(note.readAt === null);
    }
    expect(data.notes.filter((note) => note.readAt === null).length).toBeGreaterThan(0);
    expect(data.notes.filter((note) => note.readAt !== null).length).toBeGreaterThan(0);
  });

  it('marks every read note as read by the owner, which invariant A asserts', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const readers = new Set(
      data.notes.filter((note) => note.readById !== null).map((note) => note.readById),
    );

    expect([...readers]).toEqual([DEMO_OWNER.id]);
  });

  it('is deterministic: two runs for the same instant agree', async () => {
    const first = await generateSeed(NOW, { historyDays: 10 });
    const second = await generateSeed(NOW, { historyDays: 10 });

    expect(first.attendance).toEqual(second.attendance);
    expect(first.notes).toEqual(second.notes);
  });
});

describe('the seeded supplies, recipes and counts (slice 2)', () => {
  it('lands every supply balance on the sum of its own location ledger (invariant S)', async () => {
    const data = await generateSeed(NOW, { historyDays: 10 });

    const ledger = new Map<string, number>();
    for (const movement of data.supplyMovements) {
      const key = `${movement.stockLocation}|${movement.supplyItemId}`;
      ledger.set(key, (ledger.get(key) ?? 0) + movement.quantityDelta);
    }
    for (const balance of data.supplyStock) {
      const key = `${balance.stockLocation}|${balance.supplyItemId}`;
      expect(balance.quantityOnHand).toBe(ledger.get(key) ?? 0);
    }
    expect(data.supplyStock.every((balance) => balance.quantityOnHand >= 0)).toBe(true);
    expect(data.supplyMovements.length).toBeGreaterThan(0);
  });

  it('gives every supply item a balance row centrally and at every branch', async () => {
    const data = await generateSeed(NOW, { historyDays: 3 });

    const expected = data.supplyItems.length * (data.branches.length + 1);
    expect(data.supplyStock).toHaveLength(expected);
    expect(data.supplyStock.filter((balance) => balance.stockLocation === 'central')).toHaveLength(
      data.supplyItems.length,
    );
    expect(
      data.supplyStock.every(
        (balance) => (balance.branchId === null) === (balance.stockLocation === 'central'),
      ),
    ).toBe(true);
  });

  it('keeps a branch supply balance under 1.000, so the NFR-13 value check stays meaningful', async () => {
    const data = await generateSeed(NOW, { historyDays: 20 });

    const branchBalances = data.supplyStock.filter((balance) => balance.branchId !== null);
    expect(branchBalances.length).toBeGreaterThan(0);
    expect(branchBalances.every((balance) => balance.quantityOnHand <= 999)).toBe(true);
  });

  it('pairs every distribution with one movement out and one movement in per line', async () => {
    const data = await generateSeed(NOW, { historyDays: 10 });

    expect(data.distributions.length).toBeGreaterThan(0);
    for (const distribution of data.distributions) {
      const movements = data.supplyMovements.filter(
        (movement) => movement.distributionId === distribution.id,
      );
      expect(movements).toHaveLength(distribution.lines.length * 2);
      expect(movements.filter((movement) => movement.type === 'distribution_out')).toHaveLength(
        distribution.lines.length,
      );
      expect(movements.reduce((sum, movement) => sum + movement.quantityDelta, 0)).toBe(0);
    }
  });

  it('derives the cost of a recipe product from its components', async () => {
    const data = await generateSeed(NOW, { historyDays: 3 });

    const costById = new Map(data.supplyItems.map((item) => [item.id, item.costPerUnitAmount]));
    const recipeProducts = data.products.filter((product) => product.hppSource === 'recipe');
    expect(recipeProducts.length).toBeGreaterThan(0);
    for (const product of recipeProducts) {
      const derived = data.recipeComponents
        .filter((component) => component.productId === product.id)
        .reduce(
          (sum, component) =>
            sum + component.quantityPerUnit * (costById.get(component.supplyItemId) ?? 0),
          0,
        );
      expect(derived).toBeGreaterThan(0);
      expect(product.hppAmount).toBe(derived);
    }
  });

  it('never gives a recipe to a product whose cost changed in the past (FR-42)', async () => {
    const data = await generateSeed(NOW, { historyDays: 3 });

    const changed: readonly string[] = SEED_COST_CHANGES.map((change) => change.sku);
    expect(
      data.products.filter(
        (product) => changed.includes(product.sku) && product.hppSource === 'recipe',
      ),
    ).toEqual([]);
  });

  it('counts a line against the balance the ledger holds at that moment', async () => {
    const data = await generateSeed(NOW, { historyDays: 12 });

    expect(data.stockCounts.length).toBeGreaterThan(0);
    for (const count of data.stockCounts) {
      for (const line of count.lines) {
        const recorded = data.movements
          .filter(
            (movement) =>
              movement.branchId === count.branchId &&
              movement.productId === line.productId &&
              movement.createdAt < count.submittedAt,
          )
          .reduce((sum, movement) => sum + movement.quantityDelta, 0);
        expect(line.recordedQuantity).toBe(recorded);
        expect(line.variance).toBe(line.countedQuantity - line.recordedQuantity);
        expect(line.countedQuantity).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('gives each confirmed difference one adjustment movement, and a rejected one none', async () => {
    const data = await generateSeed(NOW, { historyDays: 12 });

    for (const count of data.stockCounts) {
      for (const line of count.lines) {
        const movements = data.movements.filter(
          (movement) => movement.stockCountId === count.id && movement.productId === line.productId,
        );
        const shouldMove = line.decision === 'confirmed' && line.variance !== 0;
        expect(movements).toHaveLength(shouldMove ? 1 : 0);
        if (shouldMove) {
          expect(movements[0]).toMatchObject({
            type: 'adjustment',
            reason: 'stock_count',
            quantityDelta: line.variance,
          });
        }
      }
    }
  });

  it('leaves a count waiting for the owner at the two branches it names', async () => {
    const data = await generateSeed(NOW, { historyDays: 12 });

    const pending = data.stockCounts.filter((count) => count.status === 'pending');
    const codeById = new Map(data.branches.map((branch) => [branch.id, branch.code]));
    expect(pending.length).toBe(2);
    expect(pending.map((count) => codeById.get(count.branchId)).sort()).toEqual(['ANT', 'BBT']);
    expect(pending.every((count) => count.businessDate === TODAY)).toBe(true);
    expect(pending.every((count) => count.settledById === null && count.settledAt === null)).toBe(
      true,
    );
  });

  it('is deterministic for the supplies and the counts as well', async () => {
    const first = await generateSeed(NOW, { historyDays: 6 });
    const second = await generateSeed(NOW, { historyDays: 6 });

    expect(second.supplyMovements).toEqual(first.supplyMovements);
    expect(second.distributions).toEqual(first.distributions);
    expect(second.stockCounts).toEqual(first.stockCounts);
  });
});

describe('the seeded promos and claims (slice 5: FR-55, FR-56, FR-57)', () => {
  it('seeds the five promo states the owner table can show', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });

    const byName = new Map(data.promos.map((promo) => [promo.name, promo]));
    expect(data.promos).toHaveLength(5);
    expect(byName.get('Promo Akhir Pekan (Demo)')).toMatchObject({
      isActive: true,
      startsOn: addDays(TODAY, -6),
      endsOn: addDays(TODAY, 6),
    });
    expect(byName.get('Promo Pelajar (Demo)')?.startsOn).toBe(addDays(TODAY, 3));
    expect(byName.get('Promo Hujan Sore (Demo)')?.isActive).toBe(false);
    // Every promo applies to at least one branch (FR-55, invariant M).
    for (const promo of data.promos) {
      expect(data.promoBranches.filter((link) => link.promoId === promo.id).length).toBeGreaterThan(
        0,
      );
    }
  });

  it('fills the limited promo to exactly its maximum, and no further', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });

    const limited = data.promos.find((promo) => promo.name === 'Promo Botol Kedua (Demo)');
    const claims = data.promoClaims.filter((claim) => claim.promoId === limited?.id);
    expect(limited?.maxClaims).toBe(60);
    expect(claims).toHaveLength(60);
  });

  it('never gives a promo more claims than its maximum (invariant M)', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });

    for (const promo of data.promos) {
      const claims = data.promoClaims.filter((claim) => claim.promoId === promo.id);
      expect(claims.length).toBeLessThanOrEqual(promo.maxClaims);
    }
  });

  it('claims only at a branch the promo applies to, inside its period (FR-56)', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });
    const salesById = new Map(data.sales.map((sale) => [sale.id, sale]));

    expect(data.promoClaims.length).toBeGreaterThan(300);
    for (const claim of data.promoClaims) {
      const promo = data.promos.find((candidate) => candidate.id === claim.promoId);
      const sale = salesById.get(claim.saleId);
      expect(sale?.branchId).toBe(claim.branchId);
      expect(
        data.promoBranches.some(
          (link) => link.promoId === claim.promoId && link.branchId === claim.branchId,
        ),
      ).toBe(true);
      expect((sale?.businessDate ?? '') >= (promo?.startsOn ?? '')).toBe(true);
      expect((sale?.businessDate ?? '') <= (promo?.endsOn ?? '')).toBe(true);
    }
  });

  it('recomputes the sale a claim belongs to: the promo replaces any discount (FR-7)', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });
    const salesById = new Map(data.sales.map((sale) => [sale.id, sale]));

    for (const claim of data.promoClaims) {
      const sale = salesById.get(claim.saleId);
      expect(sale?.discount).toBeNull();
      expect(sale?.discountAmount).toBe(0);
      expect(sale?.promoId).toBe(claim.promoId);
      expect(sale?.promoDiscountAmount).toBe(claim.discountAmount);
      // The stored total is the arithmetic of FR-14 with the promo in place.
      const branch = SEED_BRANCHES.find((candidate) => candidate.id === sale?.branchId);
      const expected = calculateSale({
        lines: (sale?.items ?? []).map((item) => ({
          unitPriceAmount: item.product.priceAmount,
          quantity: item.quantity,
        })),
        reduction: {
          kind: 'promo',
          promoId: claim.promoId,
          rule: data.promos.find((promo) => promo.id === claim.promoId)?.rule ?? {
            type: 'percent',
            value: 1,
          },
        },
        tax: { enabled: branch?.taxEnabled ?? false, ratePercent: branch?.taxRatePercent ?? 11 },
      });
      expect(sale?.totalAmount).toBe(expected.totalAmount);
      expect(sale?.taxAmount).toBe(expected.taxAmount);
      expect(sale?.amountReceived).toBeGreaterThanOrEqual(expected.totalAmount);
      expect(sale?.changeAmount).toBe((sale?.amountReceived ?? 0) - expected.totalAmount);
    }
  });

  it('gives one sale at most one claim (FR-56)', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });

    const saleIds = data.promoClaims.map((claim) => claim.saleId);
    expect(new Set(saleIds).size).toBe(saleIds.length);
  });

  it('writes one promo_limit_reached message for the promo that filled up (ADR 0009)', async () => {
    const data = await generateSeed(NOW, { historyDays: HISTORY_DAYS });

    const limitMessages = data.messages.filter(
      (message) => message.event === 'promo_limit_reached',
    );
    expect(limitMessages).toHaveLength(1);
    expect(limitMessages[0]).toMatchObject({
      recipientRole: 'owner',
      referenceKind: 'promo',
      branchId: null,
    });
    expect(limitMessages[0].messageText).toContain('60 klaim');
  });

  it('produces the same promos and claims on every run (PRD section 10)', async () => {
    const first = await generateSeed(NOW, { historyDays: 20 });
    const second = await generateSeed(NOW, { historyDays: 20 });

    expect(first.promos).toEqual(second.promos);
    expect(first.promoClaims).toEqual(second.promoClaims);
  });
});

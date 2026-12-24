import { describe, expect, it } from 'vitest';
import { SEED_BRANCHES } from '@/features/demo/seed/branches';
import { SEED_PRODUCTS } from '@/features/demo/seed/catalog';
import { SAMPLE_BRANCHES, SAMPLE_PRODUCTS } from './sample-menu';
import {
  addProduct,
  allBranchNetSales,
  branchSummaries,
  chooseBranch,
  clearOrder,
  completeSale,
  initialSimulation,
  orderTotals,
  removeOne,
  type SimulationState,
} from './simulation';

const TODAY = '2026-12-24';

function withOrder(skus: string[], branchCode = 'DAG'): SimulationState {
  return skus.reduce(addProduct, chooseBranch(initialSimulation(), branchCode));
}

describe('the sample menu', () => {
  it('names every product with the price the seed sells it at', () => {
    const fromSeed = SAMPLE_PRODUCTS.map((sample) => {
      const seeded = SEED_PRODUCTS.find((product) => product.sku === sample.sku);
      return { sku: sample.sku, name: seeded?.name, priceAmount: seeded?.priceAmount };
    });

    expect(fromSeed).toEqual(SAMPLE_PRODUCTS);
  });

  it('lists the seeded branches with their state and tax setting', () => {
    const fromSeed = SEED_BRANCHES.map(({ code, name, isActive, taxEnabled, taxRatePercent }) => ({
      code,
      name,
      isActive,
      taxEnabled,
      taxRatePercent,
    }));

    expect(fromSeed).toEqual(SAMPLE_BRANCHES);
  });

  it('carries no cost field to the browser', () => {
    expect(JSON.stringify(SAMPLE_PRODUCTS)).not.toMatch(/hpp|cost/i);
  });
});

describe('the order on the simulated till', () => {
  it('starts at Cabang Dago with an empty order and no sales', () => {
    expect(initialSimulation()).toEqual({ branchCode: 'DAG', lines: [], sales: [] });
  });

  it('adds a product a second time as a quantity of two', () => {
    expect(withOrder(['KOP-001', 'KOP-001']).lines).toEqual([{ sku: 'KOP-001', quantity: 2 }]);
  });

  it('removes a line when its last unit is taken off', () => {
    expect(removeOne(withOrder(['KOP-001', 'TEH-001']), 'KOP-001').lines).toEqual([
      { sku: 'TEH-001', quantity: 1 },
    ]);
  });

  it('empties the order', () => {
    expect(clearOrder(withOrder(['KOP-001'])).lines).toEqual([]);
  });

  it('totals a three-item order without tax at Cabang Dago', () => {
    expect(orderTotals(withOrder(['KOP-001', 'RTI-001', 'TEH-001'])).totalAmount).toBe(44_000);
  });

  it('adds 11% tax at Cabang Buah Batu, as the sale endpoint does', () => {
    const totals = orderTotals(withOrder(['KOP-001', 'RTI-001', 'TEH-001'], 'BBT'));

    expect(totals).toMatchObject({ subtotalAmount: 44_000, taxAmount: 4_840, totalAmount: 48_840 });
  });

  it('refuses to open the till of the deactivated branch', () => {
    expect(chooseBranch(initialSimulation(), 'CHP').branchCode).toBe('DAG');
  });
});

describe('a completed sale', () => {
  it('numbers the first sale of the day at a branch 0001', () => {
    const state = completeSale(withOrder(['KOP-001']), TODAY);

    expect(state.sales[0]).toEqual({
      number: 'DAG-261224-0001',
      branchCode: 'DAG',
      itemCount: 1,
      totalAmount: 18_000,
    });
  });

  it('counts each branch on its own', () => {
    const atDago = completeSale(withOrder(['KOP-001']), TODAY);
    const atBuahBatu = completeSale(addProduct(chooseBranch(atDago, 'BBT'), 'TEH-001'), TODAY);
    const secondAtDago = completeSale(
      addProduct(chooseBranch(atBuahBatu, 'DAG'), 'TEH-001'),
      TODAY,
    );

    expect(secondAtDago.sales.map((sale) => sale.number)).toEqual([
      'DAG-261224-0002',
      'BBT-261224-0001',
      'DAG-261224-0001',
    ]);
  });

  it('clears the order once it is paid', () => {
    expect(completeSale(withOrder(['KOP-001']), TODAY).lines).toEqual([]);
  });

  it('leaves the state unchanged when the order is empty', () => {
    const empty = initialSimulation();

    expect(completeSale(empty, TODAY)).toBe(empty);
  });

  it('shows up in its branch row of the owner dashboard, tax included', () => {
    const state = completeSale(withOrder(['KOP-001', 'RTI-001', 'TEH-001'], 'BBT'), TODAY);
    const buahBatu = branchSummaries(state).find((row) => row.branch.code === 'BBT');

    expect(buahBatu).toMatchObject({ netSalesAmount: 48_840, saleCount: 1 });
  });

  it('adds up every branch in the all-branch figure', () => {
    const atDago = completeSale(withOrder(['KOP-001']), TODAY);
    const both = completeSale(addProduct(chooseBranch(atDago, 'ANT'), 'MKN-001'), TODAY);

    expect(allBranchNetSales(both)).toBe(43_000);
  });
});

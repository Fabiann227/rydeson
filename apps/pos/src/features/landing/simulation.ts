import { formatTransactionNumber } from '@/domain/branch';
import { calculateSale, MAX_LINE_QUANTITY, type SaleTotals } from '@/domain/sale';
import type { BusinessDate } from '@/domain/time';
import {
  FIRST_BRANCH_CODE,
  SAMPLE_BRANCHES,
  SAMPLE_PRODUCTS,
  type SampleBranch,
  type SampleProduct,
} from './sample-menu';

/**
 * The landing page's "one sale, two screens" simulation, as pure state transitions.
 *
 * It uses the application's own rules rather than a copy of them: `calculateSale` for the
 * totals (so Cabang Buah Batu's 11% tax is added exactly as the sale endpoint adds it) and
 * `formatTransactionNumber` for the number on the receipt. Nothing here is stored or sent;
 * the state lives in the visitor's browser tab and is gone on reload.
 */
export type OrderLine = { sku: string; quantity: number };

export type SimulatedSale = {
  number: string;
  branchCode: string;
  itemCount: number;
  totalAmount: number;
};

export type SimulationState = {
  branchCode: string;
  lines: OrderLine[];
  /** Newest first. */
  sales: SimulatedSale[];
};

export type BranchSummary = {
  branch: SampleBranch;
  netSalesAmount: number;
  saleCount: number;
};

export function initialSimulation(): SimulationState {
  return { branchCode: FIRST_BRANCH_CODE, lines: [], sales: [] };
}

export function productBySku(sku: string): SampleProduct {
  const product = SAMPLE_PRODUCTS.find((candidate) => candidate.sku === sku);
  if (!product) {
    throw new Error(`No sample product ${sku}`);
  }
  return product;
}

export function branchByCode(code: string): SampleBranch {
  const branch = SAMPLE_BRANCHES.find((candidate) => candidate.code === code);
  if (!branch) {
    throw new Error(`No sample branch ${code}`);
  }
  return branch;
}

/** Only an active branch has a till: a deactivated one keeps its history and sells nothing. */
export function chooseBranch(state: SimulationState, code: string): SimulationState {
  return branchByCode(code).isActive ? { ...state, branchCode: code } : state;
}

export function addProduct(state: SimulationState, sku: string): SimulationState {
  productBySku(sku);
  const existing = state.lines.find((line) => line.sku === sku);
  if (!existing) {
    return { ...state, lines: [...state.lines, { sku, quantity: 1 }] };
  }
  const quantity = Math.min(existing.quantity + 1, MAX_LINE_QUANTITY);
  return {
    ...state,
    lines: state.lines.map((line) => (line.sku === sku ? { ...line, quantity } : line)),
  };
}

export function removeOne(state: SimulationState, sku: string): SimulationState {
  return {
    ...state,
    lines: state.lines
      .map((line) => (line.sku === sku ? { ...line, quantity: line.quantity - 1 } : line))
      .filter((line) => line.quantity > 0),
  };
}

export function clearOrder(state: SimulationState): SimulationState {
  return { ...state, lines: [] };
}

/** The order's totals at the chosen branch, with its tax setting. */
export function orderTotals(state: SimulationState): SaleTotals {
  const branch = branchByCode(state.branchCode);
  return calculateSale({
    lines: state.lines.map((line) => ({
      unitPriceAmount: productBySku(line.sku).priceAmount,
      quantity: line.quantity,
    })),
    reduction: null,
    tax: { enabled: branch.taxEnabled, ratePercent: branch.taxRatePercent },
  });
}

/**
 * Pays the order in exact cash and files it as that branch's next sale of the day. An empty
 * order is not a sale, so the state comes back unchanged.
 */
export function completeSale(state: SimulationState, today: BusinessDate): SimulationState {
  if (state.lines.length === 0) {
    return state;
  }
  const sequence = state.sales.filter((sale) => sale.branchCode === state.branchCode).length + 1;
  const sale: SimulatedSale = {
    number: formatTransactionNumber(state.branchCode, today, sequence),
    branchCode: state.branchCode,
    itemCount: state.lines.reduce((sum, line) => sum + line.quantity, 0),
    totalAmount: orderTotals(state).totalAmount,
  };
  return { ...state, lines: [], sales: [sale, ...state.sales] };
}

/** What the owner's dashboard shows per branch: net sales include tax, as in the app. */
export function branchSummaries(state: SimulationState): BranchSummary[] {
  return SAMPLE_BRANCHES.map((branch) => {
    const sales = state.sales.filter((sale) => sale.branchCode === branch.code);
    return {
      branch,
      netSalesAmount: sales.reduce((sum, sale) => sum + sale.totalAmount, 0),
      saleCount: sales.length,
    };
  });
}

export function allBranchNetSales(state: SimulationState): number {
  return state.sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
}

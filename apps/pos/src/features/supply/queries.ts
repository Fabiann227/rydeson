import 'server-only';
import { readTransaction } from '@/db/client';
import { DomainError } from '@/domain/errors';
import { isLowStock } from '@/domain/stock';
import { CENTRAL_LOCATION, locationKey, type StockLocation } from '@/domain/supply';
import { listActiveBranches } from '@/features/branches/repository';
import { ALL_BRANCHES } from '@/lib/scope';
import {
  countSupplyMovements,
  findSupplyItemBasics,
  listSupplyBalances,
  listSupplyItemBasics,
  listSupplyMovements,
  findDistribution,
  type SupplyBalanceRow,
} from './repository';
import {
  SUPPLY_CARD_PAGE_SIZE,
  distributionReference,
  supplyScopeAdmits,
  type DistributionSheet,
  type DistributionView,
  type SupplyBalanceView,
  type SupplyCard,
  type SupplyMonitor,
  type SupplyStockScope,
} from './schema';
import { toSupplyMovement } from './service';

/**
 * The read models of the supply screens. Every one takes a `SupplyStockScope`, resolved once
 * per request by `resolveSupplyScope`, and none of them selects a cost column (§8.4).
 *
 * `locationName` is filled by the caller's catalogue for the central store, because the word
 * "Pusat" / "Central" is user-visible text and lives in `src/messages` (module rule 4).
 */
function toBalanceView(row: SupplyBalanceRow, centralName: string): SupplyBalanceView {
  return {
    stockLocation: row.stockLocation,
    branchId: row.branchId,
    locationName: row.branchName ?? centralName,
    branchCode: row.branchCode,
    supplyItemId: row.supplyItemId,
    name: row.name,
    unit: row.unit,
    quantityOnHand: row.quantityOnHand,
    lowStockThreshold: row.lowStockThreshold,
    isActive: row.isActive,
    isLowStock: row.isLowStock,
  };
}

/** FR-26: every supply balance in scope, the ones needing attention first. */
export function getSupplyMonitor(scope: SupplyStockScope, centralName: string): SupplyMonitor {
  return readTransaction((tx) => {
    const rows = listSupplyBalances(tx, scope).map((row) => toBalanceView(row, centralName));
    return {
      rows,
      lowStockCount: rows.filter((row) => row.isLowStock).length,
      zeroCount: rows.filter((row) => row.quantityOnHand === 0).length,
    };
  });
}

/**
 * One item's balance and ledger at one location, newest first, each movement with the balance
 * after it (FR-24, FR-26). A location outside the scope and an unknown item are the same
 * answer, `not_found`, so neither can be probed (FR-41).
 */
export function getSupplyCard(
  scope: SupplyStockScope,
  location: StockLocation,
  supplyItemId: string,
  page: number,
  centralName: string,
): SupplyCard {
  if (!supplyScopeAdmits(scope, location)) {
    throw new DomainError('not_found');
  }
  return readTransaction((tx) => {
    const item = findSupplyItemBasics(tx, supplyItemId);
    if (!item) {
      throw new DomainError('not_found');
    }
    const balances = listSupplyBalances(tx, scope)
      .filter((row) => row.supplyItemId === supplyItemId)
      .map((row) => toBalanceView(row, centralName));
    const key = locationKey(location);
    const here = balances.find((row) => row.stockLocation === key);
    if (!here) {
      throw new DomainError('not_found');
    }
    const totalItems = countSupplyMovements(tx, location, supplyItemId);
    const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
    return {
      item: { id: item.id, name: item.name, unit: item.unit, isActive: item.isActive },
      location: { key, name: here.locationName, isCentral: key === CENTRAL_LOCATION },
      quantityOnHand: here.quantityOnHand,
      lowStockThreshold: here.lowStockThreshold,
      isLowStock: isLowStock(here.quantityOnHand, here.lowStockThreshold),
      otherLocations: balances.filter((row) => row.stockLocation !== key),
      page: safePage,
      pageSize: SUPPLY_CARD_PAGE_SIZE,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / SUPPLY_CARD_PAGE_SIZE)),
      movements: listSupplyMovements(tx, location, supplyItemId, {
        limit: SUPPLY_CARD_PAGE_SIZE,
        offset: (safePage - 1) * SUPPLY_CARD_PAGE_SIZE,
      }).map(toSupplyMovement),
    };
  });
}

/**
 * What `/distribusi/baru` needs: the active branches a distribution may name, every active
 * item, and the balance at both ends so the form can state what is left after a line.
 * Owner only — it carries the central balances.
 */
export function getDistributionSheet(): DistributionSheet {
  return readTransaction((tx) => {
    const balances = listSupplyBalances(tx, { includeCentral: true, branches: ALL_BRANCHES });
    const items = listSupplyItemBasics(tx).filter((item) => item.isActive);
    return {
      branches: listActiveBranches(tx, ALL_BRANCHES).map((branch) => ({
        id: branch.id,
        code: branch.code,
        name: branch.name,
      })),
      items: items.map((item) => {
        const mine = balances.filter((row) => row.supplyItemId === item.id);
        const branchQuantities: Record<string, number> = {};
        for (const row of mine) {
          if (row.branchId !== null) {
            branchQuantities[row.branchId] = row.quantityOnHand;
          }
        }
        return {
          id: item.id,
          name: item.name,
          unit: item.unit,
          centralQuantity:
            mine.find((row) => row.stockLocation === CENTRAL_LOCATION)?.quantityOnHand ?? 0,
          branchQuantities,
        };
      }),
    };
  });
}

/** One stored distribution, read-only (FR-46). Outside the scope answers `not_found`. */
export function getDistribution(scope: SupplyStockScope, distributionId: string): DistributionView {
  const record = readTransaction((tx) => findDistribution(tx, scope, distributionId));
  if (!record) {
    throw new DomainError('not_found');
  }
  return {
    id: record.id,
    reference: distributionReference(record.id),
    direction: record.direction,
    branchId: record.branchId,
    branchName: record.branchName,
    branchCode: record.branchCode,
    createdBy: record.createdBy,
    createdAt: record.createdAt.toISOString(),
    lines: record.lines,
    itemCount: record.lines.length,
  };
}

/**
 * One branch's supply balances, read-only, for the staff screen (F-14: "staff see their
 * branch's ingredient and packaging stock"). No cost, no central balance.
 */
export function getBranchSupplyStock(
  scope: SupplyStockScope,
  centralName: string,
): SupplyBalanceView[] {
  return readTransaction((tx) =>
    listSupplyBalances(tx, { ...scope, includeCentral: false }).map((row) =>
      toBalanceView(row, centralName),
    ),
  );
}

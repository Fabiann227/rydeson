/**
 * The words a staff session may never see (NFR-13, BR-5).
 *
 * `COST_PROPERTY_NAMES` are the response and query property names that carry a cost, a profit
 * or a margin. `COST_LABEL_KEYS` are the catalogue keys whose text labels them on an owner
 * screen, in both languages. `src/test/cost-tokens.test.ts` walks every staff-reachable page,
 * endpoint and export in `id` and in `en` and asserts that none of these appears, and that no
 * seeded HPP value that is not also a selling price appears either.
 *
 * A slice that adds a cost figure adds its property name and its label key here. That is the
 * one maintenance obligation the guarantee has.
 */
export const COST_PROPERTY_NAMES = [
  'hppAmount',
  'hppSource',
  'costAmount',
  'costOfGoodsAmount',
  'grossProfitAmount',
  'marginTenths',
  'marginPercent',
  'netResultAmount',
  'costPerUnitAmount',
] as const;

export const COST_LABEL_KEYS = [
  'products.hpp',
  'products.hppHelp',
  'products.columnHpp',
  'products.columnMargin',
  'products.errorHpp',
  'products.hppAbovePrice',
  'report.cogs',
  'report.grossProfit',
  'report.profitPerBranch',
  'dashboard.grossProfit',
] as const;

/**
 * The identifiers only `features/reports` and `features/catalog` may name (architecture 4
 * rule 7). `features/checkout/repository.ts` is the one further exception: the sale has to
 * copy the HPP onto its line (FR-42), and it never puts it in a response.
 */
export const COST_COLUMN_NAMES = [
  'hpp_amount',
  'cost_per_unit_amount',
  'hppAmount',
  'costPerUnitAmount',
] as const;

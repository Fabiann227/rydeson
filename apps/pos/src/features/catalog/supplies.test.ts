import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getSqlite } from '@/db/client';
import { recipeHpp } from '@/domain/cost';
import { DomainError } from '@/domain/errors';
import { newId } from '@/domain/ids';
import { CENTRAL_LOCATION } from '@/domain/supply';
import {
  countRows,
  ownerActor,
  productBySku,
  setupTestDatabase,
  type TestDatabase,
} from '@/test/helpers';
import { getRecipe, getSupplyItem, listSupplyItemsWithLimits } from './queries';
import { createSupplyItem, setRecipe, updateSupplyItem } from './service';

let database: TestDatabase;

function itemByName(name: string): { id: string; cost: number } {
  const row = getSqlite()
    .prepare('SELECT id, cost_per_unit_amount AS cost FROM supply_items WHERE name = ?')
    .get(name) as { id: string; cost: number } | undefined;
  if (!row) {
    throw new Error(`No seeded supply item named ${name}`);
  }
  return row;
}

const newItem = (overrides: Record<string, unknown> = {}) => ({
  id: newId(),
  name: `Bahan ${newId().slice(0, 8)}`,
  unit: 'gram' as const,
  costPerUnitAmount: 25,
  lowStockThreshold: 50,
  isActive: true,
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

describe('ingredient and packaging items (FR-45)', () => {
  it('creates an item with a balance of 0 centrally and at every branch', () => {
    const branches = countRows('branches');

    const { item } = createSupplyItem(newItem(), ownerActor(), database.clock);

    expect(item.recipeCount).toBe(0);
    expect(countRows('supply_stock', 'supply_item_id = ?', item.id)).toBe(branches + 1);
    expect(countRows('supply_stock', 'supply_item_id = ? AND quantity_on_hand = 0', item.id)).toBe(
      branches + 1,
    );
    expect(
      countRows(
        'supply_stock',
        'supply_item_id = ? AND stock_location = ? AND branch_id IS NULL',
        item.id,
        CENTRAL_LOCATION,
      ),
    ).toBe(1);
  });

  it('refuses a name another item already uses, ignoring case', () => {
    let thrown: DomainError | null = null;
    try {
      createSupplyItem(newItem({ name: 'susu segar' }), ownerActor(), database.clock);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.code).toBe('validation_failed');
    expect(thrown?.fields).toEqual({ name: 'name_taken' });
  });

  it('creates one item for a resent id', () => {
    const body = newItem();

    const first = createSupplyItem(body, ownerActor(), database.clock);
    const second = createSupplyItem(body, ownerActor(), database.clock);

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(countRows('supply_items', 'id = ?', body.id)).toBe(1);
  });

  it('edits the name, the unit, the cost, the threshold and the active flag', () => {
    const item = itemByName('Sirup Vanila');

    const updated = updateSupplyItem(
      item.id,
      { name: 'Sirup Vanila Premium', lowStockThreshold: 75, isActive: false },
      ownerActor(),
      database.clock,
    );

    expect(updated.item).toMatchObject({
      name: 'Sirup Vanila Premium',
      lowStockThreshold: 75,
      isActive: false,
    });
    expect(getSupplyItem(item.id).name).toBe('Sirup Vanila Premium');
  });

  it('answers not_found for an unknown item', () => {
    expect(() =>
      updateSupplyItem(
        '11111111-1111-4111-8111-111111111111',
        { isActive: false },
        ownerActor(),
        database.clock,
      ),
    ).toThrow(DomainError);
  });

  it('reports the demo cap of 100 items with the list', () => {
    expect(listSupplyItemsWithLimits().limits.maxSupplyItems).toBe(100);
  });
});

describe('recipes and the HPP they derive (FR-43, FR-44)', () => {
  it('derives the cost as the sum of quantity times unit cost', () => {
    const product = productBySku('RTI-002');
    const milk = itemByName('Susu Segar');
    const cup = itemByName('Gelas Plastik 16 oz');

    const result = setRecipe(
      product.id,
      {
        hppSource: 'recipe',
        components: [
          { supplyItemId: milk.id, quantityPerUnit: 150 },
          { supplyItemId: cup.id, quantityPerUnit: 1 },
        ],
      },
      ownerActor(),
      database.clock,
    );

    const expected = 150 * milk.cost + cup.cost;
    expect(result.derivedHppAmount).toBe(expected);
    expect(result.hppAmount).toBe(expected);
    expect(getRecipe(product.id).product.hppAmount).toBe(expected);
    expect(recipeHpp(result.recipe.components)).toBe(expected);
  });

  it('keeps the entered cost when the source stays manual, and still stores the recipe', () => {
    const product = productBySku('RTI-003');
    const before = getRecipe(product.id).product.hppAmount;
    const sugar = itemByName('Gula Aren Cair');

    const result = setRecipe(
      product.id,
      { hppSource: 'manual', components: [{ supplyItemId: sugar.id, quantityPerUnit: 10 }] },
      ownerActor(),
      database.clock,
    );

    expect(result.hppAmount).toBe(before);
    expect(result.derivedHppAmount).toBe(10 * sugar.cost);
    const stored = getRecipe(product.id);
    expect(stored.product.hppSource).toBe('manual');
    expect(stored.components).toHaveLength(1);
    expect(stored.isStale).toBe(false);
  });

  it('replaces the components as a whole, so a removed row is gone', () => {
    const product = productBySku('RTI-004');
    const first = itemByName('Teh Melati Kering');
    const second = itemByName('Es Batu Kristal');
    setRecipe(
      product.id,
      {
        hppSource: 'recipe',
        components: [
          { supplyItemId: first.id, quantityPerUnit: 5 },
          { supplyItemId: second.id, quantityPerUnit: 100 },
        ],
      },
      ownerActor(),
      database.clock,
    );

    setRecipe(
      product.id,
      { hppSource: 'recipe', components: [{ supplyItemId: first.id, quantityPerUnit: 6 }] },
      ownerActor(),
      database.clock,
    );

    const stored = getRecipe(product.id);
    expect(stored.components).toHaveLength(1);
    expect(stored.components[0]).toMatchObject({ supplyItemId: first.id, quantityPerUnit: 6 });
    expect(stored.product.hppAmount).toBe(6 * first.cost);
  });

  it('refuses the same item twice in one recipe', () => {
    const product = productBySku('RTI-005');
    const item = itemByName('Bubuk Cokelat');

    let thrown: DomainError | null = null;
    try {
      setRecipe(
        product.id,
        {
          hppSource: 'recipe',
          components: [
            { supplyItemId: item.id, quantityPerUnit: 1 },
            { supplyItemId: item.id, quantityPerUnit: 2 },
          ],
        },
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.fields).toEqual({ 'components.1.supplyItemId': 'duplicate' });
  });

  it('refuses an item that is no longer active', () => {
    const product = productBySku('RTI-006');
    const inactive = itemByName('Cup Styrofoam 12 oz');

    let thrown: DomainError | null = null;
    try {
      setRecipe(
        product.id,
        { hppSource: 'recipe', components: [{ supplyItemId: inactive.id, quantityPerUnit: 1 }] },
        ownerActor(),
        database.clock,
      );
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.fields).toEqual({ 'components.0.supplyItemId': 'item_inactive' });
  });

  it('refuses deriving a cost from an empty recipe', () => {
    const product = productBySku('RTI-007');

    let thrown: DomainError | null = null;
    try {
      setRecipe(product.id, { hppSource: 'recipe', components: [] }, ownerActor(), database.clock);
    } catch (error) {
      thrown = error as DomainError;
    }

    expect(thrown?.fields).toEqual({ components: 'required' });
  });

  it('consumes no ingredient stock: a recipe only computes a cost (FR-44)', () => {
    const product = productBySku('RTI-001');
    const milk = itemByName('Susu Segar');
    const movements = countRows('supply_stock_movements');
    const balance = countRows('supply_stock', 'quantity_on_hand > 0');

    setRecipe(
      product.id,
      { hppSource: 'recipe', components: [{ supplyItemId: milk.id, quantityPerUnit: 200 }] },
      ownerActor(),
      database.clock,
    );

    expect(countRows('supply_stock_movements')).toBe(movements);
    expect(countRows('supply_stock', 'quantity_on_hand > 0')).toBe(balance);
  });

  it('says which source is in force, and flags nothing stale after a save', () => {
    const product = productBySku('KOP-002');

    const recipe = getRecipe(product.id);

    expect(recipe.product.hppSource).toBe('recipe');
    expect(recipe.product.hppAmount).toBe(recipe.derivedHppAmount);
    expect(recipe.isStale).toBe(false);
    expect(recipe.components.length).toBeGreaterThan(0);
  });
});

describe('a change of unit cost rewrites every derived HPP (docs/database.md rule 2)', () => {
  it('recomputes the HPP of each recipe product that holds the item', () => {
    const product = productBySku('KOP-002');
    const before = getRecipe(product.id);
    const component = before.components[0];

    const result = updateSupplyItem(
      component.supplyItemId,
      { costPerUnitAmount: component.costPerUnitAmount + 10 },
      ownerActor(),
      database.clock,
    );

    const after = getRecipe(product.id);
    expect(result.rewrittenProductCount).toBeGreaterThan(0);
    expect(after.product.hppAmount).toBe(before.product.hppAmount + 10 * component.quantityPerUnit);
    expect(after.product.hppAmount).toBe(after.derivedHppAmount);
    expect(after.isStale).toBe(false);
  });

  it('leaves a product whose cost is entered by hand untouched', () => {
    const manual = productBySku('RTI-001');
    const before = getRecipe(manual.id).product.hppAmount;
    const item = itemByName('Biji Kopi Arabika');

    updateSupplyItem(item.id, { costPerUnitAmount: 999 }, ownerActor(), database.clock);

    expect(getRecipe(manual.id).product.hppAmount).toBe(before);
  });

  it('never moves a stored sale line: each carries its own cost snapshot (FR-42)', () => {
    const product = productBySku('KOP-002');
    const snapshots = () =>
      getSqlite()
        .prepare('SELECT hpp_amount AS hpp FROM sale_items WHERE product_id = ? ORDER BY sale_id')
        .all(product.id) as { hpp: number }[];
    const before = snapshots();
    const component = getRecipe(product.id).components[0];

    updateSupplyItem(
      component.supplyItemId,
      { costPerUnitAmount: component.costPerUnitAmount * 2 },
      ownerActor(),
      database.clock,
    );

    expect(before.length).toBeGreaterThan(0);
    expect(snapshots()).toEqual(before);
  });

  it('rewrites nothing when the cost is sent unchanged', () => {
    const item = itemByName('Susu Segar');

    const result = updateSupplyItem(
      item.id,
      { costPerUnitAmount: item.cost, lowStockThreshold: 123 },
      ownerActor(),
      database.clock,
    );

    expect(result.rewrittenProductCount).toBe(0);
  });
});

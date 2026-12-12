import { describe, expect, it } from 'vitest';
import { formatDate, formatRupiah, formatTime } from './format';
import { isUuid } from './ids';
import { can, PERMISSIONS, rolesWith, type Permission } from './permissions';
import { isLowStock, stockDelta } from './stock';

describe('stockDelta (FR-25)', () => {
  it('is positive for a stock-in', () => {
    expect(stockDelta({ type: 'stock_in', quantity: 24 })).toBe(24);
  });

  it('is positive for an upward adjustment', () => {
    expect(stockDelta({ type: 'adjustment', direction: 'increase', quantity: 3 })).toBe(3);
  });

  it('is negative for a downward adjustment', () => {
    expect(stockDelta({ type: 'adjustment', direction: 'decrease', quantity: 3 })).toBe(-3);
  });
});

describe('isLowStock (FR-31)', () => {
  it.each([
    [0, 5, true],
    [5, 5, true],
    [6, 5, false],
    [0, 0, true],
  ])('stock %i with threshold %i → %s', (stock, threshold, expected) => {
    expect(isLowStock(stock, threshold)).toBe(expected);
  });
});

describe('permission matrix (architecture section 8)', () => {
  const staffMay: Permission[] = [
    'session.signOut',
    'checkout.use',
    'sales.list',
    'sales.view',
    // FR-47: the branch reports what is on its shelves and the owner settles it.
    'stock.count',
    // FR-48, FR-51: the branch records what it spent and hands its cash over.
    'cash.recordExpense',
    'cash.branchExpenses',
    'cash.submitDeposit',
    // FR-52, FR-53: a person clocks themselves in and writes their own branch's note.
    'people.recordAttendance',
    'people.writeNote',
    // FR-56: staff read the terms of the promos running today at their own branch. Creating
    // and deactivating one is `promos.manage`, which the owner alone holds (8.5).
    'promos.readTerms',
  ];
  /**
   * The five permissions the owner does not hold: the branch's own daily count, its expense
   * screen, its deposit, its attendance and its note. The owner settles the first three,
   * reads the last two, and does none of them (8.5).
   */
  const staffOnly: Permission[] = [
    'stock.count',
    'cash.branchExpenses',
    'cash.submitDeposit',
    'people.recordAttendance',
    'people.writeNote',
  ];
  const ownerMay = PERMISSIONS.filter((permission) => !staffOnly.includes(permission));
  const ownerOnly = PERMISSIONS.filter((permission) => !staffMay.includes(permission));

  it.each(PERMISSIONS)('refuses anonymous for %s', (permission) => {
    expect(can(null, permission)).toBe(false);
  });

  it.each(ownerMay)('allows the owner %s', (permission) => {
    expect(can('owner', permission)).toBe(true);
  });

  it.each(staffOnly)(
    'refuses the owner %s, because the branch submits and the owner settles',
    (permission) => {
      expect(can('owner', permission)).toBe(false);
    },
  );

  it.each(staffMay)('allows branch staff %s', (permission) => {
    expect(can('staff', permission)).toBe(true);
  });

  it.each(ownerOnly)('refuses branch staff %s', (permission) => {
    expect(can('staff', permission)).toBe(false);
  });

  it('lists only the owner for voiding a sale', () => {
    expect(rolesWith('sales.void')).toEqual(['owner']);
  });

  it('lists both roles for checkout', () => {
    expect(rolesWith('checkout.use')).toEqual(['owner', 'staff']);
  });
});

describe('formatting (NFR-9)', () => {
  it.each([
    [0, 'Rp 0'],
    [500, 'Rp 500'],
    [18_000, 'Rp 18.000'],
    [1_250_000, 'Rp 1.250.000'],
    [100_000_000, 'Rp 100.000.000'],
  ])('formats %i as %s', (amount, expected) => {
    expect(formatRupiah(amount)).toBe(expected);
  });

  it('formats a date in Indonesian by default', () => {
    expect(formatDate('2026-08-05')).toBe('5 Agu 2026');
  });

  it('formats a date in English', () => {
    expect(formatDate('2026-08-05', 'en')).toBe('5 Aug 2026');
  });

  it('formats a time as 24-hour WIB', () => {
    expect(formatTime(new Date('2026-11-25T07:05:00.000Z'))).toBe('14.05 WIB');
  });

  it('formats midnight WIB as 00.00', () => {
    expect(formatTime(new Date('2026-11-25T17:00:00.000Z'))).toBe('00.00 WIB');
  });
});

describe('isUuid', () => {
  it('accepts a lowercase UUID', () => {
    expect(isUuid('0b7a5c1e-0000-4000-8000-000000000001')).toBe(true);
  });

  it.each(['0B7A5C1E-0000-4000-8000-000000000001', 'not-an-id', '', '1'])('rejects %s', (value) => {
    expect(isUuid(value)).toBe(false);
  });
});

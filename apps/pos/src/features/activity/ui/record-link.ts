import type { ActivityEntryView } from '../schema';

/**
 * The owner page that shows the record an entry names, or `null` where there is none
 * (04-ui-plan.md 13.27, "Catatan terkait": the record kind plus a link to the record **where
 * one exists**).
 *
 * Four kinds deliberately have no link, and it is worth saying why rather than leaving the
 * reader to guess:
 *
 * - `product_stock_movement`, `supply_stock_movement` and `petty_cash_entry` carry an
 *   autoincrement integer, not a UUID, and no page addresses a single movement — a movement
 *   is read on its item's stock card, which needs the item and the location as well.
 * - `shop_settings` is the one settings row; its id is the literal `1`.
 * - `category`, `expense`, `attendance_record` and `staff_note` are shown inside a list on
 *   their screen and have no address of their own.
 *
 * `branch_deleted` is the one case where the kind has a page but the record is gone: the
 * entry survives the branch by design (`branch_id` is null for branch administration, so the
 * row stays deletable), and a link would lead to a 404. The log says what happened and
 * offers nothing to open.
 */
export function activityRecordHref(entry: ActivityEntryView): string | null {
  if (entry.recordId === null || entry.action === 'branch_deleted') {
    return null;
  }
  const id = entry.recordId;
  switch (entry.recordKind) {
    case 'sale':
      return `/transaksi/${id}`;
    case 'branch':
      return `/kelola-cabang/${id}`;
    case 'staff_account':
      return `/kelola-staff/${id}`;
    case 'product':
      return `/produk/${id}`;
    case 'recipe':
      return `/produk/${id}/resep`;
    case 'supply_item':
      return `/bahan/${id}`;
    case 'distribution':
      return `/distribusi/${id}`;
    case 'stock_count':
      return `/monitor-stok/hitungan/${id}`;
    case 'deposit':
      return `/setoran-kas/${id}`;
    case 'promo':
      return `/promo/${id}`;
    case 'category':
    case 'product_stock_movement':
    case 'supply_stock_movement':
    case 'shop_settings':
    case 'expense':
    case 'petty_cash_entry':
    case 'attendance_record':
    case 'staff_note':
      return null;
  }
}

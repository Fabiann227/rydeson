export const ROLES = ['owner', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'session.signOut',
  'checkout.use',
  'sales.list',
  'sales.view',
  'sales.void',
  'dashboard.view',
  'reports.view',
  'catalog.manage',
  'stock.manage',
  'stock.count',
  'cash.recordExpense',
  'cash.branchExpenses',
  'cash.submitDeposit',
  'cash.manageExpenses',
  'cash.managePettyCash',
  'cash.decideDeposit',
  'people.recordAttendance',
  'people.monitorAttendance',
  'people.writeNote',
  'people.manageNotes',
  'promos.readTerms',
  'promos.manage',
  'branches.manage',
  'staff.manage',
  'settings.manage',
  // Slice 6: governance. Both are owner-only rows of architecture 8.5 ("Activity log,
  // message outbox"). The CSV export of FR-60 needs no permission of its own: architecture
  // 8.5 puts it in the same row as the report it is a file of, so it takes `reports.view`.
  'activity.read',
  'outbox.read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/**
 * The permission matrix (architecture section 8.5). Deny by default: anything not listed is
 * refused. A permission a staff account holds is additionally scoped to its branch by
 * `lib/scope.ts`, so "may list sales" never means "may list another branch's sales".
 */
export const PERMISSION_MATRIX: Record<Role, readonly Permission[]> = {
  staff: [
    'session.signOut',
    'checkout.use',
    'sales.list',
    'sales.view',
    'stock.count',
    'cash.recordExpense',
    'cash.branchExpenses',
    'cash.submitDeposit',
    'people.recordAttendance',
    'people.writeNote',
    // FR-56: staff read the terms of the promos running today at their own branch. Creating
    // and deactivating one is `promos.manage`, which only the owner holds (architecture 8.5).
    'promos.readTerms',
  ],
  /**
   * Every permission but five. The branch reports what is on its shelves, hands over its
   * cash, clocks itself in and writes to the owner; the owner settles the first two, reads
   * the last two and does none of them (FR-47, FR-51, FR-52, FR-53, architecture 8.5), so
   * `/stok-harian`, `/pengeluaran`, `/setor-kas`, `/absensi`,
   * `POST /api/v1/stock-counts`, `POST /api/v1/deposits`, `POST /api/v1/attendance` and
   * `POST /api/v1/staff-notes` answer an owner session with 403.
   */
  owner: PERMISSIONS.filter(
    (permission) =>
      permission !== 'stock.count' &&
      permission !== 'cash.branchExpenses' &&
      permission !== 'cash.submitDeposit' &&
      permission !== 'people.recordAttendance' &&
      permission !== 'people.writeNote',
  ),
};

export function can(role: Role | null, permission: Permission): boolean {
  return role !== null && PERMISSION_MATRIX[role].includes(permission);
}

export function rolesWith(permission: Permission): Role[] {
  return ROLES.filter((role) => can(role, permission));
}

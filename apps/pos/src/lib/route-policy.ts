import { can, type Permission, type Role } from '@/domain/permissions';

/**
 * The route registry: who may open which page and call which endpoint, and what each route
 * needs in order to be driven by a test.
 *
 * Pure data and pure functions. `proxy.ts` reads it without touching the database or any
 * shared module state, which is why the fixture metadata below is declarative rather than a
 * reference to a handler.
 *
 * This table decides status codes and redirects on pages. The authority is the server code
 * behind each route: `requirePageSession(permission)` in pages and the `access` list of
 * `defineRoute` in handlers, then the service and repository for record-level branch scope,
 * which answers `404`.
 *
 * Two whole-application suites walk this registry:
 * `src/test/isolation.test.ts` (NFR-12) and `src/test/cost-tokens.test.ts` (NFR-13). A route in
 * `src/app` that is missing here fails `src/lib/lib.test.ts`, so coverage is complete rather
 * than sampled.
 */
export type RouteAccess = 'public' | Permission;

/** Where the branch of a request comes from (architecture 7.1 rule 2 and 3). */
export type RouteScope =
  /** No branch-owned data: sign-in, the language cookie, health, the catalogue of products. */
  | 'none'
  /** Staff: their own branch. Owner: the branch they name, or all of them. */
  | 'both'
  /** Staff only; the branch comes from the session and a body may not override it. */
  | 'session'
  /** Owner only; the branch is named in the body or the query. */
  | 'body'
  /** The branch comes from the record named in the path. */
  | 'record';

/**
 * Which fixture the isolation suite must create to drive the route, and therefore which
 * record of "another branch" it tries to reach.
 */
export type RouteFixture =
  | 'none'
  | 'sale'
  | 'product'
  | 'category'
  | 'branch'
  | 'account'
  | 'supply-item'
  | 'distribution'
  | 'stock-count'
  | 'expense'
  | 'deposit'
  | 'staff-note'
  | 'promo';

export type RoutePolicy = {
  access: RouteAccess;
  scope: RouteScope;
  fixture: RouteFixture;
};

export const SIGN_IN_PATH = '/masuk';
export const NOT_PERMITTED_PATH = '/tidak-diizinkan';
export const SESSION_ENDED_QUERY = 'alasan=sesi-berakhir';
export const SESSION_INVALID_QUERY = 'alasan=sesi-tidak-valid';

/** Keys are App Router paths, with `[param]` segments, without route groups. */
export const PAGE_POLICIES: Record<string, RoutePolicy> = {
  '/': { access: 'public', scope: 'none', fixture: 'none' },
  '/masuk': { access: 'public', scope: 'none', fixture: 'none' },
  '/tidak-diizinkan': { access: 'session.signOut', scope: 'none', fixture: 'none' },
  '/tidak-ditemukan': { access: 'session.signOut', scope: 'none', fixture: 'none' },
  '/kasir': { access: 'checkout.use', scope: 'both', fixture: 'none' },
  '/riwayat': { access: 'sales.list', scope: 'both', fixture: 'none' },
  '/riwayat/[id]': { access: 'sales.view', scope: 'record', fixture: 'sale' },
  '/dasbor': { access: 'dashboard.view', scope: 'both', fixture: 'none' },
  '/laporan': { access: 'reports.view', scope: 'both', fixture: 'none' },
  '/transaksi': { access: 'sales.list', scope: 'both', fixture: 'none' },
  '/transaksi/[id]': { access: 'sales.view', scope: 'record', fixture: 'sale' },
  '/produk': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  '/produk/baru': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  '/produk/[id]': { access: 'catalog.manage', scope: 'none', fixture: 'product' },
  '/produk/[id]/resep': { access: 'catalog.manage', scope: 'none', fixture: 'product' },
  '/bahan': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  '/bahan/baru': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  '/bahan/[id]': { access: 'catalog.manage', scope: 'none', fixture: 'supply-item' },
  '/stok-harian': { access: 'stock.count', scope: 'session', fixture: 'none' },
  '/monitor-stok': { access: 'stock.manage', scope: 'both', fixture: 'none' },
  // The three static second segments come before the `[branchId]` pattern, so a lookup by
  // path finds the exact screen rather than reading `bahan` as a branch id.
  '/monitor-stok/bahan': { access: 'stock.manage', scope: 'both', fixture: 'none' },
  '/monitor-stok/pusat/[supplyItemId]': {
    access: 'stock.manage',
    scope: 'both',
    fixture: 'supply-item',
  },
  '/monitor-stok/hitungan/[id]': {
    access: 'stock.manage',
    scope: 'record',
    fixture: 'stock-count',
  },
  '/monitor-stok/[branchId]/[productId]': {
    access: 'stock.manage',
    scope: 'both',
    fixture: 'product',
  },
  '/distribusi/baru': { access: 'stock.manage', scope: 'none', fixture: 'none' },
  '/distribusi/[id]': { access: 'stock.manage', scope: 'record', fixture: 'distribution' },
  // Slice 3. The two counter screens are staff-only: the owner records an expense from
  // `/kelola-pengeluaran` and confirms a deposit from `/setoran-kas` (architecture 8.5).
  '/pengeluaran': { access: 'cash.branchExpenses', scope: 'session', fixture: 'none' },
  '/setor-kas': { access: 'cash.submitDeposit', scope: 'session', fixture: 'none' },
  '/petty-cash': { access: 'cash.managePettyCash', scope: 'both', fixture: 'none' },
  '/kelola-pengeluaran': { access: 'cash.manageExpenses', scope: 'both', fixture: 'none' },
  '/setoran-kas': { access: 'cash.decideDeposit', scope: 'both', fixture: 'none' },
  '/setoran-kas/[id]': { access: 'cash.decideDeposit', scope: 'record', fixture: 'deposit' },
  // Slice 4. `/absensi` is staff-only: the owner monitors attendance from
  // `/absensi-karyawan` and never clocks in (architecture 8.5).
  '/absensi': { access: 'people.recordAttendance', scope: 'session', fixture: 'none' },
  '/catatan-karyawan': { access: 'people.manageNotes', scope: 'both', fixture: 'none' },
  '/absensi-karyawan': { access: 'people.monitorAttendance', scope: 'both', fixture: 'none' },
  '/kelola-cabang': { access: 'branches.manage', scope: 'none', fixture: 'none' },
  '/kelola-cabang/baru': { access: 'branches.manage', scope: 'none', fixture: 'none' },
  '/kelola-cabang/[id]': { access: 'branches.manage', scope: 'record', fixture: 'branch' },
  '/kelola-staff': { access: 'staff.manage', scope: 'none', fixture: 'none' },
  '/kelola-staff/baru': { access: 'staff.manage', scope: 'none', fixture: 'none' },
  '/kelola-staff/[id]': { access: 'staff.manage', scope: 'record', fixture: 'account' },
  // Slice 5. `/klaim-promo` is a counter screen the owner may also open, naming a branch:
  // architecture 8.5 gives reading promo terms to staff for their own branch and to the owner
  // for all of them, so it is `both` like `/kasir` rather than staff-only.
  '/klaim-promo': { access: 'promos.readTerms', scope: 'both', fixture: 'none' },
  // A promo spans branches, so the promo screens are business-wide: there is no branch scope
  // to resolve and no record of "another branch" to reach.
  '/promo': { access: 'promos.manage', scope: 'none', fixture: 'none' },
  '/promo/baru': { access: 'promos.manage', scope: 'none', fixture: 'none' },
  '/promo/[id]': { access: 'promos.manage', scope: 'none', fixture: 'promo' },
  '/pengaturan': { access: 'settings.manage', scope: 'none', fixture: 'none' },
  // Slice 6: governance. `/kelola-data` is business-wide — it holds the export form, whose
  // branch selection is a filter on the file rather than a scope on the page, and the FR-62
  // statement. The two readers resolve a branch from `?cabang=` like the other ledgers, so
  // they are `both`; there is no record of another branch to reach, so no fixture.
  '/kelola-data': { access: 'reports.view', scope: 'none', fixture: 'none' },
  '/log-aktivitas': { access: 'activity.read', scope: 'both', fixture: 'none' },
  '/pengaturan/pesan': { access: 'outbox.read', scope: 'both', fixture: 'none' },
};

/** Keys are `METHOD path` with `[param]` segments, as the folders under `src/app/api`. */
export const API_POLICIES: Record<string, RoutePolicy> = {
  'POST /api/v1/auth/sign-in': { access: 'public', scope: 'none', fixture: 'none' },
  'POST /api/v1/auth/sign-out': { access: 'session.signOut', scope: 'none', fixture: 'none' },
  'POST /api/v1/locale': { access: 'public', scope: 'none', fixture: 'none' },
  'GET /api/v1/health': { access: 'public', scope: 'none', fixture: 'none' },
  'GET /api/v1/catalog': { access: 'checkout.use', scope: 'both', fixture: 'none' },
  'POST /api/v1/sales': { access: 'checkout.use', scope: 'both', fixture: 'none' },
  'POST /api/v1/sales/[id]/void': { access: 'sales.void', scope: 'record', fixture: 'sale' },
  'POST /api/v1/branches': { access: 'branches.manage', scope: 'none', fixture: 'none' },
  'PATCH /api/v1/branches/[id]': { access: 'branches.manage', scope: 'record', fixture: 'branch' },
  'DELETE /api/v1/branches/[id]': { access: 'branches.manage', scope: 'record', fixture: 'branch' },
  'POST /api/v1/staff': { access: 'staff.manage', scope: 'body', fixture: 'none' },
  'PATCH /api/v1/staff/[id]': { access: 'staff.manage', scope: 'record', fixture: 'account' },
  'POST /api/v1/products': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  'PATCH /api/v1/products/[id]': { access: 'catalog.manage', scope: 'none', fixture: 'product' },
  'POST /api/v1/categories': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  'PATCH /api/v1/categories/[id]': { access: 'catalog.manage', scope: 'none', fixture: 'category' },
  'DELETE /api/v1/categories/[id]': {
    access: 'catalog.manage',
    scope: 'none',
    fixture: 'category',
  },
  'PUT /api/v1/products/[id]/recipe': {
    access: 'catalog.manage',
    scope: 'none',
    fixture: 'product',
  },
  'POST /api/v1/supply-items': { access: 'catalog.manage', scope: 'none', fixture: 'none' },
  'PATCH /api/v1/supply-items/[id]': {
    access: 'catalog.manage',
    scope: 'none',
    fixture: 'supply-item',
  },
  'POST /api/v1/product-stock-movements': {
    access: 'stock.manage',
    scope: 'body',
    fixture: 'none',
  },
  'POST /api/v1/supply-stock-movements': {
    access: 'stock.manage',
    scope: 'body',
    fixture: 'none',
  },
  'POST /api/v1/distributions': { access: 'stock.manage', scope: 'body', fixture: 'none' },
  // Staff only: the branch submits its own count and the owner settles it (architecture 8.5).
  'POST /api/v1/stock-counts': { access: 'stock.count', scope: 'session', fixture: 'none' },
  'POST /api/v1/stock-counts/[id]/decide': {
    access: 'stock.manage',
    scope: 'record',
    fixture: 'stock-count',
  },
  'POST /api/v1/expenses': { access: 'cash.recordExpense', scope: 'both', fixture: 'none' },
  'PATCH /api/v1/expenses/[id]': {
    access: 'cash.manageExpenses',
    scope: 'record',
    fixture: 'expense',
  },
  'POST /api/v1/expenses/[id]/void': {
    access: 'cash.manageExpenses',
    scope: 'record',
    fixture: 'expense',
  },
  'POST /api/v1/petty-cash-entries': {
    access: 'cash.managePettyCash',
    scope: 'body',
    fixture: 'none',
  },
  // Staff only, like the daily count: the branch hands the cash over and the owner confirms.
  'POST /api/v1/deposits': { access: 'cash.submitDeposit', scope: 'session', fixture: 'none' },
  'POST /api/v1/deposits/[id]/decide': {
    access: 'cash.decideDeposit',
    scope: 'record',
    fixture: 'deposit',
  },
  // Staff only, like the daily count and the deposit: a person clocks themselves in and
  // writes their own branch's note; the owner reads both and does neither.
  'POST /api/v1/attendance': {
    access: 'people.recordAttendance',
    scope: 'session',
    fixture: 'none',
  },
  'POST /api/v1/staff-notes': { access: 'people.writeNote', scope: 'session', fixture: 'none' },
  'POST /api/v1/staff-notes/[id]/read': {
    access: 'people.manageNotes',
    scope: 'record',
    fixture: 'staff-note',
  },
  // Slice 5: promos. Owner only, and business-wide — a promo belongs to no single branch.
  'POST /api/v1/promos': { access: 'promos.manage', scope: 'none', fixture: 'none' },
  'PATCH /api/v1/promos/[id]': { access: 'promos.manage', scope: 'none', fixture: 'promo' },
  'PATCH /api/v1/settings': { access: 'settings.manage', scope: 'none', fixture: 'none' },
  // Slice 6: the transaction export (FR-60). The only endpoint that answers with something
  // other than JSON, and the only one that carries a cost figure in its body — which is why
  // it is owner-only and why `reports.view` gates it, exactly as it gates `/laporan`.
  'GET /api/v1/reports/transactions.csv': {
    access: 'reports.view',
    scope: 'body',
    fixture: 'none',
  },
};

/** Every page a role may open. The isolation suite uses it for the owner-only page cases. */
export function pagesFor(role: Role): string[] {
  return Object.keys(PAGE_POLICIES).filter((path) => {
    const access = PAGE_POLICIES[path].access;
    return access === 'public' || can(role, access);
  });
}

/** Every endpoint a role may call past the role check. */
export function endpointsFor(role: Role): string[] {
  return Object.keys(API_POLICIES).filter((name) => {
    const access = API_POLICIES[name].access;
    return access === 'public' || can(role, access);
  });
}

export function ownerOnlyEndpoints(): string[] {
  return Object.keys(API_POLICIES).filter((name) => {
    const access = API_POLICIES[name].access;
    return access !== 'public' && !can('staff', access) && can('owner', access);
  });
}

/**
 * The routes only a staff account may use. Five permissions are staff-only: `stock.count`,
 * `cash.branchExpenses`, `cash.submitDeposit`, `people.recordAttendance` and
 * `people.writeNote`. The branch reports what is on its shelves, hands its cash over, clocks
 * itself in and writes to the owner; the owner settles the first two, reads the last two and
 * does none of them (architecture 8.5), so an owner session is refused here exactly as a
 * staff session is refused an owner-only route.
 */
export function staffOnlyEndpoints(): string[] {
  return Object.keys(API_POLICIES).filter((name) => {
    const access = API_POLICIES[name].access;
    return access !== 'public' && !can('owner', access) && can('staff', access);
  });
}

export function staffOnlyPages(): string[] {
  return Object.keys(PAGE_POLICIES).filter((path) => {
    const access = PAGE_POLICIES[path].access;
    return access !== 'public' && !can('owner', access) && can('staff', access);
  });
}

export function ownerOnlyPages(): string[] {
  return Object.keys(PAGE_POLICIES).filter((path) => {
    const access = PAGE_POLICIES[path].access;
    return access !== 'public' && !can('staff', access) && can('owner', access);
  });
}

function patternMatches(pattern: string, pathname: string): boolean {
  const patternSegments = pattern.split('/');
  const pathSegments = pathname.split('/');
  return (
    patternSegments.length === pathSegments.length &&
    patternSegments.every(
      (segment, index) =>
        (segment.startsWith('[') && pathSegments[index] !== '') || segment === pathSegments[index],
    )
  );
}

/** The access rule of a page path, or `null` for a path that is not a page. */
export function pageAccessFor(pathname: string): RouteAccess | null {
  const normalised = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  // Exact paths win over `[param]` patterns: `/produk/baru` is not a product id.
  if (normalised in PAGE_POLICIES) {
    return PAGE_POLICIES[normalised].access;
  }
  const pattern = Object.keys(PAGE_POLICIES).find((candidate) =>
    patternMatches(candidate, normalised),
  );
  return pattern ? PAGE_POLICIES[pattern].access : null;
}

export type PageDecision = 'allow' | 'sign-in' | 'not-permitted';

/** Deny by default: an unknown path still needs a session before it can answer 404. */
export function decidePageAccess(pathname: string, role: Role | null): PageDecision {
  const access = pageAccessFor(pathname);
  if (access === 'public') {
    return 'allow';
  }
  if (role === null) {
    return 'sign-in';
  }
  return access === null || can(role, access) ? 'allow' : 'not-permitted';
}

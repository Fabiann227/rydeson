import type { Messages } from '@/messages';

/**
 * The two navigation structures of 04-ui-plan.md section 11, as data: the counter shell's
 * seven staff destinations and the office shell's sixteen owner menus in six groups.
 *
 * Every destination is a link. Until slice 6 a menu whose screens were not built yet carried
 * `href: null` and was rendered as plainly unavailable with a reason; slice 6 built the last
 * two, `/kelola-data` and `/log-aktivitas`, so the type no longer admits a destination that
 * does not go anywhere, and the "not in this slice" wording is gone from both catalogues.
 */
export type Destination = {
  key: string;
  label: (messages: Messages) => string;
  /** The tab bar's shorter label, where the full name does not fit at 360 px. */
  shortLabel?: (messages: Messages) => string;
  /**
   * True for a counter destination that lives behind the tab bar's "Lainnya" disclosure
   * rather than being a tab of its own (04-ui-plan.md 11.1): seven labels at 360 px leave
   * 51 px each, below the 44 px target once padding is counted. Four tabs plus "Lainnya" is
   * the plan's shape, and it does not change as later slices make more of them live.
   */
  inOverflow?: true;
  href: string;
};

export type MenuGroup = {
  key: string;
  label: (messages: Messages) => string;
  items: Destination[];
};

export const COUNTER_DESTINATIONS: Destination[] = [
  { key: 'kasir', label: (m) => m.nav.checkout, href: '/kasir' },
  {
    key: 'riwayat',
    label: (m) => m.nav.history,
    shortLabel: (m) => m.nav.historyShort,
    href: '/riwayat',
  },
  {
    key: 'stok-harian',
    label: (m) => m.nav.dailyStock,
    shortLabel: (m) => m.nav.dailyStockShort,
    href: '/stok-harian',
  },
  { key: 'setor-kas', label: (m) => m.nav.depositCash, href: '/setor-kas' },
  // Behind "Lainnya": a promo is claimed from inside a sale, not from the menu, and an
  // expense and a clock-in happen once or twice a shift (04-ui-plan.md 11.1).
  { key: 'pengeluaran', label: (m) => m.nav.expenses, inOverflow: true, href: '/pengeluaran' },
  { key: 'klaim-promo', label: (m) => m.nav.claimPromo, inOverflow: true, href: '/klaim-promo' },
  { key: 'absensi', label: (m) => m.nav.attendance, inOverflow: true, href: '/absensi' },
];

/** The four tab-bar destinations of plan 11.1: Kasir, Riwayat, Stok, Setor. */
export const COUNTER_TABS = COUNTER_DESTINATIONS.filter(
  (destination) => destination.inOverflow !== true,
);

/** What the tab bar's "Lainnya" disclosure holds, live or not yet built. */
export const COUNTER_OVERFLOW = COUNTER_DESTINATIONS.filter(
  (destination) => destination.inOverflow === true,
);

export const OFFICE_GROUPS: MenuGroup[] = [
  {
    key: 'penjualan',
    label: (m) => m.nav.groupSales,
    items: [
      { key: 'dasbor', label: (m) => m.nav.dashboard, href: '/dasbor' },
      { key: 'laporan', label: (m) => m.nav.reports, href: '/laporan' },
      { key: 'transaksi', label: (m) => m.nav.transactions, href: '/transaksi' },
    ],
  },
  {
    key: 'produk',
    label: (m) => m.nav.groupProducts,
    items: [
      { key: 'produk', label: (m) => m.nav.products, href: '/produk' },
      { key: 'monitor-stok', label: (m) => m.nav.stockMonitor, href: '/monitor-stok' },
    ],
  },
  {
    key: 'kas',
    label: (m) => m.nav.groupCash,
    items: [
      { key: 'petty-cash', label: (m) => m.nav.pettyCash, href: '/petty-cash' },
      { key: 'setoran-kas', label: (m) => m.nav.deposits, href: '/setoran-kas' },
      {
        key: 'kelola-pengeluaran',
        label: (m) => m.nav.manageExpenses,
        href: '/kelola-pengeluaran',
      },
    ],
  },
  {
    key: 'orang',
    label: (m) => m.nav.groupPeople,
    items: [
      { key: 'catatan-karyawan', label: (m) => m.nav.staffNotes, href: '/catatan-karyawan' },
      {
        key: 'absensi-karyawan',
        label: (m) => m.nav.staffAttendance,
        href: '/absensi-karyawan',
      },
      { key: 'kelola-staff', label: (m) => m.nav.manageStaff, href: '/kelola-staff' },
    ],
  },
  {
    key: 'usaha',
    label: (m) => m.nav.groupBusiness,
    items: [
      { key: 'kelola-cabang', label: (m) => m.nav.manageBranches, href: '/kelola-cabang' },
      { key: 'promo', label: (m) => m.nav.promos, href: '/promo' },
    ],
  },
  {
    key: 'sistem',
    label: (m) => m.nav.groupSystem,
    items: [
      { key: 'kelola-data', label: (m) => m.nav.manageData, href: '/kelola-data' },
      { key: 'log-aktivitas', label: (m) => m.nav.activityLog, href: '/log-aktivitas' },
      { key: 'pengaturan', label: (m) => m.nav.settings, href: '/pengaturan' },
    ],
  },
];

/** True when this destination is the page being shown, including its detail routes. */
export function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

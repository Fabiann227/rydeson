import type { ImageMetadata } from 'astro';
import type { Locale } from '../i18n';

import americano from '../assets/shop/kop-002.webp';
import gulaAren from '../assets/shop/kop-003.webp';
import cappuccino from '../assets/shop/kop-004.webp';
import matcha from '../assets/shop/non-003.webp';
import lemonTea from '../assets/shop/teh-004.webp';
import croissant from '../assets/shop/rti-001.webp';

/**
 * Simulated data for "Kopi Sudut Pagi", a fictional coffee shop. It feeds the miniature
 * cashier and the sales chart on the home page, and nothing else. None of it describes a real
 * shop, a real client, or real revenue — every place it appears in the interface says so.
 *
 * Menu items and prices mirror the demo catalogue of Takar POS
 * (https://pos.76-13-22-7.sslip.io), so the miniature agrees with the full demo it points at.
 * Photographs are credited in src/assets/shop/ATTRIBUTION.md.
 */

export interface DemoProduct {
  /** The SKU used in the Takar POS demo catalogue. */
  sku: string;
  /** The menu item's name. A proper name, the same in both site languages. */
  name: string;
  /** Price in rupiah. */
  price: number;
  photo: ImageMetadata;
}

export const demoProducts: DemoProduct[] = [
  { sku: 'KOP-002', name: 'Americano', price: 20_000, photo: americano },
  { sku: 'KOP-004', name: 'Cappuccino', price: 24_000, photo: cappuccino },
  { sku: 'KOP-003', name: 'Es Kopi Gula Aren', price: 20_000, photo: gulaAren },
  { sku: 'NON-003', name: 'Matcha Latte', price: 26_000, photo: matcha },
  { sku: 'TEH-004', name: 'Es Lemon Tea', price: 14_000, photo: lemonTea },
  { sku: 'RTI-001', name: 'Croissant Mentega', price: 18_000, photo: croissant },
];

/**
 * The order the cashier panel is server-rendered with, so the panel reads as a sensible screen
 * before — or without — its script. One of each of the first two items.
 */
export const demoOpeningOrder: Record<string, number> = { 'KOP-002': 1, 'KOP-004': 1 };

/** The two photographs that overlap the tablet frame. Decorative. */
export const demoCups = [cappuccino, matcha] as const;

/** Net sales for one simulated week. The last day is still in progress. */
export interface DemoSalesDay {
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
  /** Net sales in rupiah. */
  amount: number;
  /** True for the day that has not finished, so its bar is drawn as incomplete. */
  inProgress?: boolean;
}

export const demoSalesWeek: DemoSalesDay[] = [
  { weekday: 0, amount: 2_310_000 },
  { weekday: 1, amount: 2_610_000 },
  { weekday: 2, amount: 2_250_000 },
  { weekday: 3, amount: 2_250_000 },
  { weekday: 4, amount: 2_790_000 },
  { weekday: 5, amount: 3_000_000 },
  { weekday: 6, amount: 1_380_000, inProgress: true },
];

/** A Monday, used only to name weekdays in the reader's language. */
const referenceMonday = Date.UTC(2026, 0, 5);

export function weekdayName(weekday: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-GB', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(new Date(referenceMonday + weekday * 86_400_000));
}

/**
 * Rupiah, grouped for the reader's language. `narrowSymbol` keeps the "Rp" the shop itself
 * would print, rather than the "IDR" an English locale defaults to.
 */
export function rupiah(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'id' ? 'id-ID' : 'en-GB', {
    style: 'currency',
    currency: 'IDR',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(amount);
}

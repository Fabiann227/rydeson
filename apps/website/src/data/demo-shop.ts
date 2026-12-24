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
 * cashier on the Takar POS project page (components/cashier/) and the example screens drawn on
 * the home and services pages (components/home/drawings/), and nothing else. None of it
 * describes a real shop, a real client, or real revenue; every place it appears in the
 * interface says so.
 *
 * Menu items and prices mirror the demo catalogue of Takar POS
 * (https://pos.rydeson.tech), so the miniature agrees with the full demo it points at.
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

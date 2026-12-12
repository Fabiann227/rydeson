import type { Localized } from '../i18n';

/**
 * Catalog vocabulary. The content schema (src/content.config.ts) accepts exactly these keys.
 * To add a category: add it here, then use its key in a project entry. Nothing else changes.
 */
export const categories = {
  'corporate-websites': {
    order: 1,
    label: { id: 'Website Korporat & Bisnis', en: 'Corporate & Business Websites' },
  },
  'marketplace-ecommerce': {
    order: 2,
    label: { id: 'Marketplace & E-Commerce', en: 'Marketplace & E-Commerce' },
  },
  'business-management-pos': {
    order: 3,
    label: { id: 'Manajemen Bisnis & POS', en: 'Business Management & POS' },
  },
  'data-analytics': {
    order: 4,
    label: { id: 'Platform Data & Analitik', en: 'Data & Analytics Platforms' },
  },
  'automation-ai': {
    order: 5,
    label: { id: 'Aplikasi Otomasi & AI', en: 'Automation & AI Applications' },
  },
  'custom-web-apps': {
    order: 6,
    label: { id: 'Aplikasi Web Kustom', en: 'Custom Web Applications' },
  },
} as const satisfies Record<string, { order: number; label: Localized }>;

export type CategoryKey = keyof typeof categories;
export const categoryKeys = Object.keys(categories) as [CategoryKey, ...CategoryKey[]];

export const projectTypes = {
  concept: { label: { id: 'Konsep', en: 'Concept' } },
  'internal-product': { label: { id: 'Produk Internal', en: 'Internal Product' } },
  'client-project': { label: { id: 'Proyek Klien', en: 'Client Project' } },
} as const satisfies Record<string, { label: Localized }>;

export type ProjectTypeKey = keyof typeof projectTypes;
export const projectTypeKeys = Object.keys(projectTypes) as [ProjectTypeKey, ...ProjectTypeKey[]];

/** `tone` drives the status tag's colour; it is never the only signal — the label is always shown. */
export const statuses = {
  planned: { tone: 'neutral', label: { id: 'Direncanakan', en: 'Planned' } },
  'in-development': { tone: 'progress', label: { id: 'Dalam Pengembangan', en: 'In Development' } },
  'demo-available': { tone: 'ready', label: { id: 'Demo Tersedia', en: 'Demo Available' } },
  live: { tone: 'ready', label: { id: 'Aktif', en: 'Live' } },
  archived: { tone: 'neutral', label: { id: 'Diarsipkan', en: 'Archived' } },
} as const satisfies Record<string, { tone: 'neutral' | 'progress' | 'ready'; label: Localized }>;

export type StatusKey = keyof typeof statuses;
export const statusKeys = Object.keys(statuses) as [StatusKey, ...StatusKey[]];

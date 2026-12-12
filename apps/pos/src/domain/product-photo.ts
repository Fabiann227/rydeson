/**
 * Which image file stands for a product (04-ui-plan.md, 10.1).
 *
 * A pure function over a constant list of the SKUs that have a photograph, so nothing is
 * checked on the filesystem at render time, no 404 image request is ever made, and no broken
 * image glyph can appear. A product whose SKU is not in the list — the four seeded ones
 * without a file, and every product a visitor creates, because there is no upload anywhere
 * in this application (FR-35) — gets the designed no-photograph tile.
 */

/** The 32 files committed under `public/products/` and `public/products/sm/`, 440 and 144 px. */
const SKUS_WITH_PHOTO = new Set([
  'KMS-001',
  'KMS-004',
  'KMS-005',
  'KMS-006',
  'KOP-001',
  'KOP-002',
  'KOP-003',
  'KOP-004',
  'KOP-005',
  'KOP-006',
  'KOP-007',
  'MKN-001',
  'MKN-002',
  'MKN-003',
  'MKN-004',
  'MKN-005',
  'NON-001',
  'NON-002',
  'NON-003',
  'NON-005',
  'RTI-001',
  'RTI-002',
  'RTI-003',
  'RTI-004',
  'RTI-005',
  'RTI-006',
  'RTI-007',
  'RTI-008',
  'TEH-001',
  'TEH-003',
  'TEH-004',
  'TEH-005',
]);

/** `sm` is the 144 px file used at every tile and row size; `lg` is the 440 px detail file. */
export type PhotoSize = 'sm' | 'lg';

const PLACEHOLDER_FILE = 'tanpa-foto.svg';

export function hasProductPhoto(sku: string): boolean {
  return SKUS_WITH_PHOTO.has(sku.trim().toUpperCase());
}

/** The `src` of the photograph, or of the no-photograph tile when the SKU has no file. */
export function productPhotoSrc(sku: string, size: PhotoSize): string {
  const directory = size === 'sm' ? '/products/sm' : '/products';
  const file = hasProductPhoto(sku) ? `${sku.trim().toLowerCase()}.webp` : PLACEHOLDER_FILE;
  return `${directory}/${file}`;
}

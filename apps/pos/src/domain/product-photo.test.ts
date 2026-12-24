import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasProductPhoto, productPhotoSrc } from './product-photo';

/**
 * The no-photograph tile is a static file, so nothing in the application would notice if it
 * stopped being a valid image: the `img` is `alt=""` and a parse failure renders as a blank
 * box. It happened once — a comment mentioning the `--pos-photo-frame` token put a double
 * hyphen inside an XML comment, which is not well-formed, and every tile without a
 * photograph went blank in the build. These tests are the guard.
 */
const PLACEHOLDERS = [
  path.join(process.cwd(), 'public', 'products', 'tanpa-foto.svg'),
  path.join(process.cwd(), 'public', 'products', 'sm', 'tanpa-foto.svg'),
];

/**
 * The two values of UI plan §10.4, which the file has to repeat literally: `--rds-panel-raised`
 * and `--rds-wire-line` since the dark foundation of 2026-12-25.
 */
const FRAME = '#111C31';
const MARK = '#3E5F96';

describe('the no-photograph tile (04-ui-plan.md 10.4)', () => {
  it.each(PLACEHOLDERS)('%s is well-formed XML with no double hyphen in a comment', (file) => {
    const source = readFileSync(file, 'utf8');
    const insideComments = (source.match(/<!--[\s\S]*?-->/g) ?? []).map((comment) =>
      comment.slice(4, -3),
    );
    expect(insideComments).not.toEqual([]);
    expect(insideComments.join(' | ')).not.toContain('--');
    expect(source.trimEnd().endsWith('</svg>')).toBe(true);
  });

  it.each(PLACEHOLDERS)('%s carries the two token values of the plan', (file) => {
    const source = readFileSync(file, 'utf8');
    expect(source).toContain(`fill="${FRAME}"`);
    expect(source).toContain(`stroke="${MARK}"`);
  });

  it('serves the placeholder for a SKU with no file, and the photograph for one with it', () => {
    expect(hasProductPhoto('KOP-001')).toBe(true);
    expect(productPhotoSrc('KOP-001', 'sm')).toBe('/products/sm/kop-001.webp');
    expect(hasProductPhoto('NON-004')).toBe(false);
    expect(productPhotoSrc('NON-004', 'sm')).toBe('/products/sm/tanpa-foto.svg');
    expect(productPhotoSrc('NON-004', 'lg')).toBe('/products/tanpa-foto.svg');
  });
});

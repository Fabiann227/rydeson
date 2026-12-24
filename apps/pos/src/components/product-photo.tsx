import { productPhotoSrc, type PhotoSize } from '@/domain/product-photo';

/**
 * The one place a product image is rendered (04-ui-plan.md, 10.2).
 *
 * A plain `<img>` with explicit `width` and `height`, `loading="lazy"` and `decoding="async"`:
 * `next/image` emits an inline `style` attribute, which the nonce-only CSP forbids, and its
 * optimiser is deliberately off in this application. The intrinsic attributes keep CLS at 0
 * without an inline aspect-ratio style; the displayed size is a class.
 *
 * `alt` is always empty. The product's name and price are text beside the image at every
 * size, and the absence of a photograph is not information anyone needs (plan 10.4).
 */

const INTRINSIC: Record<PhotoSize, number> = { sm: 144, lg: 440 };

export function ProductPhoto({
  sku,
  size,
  className,
  dense = false,
}: {
  sku: string;
  size: PhotoSize;
  /** The displayed box: `pos-tile-photo` on a product tile, `pos-photo size-10` in a row, `size-55`. */
  className: string;
  /**
   * For a `sm` image drawn wider than 72 px — the product tile's photograph runs edge to edge
   * at about 150 px — a high-density screen takes the 440 px file instead of enlarging the
   * 144 px one. A 1x screen still loads the small file.
   */
  dense?: boolean;
}) {
  const side = INTRINSIC[size];
  const srcSet =
    dense && size === 'sm'
      ? `${productPhotoSrc(sku, 'sm')} 1x, ${productPhotoSrc(sku, 'lg')} 2x`
      : undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- next/image needs an inline style.
    <img
      src={productPhotoSrc(sku, size)}
      srcSet={srcSet}
      width={side}
      height={side}
      alt=""
      loading="lazy"
      decoding="async"
      className={`bg-photo-frame ${className}`}
    />
  );
}

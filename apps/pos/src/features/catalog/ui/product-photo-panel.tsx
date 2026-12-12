'use client';

import { ProductPhoto } from '@/components/product-photo';
import { useMessages } from '@/components/locale-provider';
import { hasProductPhoto } from '@/domain/product-photo';

/**
 * The detail-size photograph beside the product form (04-ui-plan.md, 10.2 and 10.4). This is
 * the one place the absence of a photograph is explained: at tile size it carries no
 * information anyone needs, but on the form a visitor may wonder where to upload one — and
 * there is nowhere, because this application has no image column at all (FR-35).
 */
export function ProductPhotoPanel({ sku }: { sku: string }) {
  const text = useMessages().products;
  const hasPhoto = sku !== '' && hasProductPhoto(sku);
  return (
    <div>
      <ProductPhoto sku={sku} size="lg" className="rounded-card size-55 max-w-full object-cover" />
      {hasPhoto ? null : (
        <>
          <p className="text-ink-muted mt-2 text-sm font-semibold">{text.noPhotoCaption}</p>
          <p className="text-ink-muted mt-1 max-w-prose text-sm">{text.noPhotoExplain}</p>
        </>
      )}
    </div>
  );
}

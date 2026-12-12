'use client';

import { useLocale, useMessages } from '@/components/locale-provider';
import { PromoRowBody, promoPreviewText } from '@/features/promos/ui/promo-row';
import type { ActivePromo } from '../schema';

export const PROMO_RADIO_NAME = 'kasir-promo';
export const PROMO_HEADING_ID = 'kasir-promo-judul';
/** The first choosable row, for the focus move when the panel opens. */
export const PROMO_RADIO_SELECTOR = `input[name="${PROMO_RADIO_NAME}"]:not([disabled])`;
export const promoRadioId = (promoId: string) => `kasir-promo-${promoId}`;

/**
 * The promo panel of 04-ui-plan.md 13.2.6: the promos running today at this branch as a radio
 * group, each row the terms as prose, and one step button that applies the chosen one.
 *
 * The selected row carries a 4 px left rule and weight 700 rather than a fill, because the
 * warm tint cannot carry a state (plan 6.4). A promo that has reached its maximum stays in
 * the list, in `ink-muted`, with its radio disabled: a customer may still arrive with the
 * post in their hand, and the cashier needs to be able to read why it cannot be used.
 *
 * Under the list, the sentence that answers flow 8 1b: one promo **or** one discount (FR-7).
 */
export function PromoPanel({
  promos,
  selectedId,
  onSelect,
  preview,
  refusal,
  onBack,
}: {
  promos: ActivePromo[];
  selectedId: string | null;
  onSelect: (promoId: string) => void;
  /** Discount and total with the chosen promo applied; `null` while none is chosen. */
  preview: { discountAmount: number; totalAmount: number } | null;
  /** FR-56: why the last attempt was refused, in words, at the top of the panel. */
  refusal: string | null;
  onBack: () => void;
}) {
  const messages = useMessages();
  const locale = useLocale();
  const text = messages.checkout;
  const selectable = promos.filter((promo) => promo.claimsLeft > 0);

  return (
    <section
      aria-labelledby={PROMO_HEADING_ID}
      className="pos-sheet mx-4 mb-4 flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="border-line flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
        <h2 id={PROMO_HEADING_ID} tabIndex={-1} className="text-xl font-extrabold">
          {text.promoHeading}
        </h2>
        <button type="button" className="btn btn-text btn-lg" onClick={onBack}>
          {text.backToOrder}
        </button>
      </div>

      <div className="min-h-0 flex-1 p-4 md:overflow-y-auto">
        <div className="max-w-2xl space-y-4">
          {refusal === null ? null : (
            <p role="alert" className="notice notice-error">
              {refusal}
            </p>
          )}

          {promos.length === 0 ? (
            <p className="text-ink-muted">{text.noPromoToday}</p>
          ) : (
            <fieldset>
              <legend className="sr-only">{text.promoHeading}</legend>
              <div className="border-line border-t">
                {promos.map((promo) => {
                  const atLimit = promo.claimsLeft === 0;
                  const selected = selectedId === promo.id;
                  return (
                    <label
                      key={promo.id}
                      htmlFor={promoRadioId(promo.id)}
                      className={`border-line focus-inset flex min-h-16 cursor-pointer items-start gap-3 border-b border-l-4 px-4 py-3 ${
                        selected ? 'border-l-accent font-bold' : 'border-l-transparent'
                      } ${atLimit ? 'cursor-not-allowed' : ''}`}
                    >
                      <input
                        type="radio"
                        id={promoRadioId(promo.id)}
                        name={PROMO_RADIO_NAME}
                        className="mt-1 size-5 shrink-0"
                        value={promo.id}
                        checked={selected}
                        disabled={atLimit}
                        onChange={() => onSelect(promo.id)}
                      />
                      <PromoRowBody
                        promo={promo}
                        messages={messages}
                        locale={locale}
                        atLimit={atLimit}
                      />
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div id="kasir-promo-hasil" aria-live="polite">
            {preview ? (
              <p className="pos-num">
                {promoPreviewText(preview.discountAmount, preview.totalAmount, messages)}
              </p>
            ) : (
              <p className="text-ink-muted">
                {promos.length > 0 && selectable.length === 0
                  ? text.promoAllAtLimit
                  : text.promoEmpty}
              </p>
            )}
          </div>

          <p className="text-ink-muted max-w-prose text-sm">{text.oneReductionOnly}</p>
        </div>
      </div>
    </section>
  );
}

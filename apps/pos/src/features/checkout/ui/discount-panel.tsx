'use client';

import type { Ref } from 'react';
import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import { validateDiscount, type Discount } from '@/domain/sale';
import { formatMessage, type Messages } from '@/messages';
import { AmountField, Keypad } from './amount-controls';

export type DiscountDraft = { type: Discount['type']; digits: string };

const QUICK_PERCENTS = [5, 10, 15, 20] as const;

/** The discount a draft stands for, or `null` while nothing usable has been entered. */
export function draftDiscount(draft: DiscountDraft): Discount | null {
  return draft.digits === '' ? null : { type: draft.type, value: Number(draft.digits) };
}

/** Why a draft cannot be applied, in words; `null` when it can (flow 4a). */
export function draftProblem(
  draft: DiscountDraft,
  subtotalAmount: number,
  messages: Messages,
): string | null {
  const discount = draftDiscount(draft);
  if (discount === null || discount.value === 0) {
    return messages.checkout.discountEmpty;
  }
  if (validateDiscount(subtotalAmount, discount).ok) {
    return null;
  }
  return discount.type === 'percent'
    ? messages.checkout.discountTooHigh
    : formatMessage(messages.checkout.discountOverSubtotal, { subtotal: money(subtotalAmount) });
}

/** One discount on the whole transaction: a percentage or a rupiah amount (FR-7). */
export function DiscountPanel({
  draft,
  onDraft,
  subtotalAmount,
  preview,
  onEnter,
  onBack,
  valueRef,
}: {
  draft: DiscountDraft;
  onDraft: (draft: DiscountDraft) => void;
  subtotalAmount: number;
  /** Discount and total with a valid draft applied; `null` otherwise. */
  preview: { discountAmount: number; totalAmount: number } | null;
  onEnter: () => void;
  onBack: () => void;
  valueRef: Ref<HTMLInputElement>;
}) {
  const messages = useMessages();
  const text = messages.checkout;
  const isPercent = draft.type === 'percent';
  const problem = draftProblem(draft, subtotalAmount, messages);
  // An empty field is not yet a mistake: say so quietly, and loudly only for a real one.
  const showProblem = problem !== null && draft.digits !== '';

  const setDigits = (digits: string) => onDraft({ ...draft, digits: digits.slice(0, 9) });

  return (
    <section
      aria-labelledby="kasir-diskon-judul"
      className="pos-sheet mx-4 mb-4 flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      <div className="border-line flex min-h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
        <h2 id="kasir-diskon-judul" className="text-xl font-extrabold">
          {text.discountHeading}
        </h2>
        <button type="button" className="btn btn-text btn-lg" onClick={onBack}>
          {text.backToOrder}
        </button>
      </div>

      <div className="min-h-0 flex-1 p-4 md:overflow-y-auto">
        <div className="flex max-w-2xl flex-col gap-4 lg:flex-row lg:gap-6">
          <div className="min-w-0 flex-1 space-y-4">
            <Segmented
              legend={text.discountType}
              name="jenis-diskon"
              value={draft.type}
              onChange={(type) => onDraft({ type, digits: '' })}
              options={[
                { value: 'percent', label: text.discountTypePercent },
                { value: 'amount', label: text.discountTypeAmount },
              ]}
            />
            <AmountField
              label={text.discountValue}
              adornment={isPercent ? '%' : 'Rp'}
              adornmentPosition={isPercent ? 'end' : 'start'}
              digits={draft.digits}
              onDigits={setDigits}
              onEnter={onEnter}
              describedBy="kasir-diskon-hasil"
              inputRef={valueRef}
            />
            {isPercent ? (
              <div role="group" aria-label={text.quickPercents} className="grid grid-cols-4 gap-2">
                {QUICK_PERCENTS.map((percent) => (
                  <button
                    key={percent}
                    type="button"
                    className="btn btn-outline btn-lg pos-num"
                    onClick={() => setDigits(String(percent))}
                  >
                    {formatMessage(text.percentValue, { percent })}
                  </button>
                ))}
              </div>
            ) : null}
            <div id="kasir-diskon-hasil" aria-live="polite">
              {preview ? (
                <p className="pos-num">
                  {formatMessage(text.discountPreview, {
                    discount: money(preview.discountAmount),
                    total: money(preview.totalAmount),
                  })}
                </p>
              ) : (
                <p className={showProblem ? 'text-danger font-bold' : 'text-ink-muted'}>
                  {problem}
                </p>
              )}
            </div>
          </div>
          <div className="shrink-0 lg:w-64">
            <Keypad
              tripleZero={!isPercent}
              onKey={(key) => setDigits(String(Number(`${draft.digits}${key}`)))}
              onBackspace={() => setDigits(draft.digits.slice(0, -1))}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

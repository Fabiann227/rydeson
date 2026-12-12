'use client';

import type { ReactNode } from 'react';
import { blockAmountSize } from '@/components/format';

const AMOUNT_SIZE = {
  large: 'pos-total',
  medium: 'pos-total pos-total-medium',
  small: 'pos-total pos-total-small',
} as const;

/**
 * The completing action at the foot of the order tray. It sits on a solid blue edge and
 * travels down onto it when pressed. While unavailable it stays focusable
 * (`aria-disabled`) and points at the reason; native `disabled` is used only while a
 * request is in flight.
 */
export function PayButton({
  label,
  shortLabel,
  available,
  busy,
  reasonId,
  keyHint,
  onActivate,
}: {
  label: string;
  /** The label on a phone, where the button sits beside the total. */
  shortLabel?: string;
  available: boolean;
  busy: boolean;
  reasonId: string;
  keyHint: string;
  onActivate: () => void;
}) {
  return (
    <button
      type="button"
      data-step
      disabled={busy}
      aria-busy={busy || undefined}
      aria-disabled={!available || undefined}
      aria-describedby={available ? undefined : reasonId}
      onClick={onActivate}
      className="btn btn-primary btn-lg rounded-tile relative min-w-32 shrink-0 md:mt-3 md:h-16 md:w-full md:text-xl"
    >
      {shortLabel ? (
        <>
          <span className="md:hidden">{shortLabel}</span>
          <span className="max-md:hidden">{label}</span>
        </>
      ) : (
        label
      )}
      {/* Both conditions in one variant chain: `fine:block` alone outranks `max-md:hidden`,
          and on the narrow bar the hint would then sit on top of the label. */}
      <kbd className="md:fine:block absolute right-5 hidden rounded-lg px-2 py-1 font-sans text-xs">
        {keyHint}
      </kbd>
    </button>
  );
}

/**
 * The foot of the order tray (design board `Kasir-B`): a dashed rule, the one figure that
 * matters set large and tabular, and under it the one button that takes the next step. It
 * is part of the tray's white card from 768 px, and a fixed bottom bar of its own on a
 * phone, where the left part can be a button that opens the order.
 */
export function TrayFoot({
  label,
  amount,
  phoneLead,
  reason,
  reasonId,
  children,
}: {
  label: string;
  amount: string;
  /** On a phone the label and amount become one button (for example "3 barang · Lihat pesanan"). */
  phoneLead?: { label: string; onActivate: () => void };
  /** Why the step is unavailable; read by screen readers through `aria-describedby`. */
  reason: string | null;
  reasonId: string;
  children: ReactNode;
}) {
  const amountClass = AMOUNT_SIZE[blockAmountSize(amount)];
  return (
    <div className="kasir-foot print:hidden">
      {phoneLead ? (
        <button
          type="button"
          className="min-h-12 min-w-0 flex-1 text-left md:hidden"
          onClick={phoneLead.onActivate}
        >
          <span className="text-ink-muted block text-sm font-bold underline underline-offset-2">
            {phoneLead.label}
          </span>
          <span className={`${amountClass} block`}>{amount}</span>
        </button>
      ) : null}
      <div className={`kasir-total ${phoneLead ? 'max-md:hidden' : ''}`}>
        <p className="text-ink-muted font-bold">{label}</p>
        <p className={amountClass}>{amount}</p>
      </div>
      <p id={reasonId} className="sr-only">
        {reason ?? ''}
      </p>
      {children}
    </div>
  );
}

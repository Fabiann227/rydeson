'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useMessages } from './locale-provider';

/**
 * An irreversible action, confirmed in place (04-ui-plan.md, 12.4): a heading that asks once,
 * a sentence stating the consequence, the reason control where the requirement asks for one,
 * then the confirming button and "Tidak jadi". **There is no dialog anywhere in this
 * product**, so nothing traps focus; focus moves to the heading on open and the caller
 * returns it to the trigger on cancel.
 */
export function InlineConfirm({
  heading,
  consequence,
  confirmLabel,
  busyLabel,
  destructive = false,
  blockedReason,
  busy = false,
  error,
  children,
  onConfirm,
  onCancel,
}: {
  heading: string;
  consequence: string;
  confirmLabel: string;
  busyLabel: string;
  /** A filled danger button where the action destroys value; an outline one otherwise. */
  destructive?: boolean;
  /** Why the action cannot be confirmed yet; the button stays focusable and says so. */
  blockedReason?: string | null;
  busy?: boolean;
  error?: string | null;
  /** The reason control, where the requirement asks for one. */
  children?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const messages = useMessages();
  const headingId = useId();
  const reasonId = useId();
  const headingRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section aria-labelledby={headingId} className="border-line mt-4 border-t pt-4 print:hidden">
      <p id={headingId} ref={headingRef} tabIndex={-1} className="font-bold">
        {heading}
      </p>
      <p className="mt-1 max-w-prose text-sm">{consequence}</p>
      {children}
      {error ? (
        <p role="alert" className="notice notice-error mt-2">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          className={`btn ${destructive ? 'btn-danger' : 'btn-outline'}`}
          disabled={busy}
          aria-busy={busy || undefined}
          aria-disabled={blockedReason ? true : undefined}
          aria-describedby={blockedReason ? reasonId : undefined}
          onClick={onConfirm}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={onCancel}>
          {messages.common.neverMind}
        </button>
      </div>
      {/* The reason is read once: the button points at this one paragraph. */}
      {blockedReason ? (
        <p id={reasonId} className="text-ink-muted mt-2 text-sm">
          {blockedReason}
        </p>
      ) : null}
    </section>
  );
}

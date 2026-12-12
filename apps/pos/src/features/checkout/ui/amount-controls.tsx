'use client';

import { useId, type KeyboardEvent, type Ref } from 'react';
import { groupDigits } from '@/components/format';
import { useMessages } from '@/components/locale-provider';

/** Keeps digits only and drops leading zeros, so `007` is `7` and `0` stays `0`. */
export function normaliseDigits(value: string): string {
  const digits = value.replace(/\D/g, '');
  return digits === '' ? '' : String(Number(digits.slice(0, 12)));
}

/**
 * Large numeric display-input with a fixed adornment (`Rp` or `%`) and a clear button.
 * It is a real input, so hardware keys, paste and assistive input work; `inputmode="none"`
 * keeps the virtual keyboard away because the panel's keypad is the touch input.
 */
export function AmountField({
  label,
  adornment,
  adornmentPosition = 'start',
  digits,
  onDigits,
  onEnter,
  disabled = false,
  describedBy,
  inputRef,
  inputId,
}: {
  label: string;
  adornment: string;
  adornmentPosition?: 'start' | 'end';
  digits: string;
  onDigits: (digits: string) => void;
  onEnter: () => void;
  disabled?: boolean;
  describedBy?: string;
  inputRef?: Ref<HTMLInputElement>;
  inputId?: string;
}) {
  const messages = useMessages();
  const generatedId = useId();
  const id = inputId ?? generatedId;

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      onEnter();
    }
  }

  const adornmentElement = (
    <span aria-hidden="true" className="text-ink-muted px-3 text-xl font-bold">
      {adornment}
    </span>
  );

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      <div className="border-control bg-surface focus-inset rounded-group flex h-14 items-center border">
        {adornmentPosition === 'start' ? adornmentElement : null}
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="none"
          autoComplete="off"
          className="pos-num h-full min-w-0 flex-1 bg-transparent px-1 text-2xl"
          value={groupDigits(digits)}
          disabled={disabled}
          aria-describedby={describedBy}
          onChange={(event) => onDigits(normaliseDigits(event.target.value))}
          onKeyDown={handleKey}
        />
        {adornmentPosition === 'end' ? adornmentElement : null}
        {digits !== '' && !disabled ? (
          <button
            type="button"
            className="text-accent h-full min-w-12 px-3 text-sm font-bold underline underline-offset-4"
            onClick={() => onDigits('')}
          >
            {messages.checkout.clearValue}
          </button>
        ) : null}
      </div>
    </div>
  );
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'] as const;

/** 3 × 4 keys mirroring the amount field. Each key is a button named by its digit. */
export function Keypad({
  onKey,
  onBackspace,
  tripleZero = true,
  disabled = false,
}: {
  onKey: (digits: string) => void;
  onBackspace: () => void;
  tripleZero?: boolean;
  disabled?: boolean;
}) {
  const messages = useMessages();
  const keyClass =
    'pos-num border-control bg-surface active:bg-tap rounded-control h-12 border text-xl md:h-14 disabled:bg-surface-muted disabled:text-ink-muted aria-disabled:bg-surface-muted aria-disabled:text-ink-muted';
  return (
    <div role="group" aria-label={messages.checkout.keypad} className="grid grid-cols-3 gap-2">
      {KEYPAD_KEYS.map((key) => {
        const unavailable = key === '000' && !tripleZero;
        return (
          <button
            key={key}
            type="button"
            className={keyClass}
            disabled={disabled}
            aria-disabled={unavailable || undefined}
            onClick={() => (unavailable ? undefined : onKey(key))}
          >
            {key}
          </button>
        );
      })}
      <button
        type="button"
        className={keyClass}
        disabled={disabled}
        aria-label={messages.checkout.backspace}
        onClick={onBackspace}
      >
        <span aria-hidden="true">⌫</span>
      </button>
    </div>
  );
}

import type { ReactNode } from 'react';
import { groupDigits } from './format';

/** The ids a control uses to point at its helper and error texts. */
export function describedBy(id: string, hasHelp: boolean, hasError: boolean): string | undefined {
  const ids = [hasError ? `${id}-galat` : null, hasHelp ? `${id}-bantuan` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(' ') : undefined;
}

/**
 * A visible label above the control, helper text below, and the error in words beside the
 * field it belongs to. The control is passed in and wires `id` and `aria-describedby`
 * with `describedBy`.
 */
export function FormField({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-galat`} className="text-danger mt-1 text-sm font-bold">
          {error}
        </p>
      ) : null}
      {help ? (
        <p id={`${id}-bantuan`} className="text-ink-muted mt-1 text-sm">
          {help}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A whole-rupiah input with the `Rp` prefix as a fixed adornment, never typed, and the digits
 * grouped while typing (04-ui-plan.md, section 9). Used by every money field in the office
 * room, so the price and the unit cost are entered the same way.
 */
export function MoneyInput({
  id,
  digits,
  onDigits,
  disabled,
  invalid,
  describedBy,
}: {
  id: string;
  /** Digits only, no separators. */
  digits: string;
  onDigits: (digits: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <div className="border-control bg-surface focus-inset has-aria-invalid:border-danger rounded-control flex min-h-11 items-center border has-aria-invalid:border-2">
      <span aria-hidden="true" className="text-ink-muted pl-3 font-bold">
        Rp
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        className="pos-num h-11 min-w-0 flex-1 bg-transparent px-2"
        value={groupDigits(digits)}
        onChange={(event) => onDigits(event.target.value.replace(/\D/g, '').slice(0, 9))}
      />
    </div>
  );
}

/** A group of radios or checkboxes with a legend in the place of the label. */
export function FieldGroup({
  legend,
  help,
  error,
  children,
}: {
  legend: string;
  help?: string;
  error?: string | null;
  children: ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      {children}
      {error ? <p className="text-danger mt-1 text-sm font-bold">{error}</p> : null}
      {help ? <p className="text-ink-muted mt-1 text-sm">{help}</p> : null}
    </fieldset>
  );
}

/** One radio or checkbox with its label, 44 px tall. */
export function Choice({
  type,
  name,
  checked,
  onChange,
  disabled,
  children,
}: {
  type: 'radio' | 'checkbox';
  name: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="accent-accent size-5 shrink-0"
      />
      <span>{children}</span>
    </label>
  );
}

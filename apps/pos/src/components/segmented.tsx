import type { ReactNode, Ref } from 'react';

/** A native radio group drawn as a segmented control: a cyan fill marks the choice. */
export function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  disabled = false,
  disabledValues = [],
  groupRef,
}: {
  legend: string;
  name: string;
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Options that exist but cannot be chosen yet; the reason is given in words nearby. */
  disabledValues?: T[];
  groupRef?: Ref<HTMLFieldSetElement>;
}) {
  return (
    <fieldset ref={groupRef} disabled={disabled} className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="pos-group">
        {options.map((option) => {
          const unavailable = disabledValues.includes(option.value);
          return (
            <label
              key={option.value}
              className={`pos-pill relative h-12 flex-1 px-2 text-center whitespace-normal ${
                unavailable ? 'bg-surface-muted text-ink-subtle' : ''
              } has-focus-visible:outline-accent has-focus-visible:outline-3 has-focus-visible:-outline-offset-3`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={option.value === value}
                aria-disabled={unavailable || undefined}
                onChange={() => (unavailable ? undefined : onChange(option.value))}
                className="absolute inset-0 cursor-pointer opacity-0"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

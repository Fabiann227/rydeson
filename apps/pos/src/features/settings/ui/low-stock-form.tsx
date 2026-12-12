'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField } from '@/components/form-field';
import { useMessages } from '@/components/locale-provider';

const FIELD_ID = 'pengaturan-batas';

/**
 * The default low-stock threshold (FR-63). It only prefills the product form and changes no
 * existing product — which the helper text says, so nobody expects it to.
 */
export function LowStockForm({ value }: { value: number }) {
  const messages = useMessages();
  const text = messages.settings;
  const router = useRouter();
  const [digits, setDigits] = useState(String(value));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(digits);
    if (digits === '' || !Number.isInteger(parsed) || parsed < 0 || parsed > 9999) {
      setError(text.errorLowStock);
      return;
    }
    setError(null);
    setSaving(true);
    const result = await callApi('PATCH', '/api/v1/settings', { lowStockDefault: parsed });
    setSaving(false);
    if (result.ok) {
      setSaved(text.lowStockSaved);
      router.refresh();
      return;
    }
    setError(result.error.message || messages.common.saveFailed);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-sm space-y-3">
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      <FormField
        id={FIELD_ID}
        label={text.lowStockDefault}
        help={text.lowStockDefaultHelp}
        error={error}
      >
        <input
          id={FIELD_ID}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          disabled={saving}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(FIELD_ID, true, Boolean(error))}
          className="field-input pos-num max-w-24"
          value={digits}
          onChange={(event) => {
            setDigits(event.target.value.replace(/\D/g, '').slice(0, 4));
            setSaved(null);
          }}
        />
      </FormField>
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? messages.common.saving : text.saveLowStock}
      </button>
    </form>
  );
}

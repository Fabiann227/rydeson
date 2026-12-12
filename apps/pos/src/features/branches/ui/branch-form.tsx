'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { Choice, describedBy, FieldGroup, FormField } from '@/components/form-field';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import { formatMessage } from '@/messages';
import type { Branch, BranchWithCounts } from '../schema';

type Field = 'name' | 'code' | 'city' | 'taxRatePercent';
type FieldErrors = Partial<Record<Field, string>>;

const IDS: Record<Field, string> = {
  name: 'cabang-nama',
  code: 'cabang-kode',
  city: 'cabang-kota',
  taxRatePercent: 'cabang-tarif',
};

/**
 * Add or edit a branch (FR-36, FR-38). The code is fixed once the branch exists, because it is
 * printed on every transaction number of that branch; the per-branch tax lives here, and
 * deactivating asks once, in place, stating what stops and what stays.
 */
export function BranchForm({ branch }: { branch: BranchWithCounts | null }) {
  const messages = useMessages();
  const text = messages.branchAdmin;
  const router = useRouter();
  const deactivateRef = useRef<HTMLButtonElement>(null);
  const [name, setName] = useState(branch?.name ?? '');
  const [code, setCode] = useState(branch?.code ?? '');
  const [city, setCity] = useState(branch?.city ?? '');
  const [taxEnabled, setTaxEnabled] = useState(branch?.tax.enabled ?? false);
  const [taxRate, setTaxRate] = useState(String(branch?.tax.ratePercent ?? 11));
  const [isActive, setIsActive] = useState(branch?.isActive ?? true);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  function fieldError(path: string): string {
    if (path === 'name') return text.errorName;
    if (path === 'code') return text.errorCode;
    if (path === 'city') return text.errorCity;
    return text.errorTaxRate;
  }

  async function save(nextActive: boolean) {
    setFormError(null);
    setErrors({});
    setSaving(true);
    const body = {
      name,
      city,
      taxEnabled,
      taxRatePercent: Number(taxRate) || 1,
      ...(branch ? { isActive: nextActive } : {}),
    };
    const result = branch
      ? await callApi<{ branch: Branch }>('PATCH', `/api/v1/branches/${branch.id}`, body)
      : await callApi<{ branch: Branch }>('POST', '/api/v1/branches', {
          id: crypto.randomUUID(),
          code,
          ...body,
        });
    setSaving(false);
    setAsking(false);
    if (result.ok) {
      setIsActive(nextActive);
      if (branch) {
        setSaved(formatMessage(text.saved, { name: result.data.branch.name }));
        router.refresh();
      } else {
        router.push('/kelola-cabang');
      }
      return;
    }
    if (result.error.code === 'validation_failed' && result.error.fields) {
      const next: FieldErrors = {};
      for (const [path, reason] of Object.entries(result.error.fields)) {
        if (path in IDS) {
          next[path as Field] =
            reason === 'code_taken' || reason === 'name_taken'
              ? (messages.validation as Record<string, string>)[reason]
              : fieldError(path);
        }
      }
      if (Object.keys(next).length > 0) {
        setErrors(next);
        window.requestAnimationFrame(() =>
          document.getElementById(IDS[Object.keys(next)[0] as Field])?.focus(),
        );
        return;
      }
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  const input = (field: Field, hasHelp: boolean) => ({
    id: IDS[field],
    disabled: saving,
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': describedBy(IDS[field], hasHelp, Boolean(errors[field])),
  });

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void save(isActive);
      }}
      noValidate
      className="space-y-4"
    >
      <h2 className="text-xl font-semibold">{branch ? text.editHeading : text.addHeading}</h2>
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <FormField id={IDS.name} label={text.name} help={text.nameHelp} error={errors.name}>
        <input
          {...input('name', true)}
          type="text"
          autoComplete="off"
          maxLength={80}
          className="field-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </FormField>

      <FormField
        id={IDS.code}
        label={text.code}
        help={branch ? text.codeFixed : text.codeHelp}
        error={errors.code}
      >
        <input
          {...input('code', true)}
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={8}
          readOnly={Boolean(branch)}
          className="field-input font-mono read-only:bg-surface-muted"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />
      </FormField>

      <FormField id={IDS.city} label={text.city} help={text.cityHelp} error={errors.city}>
        <input
          {...input('city', true)}
          type="text"
          autoComplete="off"
          maxLength={80}
          className="field-input"
          value={city}
          onChange={(event) => setCity(event.target.value)}
        />
      </FormField>

      <FieldGroup legend={text.taxGroup}>
        <Choice
          type="checkbox"
          name="pajak"
          checked={taxEnabled}
          disabled={saving}
          onChange={() => setTaxEnabled(!taxEnabled)}
        >
          {text.taxCheckbox}
        </Choice>
      </FieldGroup>
      <FormField
        id={IDS.taxRatePercent}
        label={text.taxRate}
        help={text.taxRateHelp}
        error={errors.taxRatePercent}
      >
        <input
          {...input('taxRatePercent', true)}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className="field-input pos-num max-w-24"
          value={taxRate}
          onChange={(event) => setTaxRate(event.target.value.replace(/\D/g, '').slice(0, 2))}
        />
      </FormField>

      {branch ? (
        <FieldGroup
          legend={text.activeGroup}
          help={branch.isProtected ? text.protectedNote : undefined}
        >
          {isActive ? (
            <button
              ref={deactivateRef}
              type="button"
              className="btn btn-danger-outline"
              disabled={saving}
              aria-disabled={branch.isProtected || undefined}
              onClick={() => (branch.isProtected ? undefined : setAsking(true))}
            >
              {text.deactivateConfirm}
            </button>
          ) : (
            <Choice
              type="checkbox"
              name="aktif"
              checked={isActive}
              disabled={saving || branch.isProtected}
              onChange={() => void save(true)}
            >
              {text.activeCheckbox}
            </Choice>
          )}
        </FieldGroup>
      ) : null}

      {asking && branch ? (
        <InlineConfirm
          heading={formatMessage(text.deactivateHeading, { name: branch.name })}
          consequence={text.deactivateConsequence}
          confirmLabel={text.deactivateConfirm}
          busyLabel={messages.common.saving}
          destructive
          busy={saving}
          onConfirm={() => void save(false)}
          onCancel={() => {
            setAsking(false);
            deactivateRef.current?.focus();
          }}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? messages.common.saving : messages.common.save}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={() => router.push('/kelola-cabang')}
        >
          {messages.common.cancel}
        </button>
      </div>

      <p className="text-ink-muted text-sm">
        {branch && branch.hasRecords
          ? formatMessage(text.hasRecords, { blockers: messages.branchBlockers.sales })
          : text.noDelete}
      </p>
    </form>
  );
}

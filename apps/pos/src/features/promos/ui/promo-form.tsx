'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { Choice, describedBy, FieldGroup, FormField, MoneyInput } from '@/components/form-field';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import { MAX_PROMO_NAME_LENGTH, MAX_PROMO_TERMS_LENGTH, type PromoRuleType } from '@/domain/promo';
import { formatMessage } from '@/messages';
import type { PromoBranchRef, PromoResponse, PromoView } from '../schema';

type Field = 'name' | 'terms' | 'ruleValue' | 'startsOn' | 'endsOn' | 'branchIds' | 'maxClaims';
type FieldErrors = Partial<Record<Field, string>>;

const IDS: Record<Field, string> = {
  name: 'promo-nama',
  terms: 'promo-syarat',
  ruleValue: 'promo-nilai',
  startsOn: 'promo-mulai',
  endsOn: 'promo-berakhir',
  branchIds: 'promo-cabang',
  maxClaims: 'promo-maksimum',
};

const FIELD_REASONS: Record<Field, string> = {
  name: 'promo_name_invalid',
  terms: 'promo_terms_invalid',
  ruleValue: 'promo_percent_invalid',
  startsOn: 'range_invalid_date',
  endsOn: 'range_end_before_start',
  branchIds: 'promo_branches_required',
  maxClaims: 'promo_max_claims_invalid',
};

/** Which field a server error path belongs to; anything else is shown as a form error. */
function fieldOf(path: string): Field | null {
  if (path === 'rule' || path === 'rule.value') {
    return 'ruleValue';
  }
  return path in IDS ? (path as Field) : null;
}

/**
 * Create or edit a promo (FR-55), and deactivate one (FR-55, plan 13.25).
 *
 * A promo with at least one claim arrives here with `isEditable: false`: every field is
 * read-only and the sentence of plan 13.25 says why, while "Nonaktifkan promo" stays
 * available. The server enforces the same rule from the stored claim count, so the read-only
 * form is a courtesy and not the control (`409 promo_has_claims`).
 */
export function PromoForm({
  promo,
  branches,
  today,
}: {
  promo: PromoView | null;
  branches: PromoBranchRef[];
  /** Today in WIB, so a new promo starts on the business date the server would use. */
  today: string;
}) {
  const messages = useMessages();
  const text = messages.promos;
  const validation = messages.validation as Record<string, string>;
  const router = useRouter();
  const deactivateRef = useRef<HTMLButtonElement>(null);

  const frozen = promo !== null && !promo.isEditable;
  const [name, setName] = useState(promo?.name ?? '');
  const [terms, setTerms] = useState(promo?.terms ?? '');
  const [ruleType, setRuleType] = useState<PromoRuleType>(promo?.rule.type ?? 'percent');
  const [percentDigits, setPercentDigits] = useState(
    promo?.rule.type === 'percent' ? String(promo.rule.value) : '',
  );
  const [amountDigits, setAmountDigits] = useState(
    promo?.rule.type === 'amount' ? String(promo.rule.value) : '',
  );
  const [startsOn, setStartsOn] = useState(promo?.startsOn ?? today);
  const [endsOn, setEndsOn] = useState(promo?.endsOn ?? today);
  const [branchIds, setBranchIds] = useState<string[]>(
    promo?.branches.map((branch) => branch.id) ?? [],
  );
  const [maxClaims, setMaxClaims] = useState(promo === null ? '' : String(promo.maxClaims));
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const selectableBranches = branches.filter(
    (branch) => branch.isActive || branchIds.includes(branch.id),
  );

  function toggleBranch(branchId: string) {
    setBranchIds((current) =>
      current.includes(branchId) ? current.filter((id) => id !== branchId) : [...current, branchId],
    );
  }

  async function save(options: { deactivate?: true } = {}) {
    setFormError(null);
    setErrors({});
    setSaving(true);
    const digits = ruleType === 'percent' ? percentDigits : amountDigits;
    const editable = {
      name,
      terms,
      rule: { type: ruleType, value: Number(digits) || 0 },
      startsOn,
      endsOn,
      branchIds,
      maxClaims: Number(maxClaims) || 0,
    };
    const result = options.deactivate
      ? await callApi<PromoResponse>('PATCH', `/api/v1/promos/${promo?.id ?? ''}`, {
          isActive: false,
        })
      : promo
        ? await callApi<PromoResponse>('PATCH', `/api/v1/promos/${promo.id}`, editable)
        : await callApi<PromoResponse>('POST', '/api/v1/promos', {
            id: crypto.randomUUID(),
            ...editable,
          });
    setSaving(false);
    setAsking(false);

    if (result.ok) {
      if (promo) {
        setSaved(formatMessage(text.saved, { name: result.data.promo.name }));
        router.refresh();
      } else {
        router.push(`/promo/${result.data.promo.id}`);
      }
      return;
    }
    if (result.error.code === 'validation_failed' && result.error.fields) {
      const next: FieldErrors = {};
      for (const [path, reason] of Object.entries(result.error.fields)) {
        const field = fieldOf(path);
        if (field === null) {
          continue;
        }
        const known = validation[reason];
        next[field] =
          known ??
          validation[
            field === 'ruleValue' && ruleType === 'amount'
              ? 'promo_amount_invalid'
              : FIELD_REASONS[field]
          ];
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
    disabled: saving || frozen,
    readOnly: frozen,
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': describedBy(IDS[field], hasHelp, Boolean(errors[field])),
  });

  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        if (!frozen) {
          void save();
        }
      }}
      noValidate
      className="max-w-prose space-y-4"
    >
      <h2 className="text-xl font-semibold">{promo ? text.editHeading : text.addHeading}</h2>
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {frozen ? <p className="notice notice-warning">{text.frozenNote}</p> : null}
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
          maxLength={MAX_PROMO_NAME_LENGTH + 20}
          className="field-input read-only:bg-surface-muted"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </FormField>

      <FormField id={IDS.terms} label={text.terms} help={text.termsHelp} error={errors.terms}>
        <textarea
          {...input('terms', true)}
          rows={5}
          maxLength={MAX_PROMO_TERMS_LENGTH + 50}
          className="field-input read-only:bg-surface-muted"
          value={terms}
          onChange={(event) => setTerms(event.target.value)}
        />
      </FormField>

      <Segmented
        legend={text.ruleType}
        name="promo-jenis"
        value={ruleType}
        disabled={saving || frozen}
        onChange={setRuleType}
        options={[
          { value: 'percent', label: text.ruleTypePercent },
          { value: 'amount', label: text.ruleTypeAmount },
        ]}
      />

      <FormField
        id={IDS.ruleValue}
        label={text.ruleValue}
        help={ruleType === 'percent' ? text.ruleValueHelpPercent : text.ruleValueHelpAmount}
        error={errors.ruleValue}
      >
        {ruleType === 'percent' ? (
          <div className="flex items-center gap-2">
            <input
              {...input('ruleValue', true)}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className="field-input pos-num read-only:bg-surface-muted max-w-24"
              value={percentDigits}
              onChange={(event) =>
                setPercentDigits(event.target.value.replace(/\D/g, '').slice(0, 3))
              }
            />
            <span aria-hidden="true" className="font-bold">
              %
            </span>
          </div>
        ) : (
          <MoneyInput
            id={IDS.ruleValue}
            digits={amountDigits}
            onDigits={setAmountDigits}
            disabled={saving || frozen}
            invalid={Boolean(errors.ruleValue)}
            describedBy={describedBy(IDS.ruleValue, true, Boolean(errors.ruleValue))}
          />
        )}
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={IDS.startsOn} label={text.startsOn} error={errors.startsOn}>
          <input
            {...input('startsOn', false)}
            type="date"
            className="field-input pos-num read-only:bg-surface-muted"
            value={startsOn}
            onChange={(event) => setStartsOn(event.target.value)}
          />
        </FormField>
        <FormField id={IDS.endsOn} label={text.endsOn} help={text.periodHelp} error={errors.endsOn}>
          <input
            {...input('endsOn', true)}
            type="date"
            className="field-input pos-num read-only:bg-surface-muted"
            value={endsOn}
            onChange={(event) => setEndsOn(event.target.value)}
          />
        </FormField>
      </div>

      <FieldGroup legend={text.branches} help={text.branchesHelp} error={errors.branchIds}>
        <div id={IDS.branchIds}>
          {selectableBranches.map((branch) => (
            <Choice
              key={branch.id}
              type="checkbox"
              name="promo-cabang-pilihan"
              checked={branchIds.includes(branch.id)}
              disabled={saving || frozen || !branch.isActive}
              onChange={() => toggleBranch(branch.id)}
            >
              {branch.name}{' '}
              <span className="text-ink-muted font-mono text-sm">({branch.code})</span>
              {branch.isActive ? null : (
                <span className="text-ink-muted text-sm"> · {messages.branches.inactive}</span>
              )}
            </Choice>
          ))}
        </div>
      </FieldGroup>

      <FormField
        id={IDS.maxClaims}
        label={text.maxClaims}
        help={text.maxClaimsHelp}
        error={errors.maxClaims}
      >
        <input
          {...input('maxClaims', true)}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className="field-input pos-num read-only:bg-surface-muted max-w-32"
          value={maxClaims}
          onChange={(event) => setMaxClaims(event.target.value.replace(/\D/g, '').slice(0, 4))}
        />
      </FormField>

      {promo && promo.isActive ? (
        <FieldGroup legend={text.activeGroup}>
          <button
            ref={deactivateRef}
            type="button"
            className="btn btn-danger-outline"
            disabled={saving}
            onClick={() => setAsking(true)}
          >
            {text.deactivate}
          </button>
        </FieldGroup>
      ) : null}

      {asking && promo ? (
        <InlineConfirm
          heading={formatMessage(text.deactivateHeading, { name: promo.name })}
          consequence={text.deactivateConsequence}
          confirmLabel={text.deactivate}
          busyLabel={messages.common.saving}
          destructive
          busy={saving}
          onConfirm={() => void save({ deactivate: true })}
          onCancel={() => {
            setAsking(false);
            deactivateRef.current?.focus();
          }}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        {frozen ? null : (
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? messages.common.saving : messages.common.save}
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={() => router.push('/promo')}
        >
          {promo ? text.backToList : messages.common.cancel}
        </button>
      </div>
    </form>
  );
}

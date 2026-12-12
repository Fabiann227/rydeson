'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { Choice, describedBy, FieldGroup, FormField } from '@/components/form-field';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import type { Branch } from '@/features/branches/schema';
import { formatMessage } from '@/messages';
import type { StaffAccount } from '../schema';

type Field = 'displayName' | 'signInName' | 'password' | 'branchId';
type FieldErrors = Partial<Record<Field, string>>;

const IDS: Record<Field, string> = {
  displayName: 'staf-nama',
  signInName: 'staf-masuk',
  password: 'staf-sandi',
  branchId: 'staf-cabang',
};

/**
 * Add or edit a staff account (FR-40). Moving someone to another branch and deactivating an
 * account both ask once, in place, and state the consequence — the account's next request is
 * what changes, and records already made stay where they were.
 */
export function StaffForm({
  account,
  branches,
}: {
  account: StaffAccount | null;
  branches: Branch[];
}) {
  const messages = useMessages();
  const text = messages.staffAdmin;
  const router = useRouter();
  const moveRef = useRef<HTMLButtonElement>(null);
  const [displayName, setDisplayName] = useState(account?.displayName ?? '');
  const [signInName, setSignInName] = useState(account?.signInName ?? '');
  const [password, setPassword] = useState('');
  const [branchId, setBranchId] = useState(account?.branchId ?? branches[0]?.id ?? '');
  const [isActive, setIsActive] = useState(account?.isActive ?? true);
  const [asking, setAsking] = useState<'move' | 'deactivate' | null>(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const movedBranch = account && account.branchId !== branchId;
  const targetBranch = branches.find((branch) => branch.id === branchId);

  function fieldError(path: string, reason: string): string {
    const general = messages.validation as Record<string, string>;
    if (reason === 'sign_in_name_taken' || reason === 'branch_inactive' || reason === 'not_found') {
      return general[reason];
    }
    if (path === 'displayName') return text.errorDisplayName;
    if (path === 'signInName') return text.errorSignInName;
    if (path === 'password') return text.errorPassword;
    return text.errorBranch;
  }

  async function save(nextActive: boolean) {
    setFormError(null);
    setErrors({});
    setSaving(true);
    const result = account
      ? await callApi<{ account: StaffAccount }>('PATCH', `/api/v1/staff/${account.id}`, {
          displayName,
          branchId,
          isActive: nextActive,
        })
      : await callApi<{ account: StaffAccount }>('POST', '/api/v1/staff', {
          id: crypto.randomUUID(),
          displayName,
          signInName,
          branchId,
          password,
        });
    setSaving(false);
    setAsking(null);
    if (result.ok) {
      setIsActive(nextActive);
      if (account) {
        setSaved(formatMessage(text.saved, { name: result.data.account.displayName }));
        router.refresh();
      } else {
        setSaved(formatMessage(text.created, { name: displayName, password }));
        router.push('/kelola-staff');
      }
      return;
    }
    if (result.error.code === 'validation_failed' && result.error.fields) {
      const next: FieldErrors = {};
      for (const [path, reason] of Object.entries(result.error.fields)) {
        if (path in IDS) {
          next[path as Field] = fieldError(path, reason);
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
        if (movedBranch) {
          setAsking('move');
          return;
        }
        void save(isActive);
      }}
      noValidate
      className="space-y-4"
    >
      <h2 className="text-xl font-semibold">{account ? text.editHeading : text.addHeading}</h2>
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <FormField
        id={IDS.displayName}
        label={text.displayName}
        help={text.displayNameHelp}
        error={errors.displayName}
      >
        <input
          {...input('displayName', true)}
          type="text"
          autoComplete="off"
          maxLength={80}
          className="field-input"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
        />
      </FormField>

      <FormField
        id={IDS.signInName}
        label={text.signInName}
        help={account ? text.signInNameFixed : text.signInNameHelp}
        error={errors.signInName}
      >
        <input
          {...input('signInName', true)}
          type="text"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={120}
          readOnly={Boolean(account)}
          className="field-input font-mono read-only:bg-surface-muted"
          value={signInName}
          onChange={(event) => setSignInName(event.target.value.toLowerCase())}
        />
      </FormField>

      {account ? null : (
        <FormField
          id={IDS.password}
          label={text.password}
          help={text.passwordHelp}
          error={errors.password}
        >
          <input
            {...input('password', true)}
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={200}
            className="field-input font-mono"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </FormField>
      )}

      <FormField
        id={IDS.branchId}
        label={text.branch}
        help={`${text.branchHelp} ${text.onlyOneOwner}`}
        error={errors.branchId}
      >
        <select
          {...input('branchId', true)}
          className="field-input"
          value={branchId}
          onChange={(event) => setBranchId(event.target.value)}
        >
          {branches
            .filter((branch) => branch.isActive || branch.id === account?.branchId)
            .map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
        </select>
      </FormField>

      {account ? (
        <FieldGroup
          legend={text.activeGroup}
          help={account.isProtected ? text.protectedNote : undefined}
        >
          {isActive ? (
            <button
              ref={moveRef}
              type="button"
              className="btn btn-danger-outline"
              disabled={saving}
              aria-disabled={account.isProtected || undefined}
              onClick={() => (account.isProtected ? undefined : setAsking('deactivate'))}
            >
              {text.deactivateConfirm}
            </button>
          ) : (
            <Choice
              type="checkbox"
              name="aktif"
              checked={isActive}
              disabled={saving || account.isProtected}
              onChange={() => void save(true)}
            >
              {text.activeCheckbox}
            </Choice>
          )}
        </FieldGroup>
      ) : null}

      {asking === 'deactivate' && account ? (
        <InlineConfirm
          heading={formatMessage(text.deactivateHeading, { name: account.displayName })}
          consequence={text.deactivateConsequence}
          confirmLabel={text.deactivateConfirm}
          busyLabel={messages.common.saving}
          destructive
          busy={saving}
          onConfirm={() => void save(false)}
          onCancel={() => {
            setAsking(null);
            moveRef.current?.focus();
          }}
        />
      ) : null}

      {asking === 'move' && account ? (
        <InlineConfirm
          heading={formatMessage(text.moveHeading, {
            name: account.displayName,
            branch: targetBranch?.name ?? '',
          })}
          consequence={text.moveConsequence}
          confirmLabel={text.moveConfirm}
          busyLabel={messages.common.saving}
          busy={saving}
          onConfirm={() => void save(isActive)}
          onCancel={() => setAsking(null)}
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
          onClick={() => router.push('/kelola-staff')}
        >
          {messages.common.cancel}
        </button>
      </div>

      <p className="text-ink-muted text-sm">{text.noDelete}</p>
    </form>
  );
}

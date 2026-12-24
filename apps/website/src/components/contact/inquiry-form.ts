/**
 * Progressive enhancement for the inquiry form (InquiryForm.astro).
 *
 * Without JavaScript the form keeps the browser's own validation and posts to /api/inquiry/,
 * which redirects to the confirmation page. With JavaScript it checks fields in place, marks
 * each problem at its field (aria-invalid, aria-describedby), shows one notice above the fields,
 * says that it is sending, posts as JSON, and shows the outcome without leaving the page.
 */

type Field = 'name' | 'email' | 'company' | 'service' | 'message';

/** Error codes of /api/inquiry, plus `network` for a request that never got an answer. */
type Code =
  'validation' | 'rate_limited' | 'delivery_not_configured' | 'delivery_failed' | 'network';

interface Messages {
  sending: string;
  errors: Record<Code, string>;
  fieldErrors: Record<Field, string>;
}

const FIELDS: Field[] = ['name', 'email', 'company', 'service', 'message'];

/** After these the visitor cannot get through by trying again, so the other channels are offered. */
const OFFER_CHANNELS: Code[] = ['delivery_not_configured', 'delivery_failed'];

/**
 * Mirrors `inquirySchema` in src/lib/inquiry.ts so most mistakes are caught before sending.
 * The server's check is still the one that counts; its field list is shown the same way.
 */
function isValid(field: Field, raw: string): boolean {
  const value = raw.trim();
  switch (field) {
    case 'name':
      return value.length >= 2 && value.length <= 120;
    case 'email':
      return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    case 'company':
      return value.length <= 160;
    case 'service':
      return value !== '';
    case 'message':
      return value.length >= 20 && value.length <= 4000;
  }
}

function enhance(root: HTMLElement) {
  const form = root.querySelector<HTMLFormElement>('form');
  const notice = root.querySelector<HTMLElement>('[data-notice]');
  const noticeText = root.querySelector<HTMLElement>('[data-notice-text]');
  const noticeChannels = root.querySelector<HTMLElement>('[data-notice-channels]');
  const submit = root.querySelector<HTMLButtonElement>('[data-submit]');
  const live = root.querySelector<HTMLElement>('[data-live]');
  const success = root.querySelector<HTMLElement>('[data-success]');
  if (!form || !notice || !noticeText || !noticeChannels || !submit || !live || !success) return;

  const messages: Messages = JSON.parse(root.dataset.messages ?? '{}');
  const submitLabel = submit.textContent ?? '';
  let sending = false;

  // From here on the script reports problems itself, in the page's language.
  form.noValidate = true;

  const control = (field: Field) =>
    form.elements.namedItem(field) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  const errorOf = (field: Field) => root.querySelector<HTMLElement>(`[data-error-for="${field}"]`);

  // The hint (if any) is always described; the error id is added only while an error shows.
  const baseDescription = new Map(
    FIELDS.map((field) => [field, control(field).getAttribute('aria-describedby') ?? '']),
  );

  const setFieldError = (field: Field, show: boolean) => {
    const input = control(field);
    const error = errorOf(field);
    if (!error) return;
    error.textContent = show ? messages.fieldErrors[field] : '';
    error.hidden = !show;
    const ids = [baseDescription.get(field), show ? error.id : ''].filter(Boolean).join(' ');
    if (ids) input.setAttribute('aria-describedby', ids);
    else input.removeAttribute('aria-describedby');
    if (show) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  };

  const showNotice = (code: Code) => {
    noticeText.textContent = messages.errors[code] ?? messages.errors.delivery_failed;
    noticeChannels.hidden = !OFFER_CHANNELS.includes(code);
    notice.hidden = false;
  };

  const hideNotice = () => {
    notice.hidden = true;
  };

  /** Marks the given fields, clears the rest, and sends focus to the first problem. */
  const reportFields = (invalid: Field[]) => {
    for (const field of FIELDS) setFieldError(field, invalid.includes(field));
    showNotice('validation');
    control(invalid[0]).focus();
  };

  const reportFailure = (code: Code) => {
    for (const field of FIELDS) setFieldError(field, false);
    showNotice(code);
    // The notice sits above the fields; take the visitor to it so it is seen and read.
    notice.focus();
  };

  const setSending = (on: boolean) => {
    sending = on;
    submit.disabled = on;
    submit.textContent = on ? messages.sending : submitLabel;
    form.setAttribute('aria-busy', String(on));
    live.textContent = on ? messages.sending : '';
  };

  // A marked field is re-checked as the visitor edits it; the mark goes once it is right. The
  // notice stays until the next attempt: removing it above the fields would shift the field
  // being typed in.
  for (const field of FIELDS) {
    const input = control(field);
    const recheck = () => {
      if (input.getAttribute('aria-invalid') === 'true' && isValid(field, input.value)) {
        setFieldError(field, false);
      }
    };
    input.addEventListener('input', recheck);
    input.addEventListener('change', recheck);
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;

    const invalid = FIELDS.filter((field) => !isValid(field, control(field).value));
    if (invalid.length > 0) return reportFields(invalid);

    for (const field of FIELDS) setFieldError(field, false);
    hideNotice();
    setSending(true);

    let outcome: { ok: true } | { ok: false; code: Code; fields: Field[] };
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const body = await response.json().catch(() => null);
      outcome =
        response.ok && body?.ok
          ? { ok: true }
          : {
              ok: false,
              code: body?.error?.code ?? 'delivery_failed',
              fields: (body?.error?.fields ?? []).filter((f: string) =>
                FIELDS.includes(f as Field),
              ),
            };
    } catch {
      outcome = { ok: false, code: 'network', fields: [] };
    }

    setSending(false);

    if (outcome.ok) {
      form.hidden = true;
      success.hidden = false;
      success.focus();
      return;
    }
    if (outcome.fields.length > 0) return reportFields(outcome.fields);
    reportFailure(outcome.code);
  });
}

for (const root of document.querySelectorAll<HTMLElement>('[data-inquiry]')) enhance(root);

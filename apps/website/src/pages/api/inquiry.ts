import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { getSecret } from 'astro:env/server';
import { appendFile, mkdir } from 'node:fs/promises';
import { createRateLimiter, deliverInquiry, inquirySchema, invalidFields } from '../../lib/inquiry';
import type { InquiryErrorCode, InquiryField } from '../../lib/inquiry';
import { path, useTranslations } from '../../i18n';
import type { Locale } from '../../i18n';

// The only server-rendered route on the site.
export const prerender = false;

const allow = createRateLimiter(5, 10 * 60 * 1000);

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function fail(status: number, code: InquiryErrorCode, fields?: InquiryField[]) {
  return json(status, { error: { code, ...(fields ? { fields } : {}) } });
}

/** Fallback page for browsers that posted the form without JavaScript. */
function plainPage(status: number, locale: Locale, message: string) {
  const t = useTranslations(locale);
  const back = path('contact', locale);
  return new Response(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${t.contact.form.errorTitle}</title><body style="font-family:system-ui,sans-serif;max-width:36rem;margin:4rem auto;padding:0 1.25rem;line-height:1.6"><h1>${t.contact.form.errorTitle}</h1><p>${message}</p><p><a href="${back}">← ${t.nav.contact}</a></p></body></html>`,
    {
      status,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    },
  );
}

export const POST: APIRoute = async ({ request, clientAddress, redirect }) => {
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');
  const contentType = request.headers.get('content-type') ?? '';

  let raw: Record<string, unknown>;
  try {
    raw = contentType.includes('application/json')
      ? await request.json()
      : Object.fromEntries(await request.formData());
  } catch {
    return fail(400, 'validation');
  }

  const locale: Locale = raw.locale === 'id' ? 'id' : 'en';
  const t = useTranslations(locale);
  // Without JavaScript: a field problem gets the plain page (the browser's own checks make it
  // rare); anything else (rate limit, no delivery channel, delivery failure) goes to the
  // "message not sent" page, which offers the other channels.
  const respond = (status: number, code: InquiryErrorCode, fields?: InquiryField[]) => {
    if (wantsJson) return fail(status, code, fields);
    if (code === 'validation') return plainPage(status, locale, t.contact.form.errors[code]);
    return redirect(path('contactNotSent', locale), 303);
  };

  // Honeypot: a filled hidden field means a bot. Answer as if it worked and discard.
  if (typeof raw.website === 'string' && raw.website.trim() !== '') {
    return wantsJson ? json(200, { ok: true }) : redirect(path('contactSent', locale), 303);
  }

  let address = 'unknown';
  try {
    address = clientAddress;
  } catch {
    // Not available on every host; fall back to a shared bucket.
  }
  if (!allow(address)) return respond(429, 'rate_limited');

  const parsed = inquirySchema.safeParse(raw);
  if (!parsed.success) return respond(422, 'validation', invalidFields(parsed.error));
  const inquiry = parsed.data;

  const services = await getCollection('services');
  const service = services.find((entry) => entry.id === inquiry.service);
  if (!service && inquiry.service !== 'unsure') return respond(422, 'validation', ['service']);
  const serviceLabel = service ? service.data.title.en : 'Not sure yet';

  const result = await deliverInquiry(inquiry, serviceLabel, {
    webhookUrl: getSecret('INQUIRY_WEBHOOK_URL'),
    resendApiKey: getSecret('RESEND_API_KEY'),
    toEmail: getSecret('INQUIRY_TO_EMAIL'),
    fromEmail: getSecret('INQUIRY_FROM_EMAIL'),
  });

  if (!result.ok) {
    if (result.code === 'delivery_not_configured' && import.meta.env.DEV) {
      // Development only: keep the inquiry locally so the form can be exercised end to end.
      await mkdir('.data', { recursive: true });
      await appendFile(
        '.data/inquiries.jsonl',
        JSON.stringify({ receivedAt: new Date().toISOString(), ...inquiry, serviceLabel }) + '\n',
      );
      console.info('[inquiry] no delivery channel configured — saved to .data/inquiries.jsonl');
    } else {
      console.error(`[inquiry] not delivered: ${result.code}`);
      return respond(result.code === 'delivery_not_configured' ? 503 : 502, result.code);
    }
  }

  return wantsJson ? json(200, { ok: true }) : redirect(path('contactSent', locale), 303);
};

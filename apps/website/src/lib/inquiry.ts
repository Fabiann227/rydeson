import { z } from 'astro/zod';

/**
 * Inquiry validation, shared by the endpoint and its tests. The browser's own validation is a
 * convenience; this is the check that counts.
 */
export const inquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  company: z.string().trim().max(160).optional().default(''),
  /** A service slug, or 'unsure'. Checked against the real list by the endpoint. */
  service: z.string().trim().max(60),
  message: z.string().trim().min(20).max(4000),
  locale: z.enum(['en', 'id']).default('en'),
});

export type Inquiry = z.infer<typeof inquirySchema>;
export type InquiryField = 'name' | 'email' | 'company' | 'service' | 'message';

export type InquiryErrorCode =
  'validation' | 'rate_limited' | 'delivery_not_configured' | 'delivery_failed';

/** Names of the fields that failed, for inline error display. */
export function invalidFields(error: z.ZodError): InquiryField[] {
  const fields = new Set<InquiryField>();
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && field !== 'locale') fields.add(field as InquiryField);
  }
  return [...fields];
}

/**
 * Fixed-window rate limiter held in process memory. Enough for a single-instance site; move to
 * a shared store if the site is ever scaled horizontally.
 */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return function allow(key: string, now = Date.now()): boolean {
    // Drop expired windows so the map cannot grow without bound.
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    }
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export interface DeliveryConfig {
  webhookUrl?: string;
  resendApiKey?: string;
  toEmail?: string;
  fromEmail?: string;
}

export type DeliveryResult =
  | { ok: true; via: 'webhook' | 'email' }
  | { ok: false; code: 'delivery_not_configured' | 'delivery_failed' };

/**
 * Sends an inquiry to whichever channel is configured: a JSON webhook (Slack, Discord, n8n,
 * Make, Google Apps Script…) or email through Resend. With neither configured it reports that
 * honestly instead of pretending the message went somewhere.
 */
export async function deliverInquiry(
  inquiry: Inquiry,
  serviceLabel: string,
  config: DeliveryConfig,
): Promise<DeliveryResult> {
  const receivedAt = new Date().toISOString();
  const timeout = AbortSignal.timeout(10_000);

  try {
    if (config.webhookUrl) {
      const response = await fetch(config.webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          source: 'rydeson.tech inquiry form',
          receivedAt,
          ...inquiry,
          serviceLabel,
          // `text` lets chat webhooks (Slack, Discord-compatible) show the message directly.
          text: `New inquiry from ${inquiry.name} <${inquiry.email}>${
            inquiry.company ? ` (${inquiry.company})` : ''
          } — ${serviceLabel}\n\n${inquiry.message}`,
        }),
        signal: timeout,
      });
      return response.ok ? { ok: true, via: 'webhook' } : { ok: false, code: 'delivery_failed' };
    }

    if (config.resendApiKey && config.toEmail && config.fromEmail) {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.resendApiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          from: config.fromEmail,
          to: [config.toEmail],
          reply_to: inquiry.email,
          subject: `Inquiry: ${inquiry.name} — ${serviceLabel}`,
          html: [
            `<p><strong>Name:</strong> ${escapeHtml(inquiry.name)}</p>`,
            `<p><strong>Email:</strong> ${escapeHtml(inquiry.email)}</p>`,
            `<p><strong>Company:</strong> ${escapeHtml(inquiry.company || '—')}</p>`,
            `<p><strong>Service:</strong> ${escapeHtml(serviceLabel)}</p>`,
            `<p><strong>Language:</strong> ${inquiry.locale}</p>`,
            `<p><strong>Received:</strong> ${receivedAt}</p>`,
            `<p style="white-space:pre-wrap">${escapeHtml(inquiry.message)}</p>`,
          ].join(''),
        }),
        signal: timeout,
      });
      return response.ok ? { ok: true, via: 'email' } : { ok: false, code: 'delivery_failed' };
    }
  } catch {
    return { ok: false, code: 'delivery_failed' };
  }

  return { ok: false, code: 'delivery_not_configured' };
}

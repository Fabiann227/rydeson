'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { LOCALES, type Locale } from '@/messages';
import { useLocale, useMessages } from './locale-provider';

/**
 * The visible language switch: two toggle buttons in one group, the chosen one filled with
 * the action cyan (dark foundation, 2026-12-25). The choice is stored in a cookie by the server and the page is rendered
 * again in that language. `size` is `lg` in the counter room, where every control is 48 px.
 */
export function LocaleSwitch({ size = 'md' }: { size?: 'lg' | 'md' }) {
  const router = useRouter();
  const current = useLocale();
  const messages = useMessages();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function choose(locale: Locale) {
    if (locale === current || pending) {
      return;
    }
    setPending(true);
    setFailed(false);
    const result = await apiRequest('POST', '/api/v1/locale', { locale });
    setPending(false);
    if (result.ok) {
      router.refresh();
    } else {
      setFailed(true);
    }
  }

  const target = size === 'lg' ? 'min-h-12 min-w-12' : 'min-h-11 min-w-11';

  return (
    <div className="flex items-center gap-2">
      <div
        role="group"
        aria-label={messages.language.label}
        className="pos-group focus-inset shrink-0"
      >
        {LOCALES.map((locale) => (
          <button
            key={locale}
            type="button"
            lang={locale}
            aria-pressed={locale === current}
            aria-label={messages.language[locale]}
            onClick={() => choose(locale)}
            className={`pos-pill px-2 text-sm ${target}`}
          >
            {messages.language[locale === 'id' ? 'idShort' : 'enShort']}
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="text-danger text-sm">
          {messages.language.switchFailed}
        </p>
      ) : null}
    </div>
  );
}

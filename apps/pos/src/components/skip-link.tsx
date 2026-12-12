'use client';

import { usePathname } from 'next/navigation';
import { useMessages } from './locale-provider';

export const CONTENT_ID = 'isi';
export const ORDER_ID = 'pesanan';

/** First focusable element of every signed-in page. On the sale screen it goes to the order. */
export function SkipLink() {
  const messages = useMessages();
  const isCheckout = usePathname() === '/kasir';
  return (
    <a
      href={`#${isCheckout ? ORDER_ID : CONTENT_ID}`}
      className="bg-surface text-accent sr-only z-50 font-bold underline focus:not-sr-only focus:absolute focus:top-0 focus:left-0 focus:px-4 focus:py-2"
    >
      {isCheckout ? messages.shell.skipToOrder : messages.shell.skipToContent}
    </a>
  );
}

import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { LocaleProvider } from '@/components/locale-provider';
import { getRequestMessages } from '@/lib/i18n';
import './globals.css';

/** Reads the language cookie, so every page is rendered per request (needed for the CSP nonce). */
export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return {
    title: { default: messages.app.name, template: `%s · ${messages.app.name}` },
    description: messages.app.description,
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale } = await getRequestMessages();
  return (
    <html lang={locale}>
      <body>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}

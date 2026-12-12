'use client';

import { ErrorContent } from '@/components/error-content';

/** The last resort, outside any shell. Errors inside a shell use that group's error page. */
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="bg-ground min-h-dvh">
      <ErrorContent onRetry={reset} />
    </main>
  );
}

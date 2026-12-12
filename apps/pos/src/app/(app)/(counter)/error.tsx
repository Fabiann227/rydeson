'use client';

import { ErrorContent } from '@/components/error-content';

/** An unhandled error: the demo strip and the shell stay in place (04-ui-plan.md, 13.29). */
export default function ShellErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <ErrorContent onRetry={reset} />;
}

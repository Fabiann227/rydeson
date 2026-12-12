import Link from 'next/link';
import type { Role } from '@/domain/permissions';
import type { Messages } from '@/messages';

/**
 * "Halaman tidak ditemukan" (04-ui-plan.md, 13.29). The wording is identical for an address
 * that does not exist and for a record that belongs to another branch, by design: it must
 * never reveal that the record exists somewhere else (FR-41).
 */
export function NotFoundContent({ role, messages }: { role: Role | null; messages: Messages }) {
  const text = messages.pages;
  const [href, label] =
    role === 'owner'
      ? ['/dasbor', text.backToDashboard]
      : role === 'staff'
        ? ['/kasir', text.backToCheckout]
        : ['/masuk', text.backToSignIn];
  return (
    <div className="pos-sheet m-4 max-w-xl p-5 md:m-6 md:p-6">
      <h1 className="pos-heading">{text.notFoundTitle}</h1>
      <p className="mt-2">{text.notFoundBody}</p>
      <p className="mt-6">
        <Link href={href} className="pos-link inline-flex min-h-11 items-center">
          {label}
        </Link>
      </p>
    </div>
  );
}

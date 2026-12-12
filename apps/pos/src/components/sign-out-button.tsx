'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { useMessages } from './locale-provider';

export function SignOutButton() {
  const messages = useMessages();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setPending(true);
    setFailed(false);
    const result = await apiRequest('POST', '/api/v1/auth/sign-out');
    // An expired session is already signed out.
    if (result.ok || result.status === 401) {
      router.replace('/masuk');
      router.refresh();
      return;
    }
    setPending(false);
    setFailed(true);
  }

  return (
    <div>
      <button type="button" className="btn btn-outline" disabled={pending} onClick={signOut}>
        {messages.shell.signOut}
      </button>
      {failed ? (
        <p role="alert" className="mt-1 text-sm">
          {messages.shell.signOutFailed}
        </p>
      ) : null}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { SIGN_IN_PATH } from '@/lib/route-policy';
import { CART_STORAGE_KEY, writeStorage } from './browser-storage';

export const SIGNED_OUT_QUERY = 'alasan=keluar';

/**
 * Ends the session. "Keluar" lands on the sign-in page with its "you have signed out"
 * notice; "Ganti peran" lands there without one, ready to pick the other role. Either way
 * the order kept on this device is cleared (FR-37).
 */
export function useSignOut() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function signOut(purpose: 'sign-out' | 'switch-role') {
    if (pending) {
      return;
    }
    setPending(true);
    setFailed(false);
    const result = await apiRequest('POST', '/api/v1/auth/sign-out');
    // An expired session is already signed out.
    if (result.ok || result.status === 401) {
      writeStorage(CART_STORAGE_KEY, null);
      // A full navigation, so no page rendered for the old session stays in memory.
      window.location.assign(
        purpose === 'sign-out' ? `${SIGN_IN_PATH}?${SIGNED_OUT_QUERY}` : SIGN_IN_PATH,
      );
      return;
    }
    setPending(false);
    setFailed(true);
  }

  return { signOut, pending, failed };
}

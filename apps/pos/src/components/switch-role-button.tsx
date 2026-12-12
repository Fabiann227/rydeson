'use client';

import { useMessages } from './locale-provider';
import { useSignOut } from './use-sign-out';

/** "Ganti peran": signs out and opens the sign-in page, ready to pick the other role. */
export function SwitchRoleButton() {
  const messages = useMessages();
  const { signOut, pending, failed } = useSignOut();
  return (
    <>
      <button
        type="button"
        className="btn btn-outline"
        disabled={pending}
        onClick={() => signOut('switch-role')}
      >
        {messages.shell.switchRole}
      </button>
      {failed ? (
        <p role="alert" className="notice notice-error w-full">
          {messages.shell.signOutFailed}
        </p>
      ) : null}
    </>
  );
}

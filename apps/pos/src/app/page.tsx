import { redirect } from 'next/navigation';
import { landingPathFor } from '@/features/auth/demo-accounts';
import { getPageActor } from '@/lib/page-session';
import { SIGN_IN_PATH } from '@/lib/route-policy';

/** No session → sign-in; staff → Kasir; owner → the dashboard. */
export default async function HomePage() {
  const actor = await getPageActor();
  redirect(actor ? landingPathFor(actor.role) : SIGN_IN_PATH);
}

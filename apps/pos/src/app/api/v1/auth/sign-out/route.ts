import { rolesWith } from '@/domain/permissions';
import { defineRoute } from '@/lib/http/api-handler';

export const POST = defineRoute({
  route: 'POST /api/v1/auth/sign-out',
  access: rolesWith('session.signOut'),
  limit: null,
  handler: () => ({ status: 204, session: { kind: 'end' } }),
});

import { signInRequestSchema } from '@/features/auth/schema';
import { signIn } from '@/features/auth/service';
import { defineRoute } from '@/lib/http/api-handler';
import { newSessionData } from '@/lib/session';

export const POST = defineRoute({
  route: 'POST /api/v1/auth/sign-in',
  access: 'public',
  limit: 'signin',
  body: signInRequestSchema,
  handler: async ({ body, now }) => {
    const { actor, response } = await signIn(body);
    return {
      status: 200,
      body: response,
      session: { kind: 'start', data: newSessionData(actor, now) },
    };
  },
});

import { rolesWith } from '@/domain/permissions';
import { updateSettingsRequestSchema } from '@/features/settings/schema';
import { updateSettings } from '@/features/settings/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/** FR-63. The tax setting lives on the branch: `PATCH /api/v1/branches/{id}` (FR-36). */
export const PATCH = defineRoute({
  route: 'PATCH /api/v1/settings',
  access: rolesWith('settings.manage'),
  limit: 'changes',
  body: updateSettingsRequestSchema,
  handler: ({ body, actor }) => ({
    status: 200,
    body: { settings: updateSettings(body, actor, getClock()) },
  }),
});

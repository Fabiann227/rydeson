import 'server-only';
import { writeTransaction } from '@/db/client';
import { appendActivity } from '@/features/activity/repository';
import type { Actor } from '@/lib/actor';
import type { Clock } from '@/lib/clock';
import { readBusinessSettings, updateBusinessSettings } from './repository';
import type { BusinessSettings, UpdateSettingsRequest } from './schema';

/**
 * FR-63: the business-wide settings. The tax rate is a property of the branch and is changed
 * through `PATCH /api/v1/branches/{id}` (FR-36).
 */
export function updateSettings(
  input: UpdateSettingsRequest,
  actor: Actor,
  clock: Clock,
): BusinessSettings {
  return writeTransaction((tx) => {
    const now = clock.now();
    updateBusinessSettings(tx, input, now);
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId: null,
      action: 'settings_updated',
      recordKind: 'shop_settings',
      recordId: '1',
      now,
    });
    return readBusinessSettings(tx);
  });
}

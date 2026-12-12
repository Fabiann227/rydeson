import { DomainError } from '@/domain/errors';
import { getHealth } from '@/features/demo/queries';
import { defineRoute } from '@/lib/http/api-handler';
import { describeError, logger } from '@/lib/logger';

export const GET = defineRoute({
  route: 'GET /api/v1/health',
  access: 'public',
  limit: null,
  handler: ({ now, requestId }) => {
    try {
      return { status: 200, body: getHealth(now) };
    } catch (error) {
      logger.error('health_check_failed', { requestId, ...describeError(error) });
      throw new DomainError('service_unavailable');
    }
  },
});

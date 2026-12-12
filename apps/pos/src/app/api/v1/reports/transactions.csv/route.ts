import { validationError } from '@/domain/errors';
import { rolesWith } from '@/domain/permissions';
import { getTransactionExport } from '@/features/reports/queries';
import { transactionExportParamsSchema } from '@/features/reports/schema';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { fieldErrorsFromZod } from '@/lib/http/validation';
import { resolveReadScope } from '@/lib/scope';
import { getMessages } from '@/messages';

/**
 * The transaction export (FR-60). Owner only: `reports.view` is the permission architecture
 * 8.5 puts the CSV export under, next to the report it is a file of, so a staff session is
 * refused with 403 before any query runs.
 *
 * The one endpoint that answers with something other than JSON. It is a `GET`, so a browser
 * can be sent straight at it by a link — which is why `/kelola-data`'s export form is a
 * plain `GET` form and needs no client JavaScript.
 *
 * Every parameter is validated by a `strictObject` schema, and the branch selection becomes
 * a `BranchScope` through `resolveReadScope`, so a branch id never reaches a predicate
 * unchecked (ADR 0010). The file is built in the language of the request's cookie.
 */
export const GET = defineRoute({
  route: 'GET /api/v1/reports/transactions.csv',
  access: rolesWith('reports.view'),
  limit: 'reads',
  handler: ({ actor, searchParams, locale }) => {
    const params = transactionExportParamsSchema.safeParse({
      from: searchParams.get('from') ?? undefined,
      to: searchParams.get('to') ?? undefined,
      branchIds: searchParams.getAll('branchIds'),
    });
    if (!params.success) {
      throw validationError(fieldErrorsFromZod(params.error, null));
    }
    const scope = resolveReadScope(
      actor,
      params.data.branchIds.length > 0 ? params.data.branchIds : null,
    );
    const file = getTransactionExport(params.data, scope, getClock(), getMessages(locale));
    return {
      status: 200,
      file: {
        contentType: 'text/csv; charset=utf-8',
        fileName: file.fileName,
        text: file.text,
      },
    };
  },
});

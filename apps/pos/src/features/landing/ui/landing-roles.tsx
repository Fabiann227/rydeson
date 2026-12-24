import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';
import { SECTION_IDS } from './landing-header';

/**
 * The two roles side by side. A table, because the reader compares the same piece of work
 * across the two roles; each row restates the permission matrix in `domain/permissions.ts`
 * (architecture 8.5) in the reader's words.
 */
export function LandingRoles({ messages }: { messages: Messages }) {
  const copy = messages.landing;
  const rows = copy.roleRows;
  const order = [
    rows.visible,
    rows.checkout,
    rows.cost,
    rows.history,
    rows.countAndDeposit,
    rows.expenses,
    rows.people,
    rows.manage,
    rows.insight,
  ];

  return (
    <section
      id={SECTION_IDS.roles}
      aria-labelledby={`${SECTION_IDS.roles}-judul`}
      className="mx-auto mt-24 max-w-6xl px-4 md:mt-32 md:px-8"
    >
      <h2 id={`${SECTION_IDS.roles}-judul`} className="landing-h2">
        {copy.rolesTitle}
      </h2>
      <p className="mt-3 max-w-2xl text-lg">{copy.rolesIntro}</p>

      <div className="pos-sheet mt-8 p-3 md:p-6">
        <table className="data-table">
          <caption className="sr-only">{copy.rolesCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{copy.rolesColumnTask}</th>
              <th scope="col">{messages.roles.staff}</th>
              <th scope="col">{messages.roles.owner}</th>
            </tr>
          </thead>
          <tbody>
            {order.map((row) => (
              <tr key={row.task}>
                <th scope="row">{row.task}</th>
                <td>{row.staff}</td>
                <td>{row.owner}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-6 max-w-2xl">
        {copy.rolesAccounts}{' '}
        <a href={SIGN_IN_PATH} className="pos-link">
          {copy.journeyAction}
        </a>
      </p>
    </section>
  );
}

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
      className="landing-band"
    >
      <div className="landing-frame py-14 md:py-20">
        <h2 id={`${SECTION_IDS.roles}-judul`} className="landing-h2">
          {copy.rolesTitle}
        </h2>
        <p className="landing-lead mt-4 max-w-2xl">{copy.rolesIntro}</p>

        <div className="mt-10">
          <table className="data-table landing-roles-table">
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

        <p className="mt-8 max-w-2xl">
          {copy.rolesAccounts}{' '}
          <a href={SIGN_IN_PATH} className="pos-link">
            {copy.journeyAction}
          </a>
        </p>
      </div>
    </section>
  );
}

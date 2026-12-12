import type { Metadata } from 'next';
import { SubNav, TableScroll } from '@/components/data-views';
import { OfficePage } from '@/components/page-layout';
import { EXPENSE_CATEGORIES } from '@/domain/cash';
import { INTEGRATIONS } from '@/domain/integrations';
import { getSettings } from '@/features/settings/queries';
import { BranchTaxTable } from '@/features/settings/ui/branch-tax-table';
import { LowStockForm } from '@/features/settings/ui/low-stock-form';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.settings.title };
}

/**
 * Pengaturan › Umum (04-ui-plan.md, 13.28): the business facts read-only, the per-branch tax
 * as a table because four branches are compared on two settings, the default low-stock
 * threshold, the fixed expense categories, and the integration table — read-only, with the
 * reason there is no switch stated on the page.
 *
 * The integration table is FR-63 and FR-65 as architecture 10.4 settles them: five rows from
 * `domain/integrations.ts`, each with the state "Simulasi" and one sentence on what the real
 * thing would do and what this build does instead. **No switch and no stored flag**, which is
 * the deliberate departure from FR-63's wording recorded as the architecture's open issue 5 —
 * a switch that can never be turned on would be an ornament shaped like a lie. No credential,
 * key, endpoint or environment variable appears here or anywhere behind it.
 *
 * Slice 6 added the second sub-view, Pesan (simulasi), which is the FR-64 outbox reader.
 */
export default async function SettingsPage() {
  await requirePageSession('settings.manage');
  const { messages } = await getRequestMessages();
  const text = messages.settings;
  const settings = getSettings();

  return (
    <OfficePage
      heading={text.title}
      note={messages.branches.businessWide}
      subNav={
        <SubNav
          label={text.views}
          views={[
            { href: '/pengaturan', label: text.viewGeneral, current: true },
            { href: '/pengaturan/pesan', label: text.viewMessages, current: false },
          ]}
        />
      }
    >
      <section aria-labelledby="pengaturan-usaha" className="max-w-2xl">
        <h2 id="pengaturan-usaha" className="pos-label border-line border-b pb-2">
          {text.business}
        </h2>
        <dl>
          {(
            [
              [text.businessName, settings.businessName],
              [text.city, settings.city],
              [text.timezone, text.timezoneValue],
              [text.currency, text.currencyValue],
            ] as const
          ).map(([term, value]) => (
            <div key={term} className="border-line flex min-h-11 items-center gap-4 border-b">
              <dt className="text-ink-muted w-32 shrink-0 text-sm">{term}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-ink-muted mt-2 text-sm">{text.businessNote}</p>
      </section>

      <section aria-labelledby="pengaturan-pajak" className="mt-8 max-w-3xl">
        <h2 id="pengaturan-pajak" className="pos-label border-line mb-3 border-b pb-2">
          {text.taxPerBranch}
        </h2>
        <BranchTaxTable rows={settings.branchTaxes} />
      </section>

      <section aria-labelledby="pengaturan-batas" className="mt-8">
        <h2 id="pengaturan-batas" className="pos-label border-line mb-3 border-b pb-2">
          {text.lowStockDefault}
        </h2>
        <LowStockForm value={settings.lowStockDefault} />
      </section>

      <section aria-labelledby="pengaturan-kategori" className="mt-8 max-w-2xl">
        <h2 id="pengaturan-kategori" className="pos-label border-line mb-3 border-b pb-2">
          {text.expenseCategories}
        </h2>
        <ul className="flex flex-wrap gap-x-4">
          {EXPENSE_CATEGORIES.map((category) => (
            <li key={category}>{messages.expenseCategories[category]}</li>
          ))}
        </ul>
        <p className="text-ink-muted mt-2 text-sm">{text.expenseCategoriesNote}</p>
      </section>

      <section aria-labelledby="pengaturan-integrasi" className="mt-8">
        <h2 id="pengaturan-integrasi" className="pos-label mb-3 pb-2">
          {text.integrations}
        </h2>
        <TableScroll label={text.integrations}>
          <table className="data-table">
            <caption className="sr-only">{text.integrations}</caption>
            <thead>
              <tr>
                <th scope="col">{text.columnIntegration}</th>
                <th scope="col">{text.columnState}</th>
                <th scope="col">{text.columnReal}</th>
                <th scope="col">{text.columnDemo}</th>
              </tr>
            </thead>
            <tbody>
              {INTEGRATIONS.map((integration) => (
                <tr key={integration}>
                  <th scope="row">{messages.integrations[integration]}</th>
                  <td className="text-sim font-bold">{text.simulated}</td>
                  <td className="max-w-prose">{messages.integrations[`${integration}Real`]}</td>
                  <td className="max-w-prose">{messages.integrations[`${integration}Demo`]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
        <p className="text-ink-muted mt-2 max-w-prose text-sm">{text.noSwitchNote}</p>
      </section>
    </OfficePage>
  );
}

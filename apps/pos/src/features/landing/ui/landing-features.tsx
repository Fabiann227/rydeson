import type { Messages } from '@/messages';
import { SECTION_IDS } from './landing-header';

/**
 * The eight features of the catalogue entry (`apps/website/src/content/projects/
 * point-of-sale.yaml`), in its order, each with one line of what it does in the demo. Rows
 * divided by hairlines, in two columns from 768 px, as the company site lists key features:
 * these are attributes of one product, not eight products, so they are not eight cards.
 */
export function LandingFeatures({ messages }: { messages: Messages }) {
  const copy = messages.landing;
  const features = [
    { title: copy.featureCheckoutTitle, body: copy.featureCheckoutBody },
    { title: copy.featureCatalogTitle, body: copy.featureCatalogBody },
    { title: copy.featureStockTitle, body: copy.featureStockBody },
    { title: copy.featureReportsTitle, body: copy.featureReportsBody },
    { title: copy.featureDashboardTitle, body: copy.featureDashboardBody },
    { title: copy.featureBranchesTitle, body: copy.featureBranchesBody },
    { title: copy.featureRolesTitle, body: copy.featureRolesBody },
    { title: copy.featureLanguagesTitle, body: copy.featureLanguagesBody },
  ];

  return (
    <section
      id={SECTION_IDS.features}
      aria-labelledby={`${SECTION_IDS.features}-judul`}
      className="landing-band"
    >
      <div className="landing-frame py-14 md:py-20">
        <h2 id={`${SECTION_IDS.features}-judul`} className="landing-h2">
          {copy.featuresTitle}
        </h2>
        <dl className="landing-feature-list mt-10 grid gap-x-10 md:grid-cols-2">
          {features.map((feature) => (
            <div key={feature.title} className="py-5">
              <dt className="text-lg font-semibold tracking-tight">{feature.title}</dt>
              <dd className="text-ink-muted mt-1">{feature.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

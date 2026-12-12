# Blueprint: Business Intelligence Dashboard

> Starting point for discovery, not a specification. Confirm or change every item for the actual product.

## What this application is for

A business has its figures spread over several reports and spreadsheets. Preparing the
periodic report takes hours, the numbers are hard to compare, and a decline or an anomaly is
noticed late. A dashboard puts agreed metrics in one place, comparable across periods,
categories and regions.

A RYDESON demo of this type must prove that every number has a stated definition, that each
chart answers a question a manager actually asks, and that a reader can move from a headline
figure to the rows behind it. A demo that only shows attractive charts proves nothing.

## Typical users and their jobs

| User                        | Context of use                                                 | Main jobs                                                              |
| --------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Owner or director           | Laptop or phone, a few minutes at the start of the day or week | See whether the business is on track; spot what changed                |
| Sales or operations manager | Desktop, weekly and monthly, 15–30 minutes                     | Compare regions, categories and periods; find the cause of a change    |
| Analyst or finance staff    | Desktop, regular reporting cycle                               | Produce the period report, export tables, check figures against source |
| Data administrator          | Desktop, occasional                                            | Maintain metric definitions and check data freshness                   |

## Primary journey

A manager finds out what changed and why.

1. Opens the overview; the period defaults to the current month to date against the previous
   period.
2. Reads the indicator row: each value with its change against the comparison period.
3. Notices one indicator that moved and looks at the trend chart for the pattern.
4. Narrows by region or category with the filters; all charts and figures follow.
5. Opens the report table for the same filters to see the rows behind the chart.
6. Exports the table, or shares the URL, which reproduces the same view.

Secondary journeys:

- The owner checks the overview on a phone and reads four figures and one trend.
- An analyst opens the metric dictionary to confirm how "net sales" is calculated.
- A manager compares two regions side by side for the same period.

## Core modules

| Module                                 | What it does                                                          | Must-have for a first version? |
| -------------------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| Overview                               | Indicator row and the main trend, comparison and composition charts   | yes                            |
| Global filters                         | Period, comparison period, category, region; state in the URL         | yes                            |
| Trend analysis                         | A metric over time at day, week or month grain                        | yes                            |
| Comparison                             | A metric across regions, categories or products                       | yes                            |
| Composition                            | Share of a total by category or channel                               | yes                            |
| Report tables                          | Sortable, paginated rows behind the charts with CSV export            | yes                            |
| Metric dictionary                      | Name, definition, formula, grain, source and caveats for every metric | yes                            |
| Data freshness                         | "Data up to" timestamp and a simulated-data label                     | yes                            |
| Sign-in and roles                      | Viewer and administrator; optional region restriction                 | later (confirm in discovery)   |
| Anomaly highlighting                   | Marks a day outside the expected range                                | later                          |
| Targets                                | Target lines and attainment                                           | later                          |
| Saved views, scheduled reports, alerts | Personalisation and delivery                                          | later                          |
| Data ingestion                         | Loading from real source systems                                      | later                          |

## Data model starting point

An analytical model, not an operational one. Use the `data-engineering` skill for facts,
dimensions and pipeline tables; the `database-design` skill covers only application tables.

| Entity                | Key fields                                                                                           | Notes                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `fact_sales`          | date key, branch, product, channel, quantity, gross amount, discount amount, net amount, cost amount | One row per order line or per day-branch-product; decide the grain first and write it down |
| `dim_date`            | date, week, month, quarter, year, day of week, holiday flag, holiday name                            | Drives every period filter and comparison                                                  |
| `dim_product`         | sku, name, category, subcategory                                                                     | —                                                                                          |
| `dim_branch`          | name, city, province, region, timezone                                                               | Region is a business grouping, not a province                                              |
| `dim_channel`         | name                                                                                                 | Store, online, reseller                                                                    |
| `daily_sales_summary` | date, branch, category, measures                                                                     | A summary table or materialised view once the queries are known                            |
| `metric_definitions`  | key, name, definition, formula, unit, grain, source                                                  | The dictionary; the UI reads from it                                                       |

Traps specific to this domain:

- **Grain.** Every wrong total comes from joining facts at different grains or counting orders
  from a line-level table. State the grain of each table in one sentence.
- **Additive and non-additive measures.** Revenue sums; averages, margins and ratios do not.
  Store numerators and denominators and compute the ratio after aggregation.
- **Money as integer rupiah** in the facts; format for display only (Rp 1,2 M, Rp 350 jt) and
  show the exact value on hover and in tables.
- **Business date and time zones.** A national business spans WIB, WITA and WIT. Assign each
  sale to the local business date of its branch at load time, not at query time.
- **Comparison periods.** "Previous period" for a partial month must compare the same number
  of days. Month-on-month ignores weekday mix; year-on-year ignores that Ramadan and Lebaran
  move about eleven days earlier each year. Keep holidays in `dim_date`.
- **Changing dimensions.** If a product moves category, decide whether history follows the old
  or the new category, and say so in the dictionary.
- **Missing days are zeros, not gaps.** A branch with no sales on a day still needs a point on
  the trend.

## Key screens

- **Overview** — is the business on track — a row of four to six figures with change against
  the comparison period, one wide trend chart, then comparison and composition side by side.
  Filter bar fixed at the top. Desktop first; on phone the figures and the trend only.
- **Trend detail** — how a metric moved — one large line chart with grain selector and a
  comparison series; the table of the same data beneath.
- **Comparison** — who is ahead and behind — horizontal bars sorted by value, or a small
  multiple per region; never a pie for more than a few parts.
- **Composition** — what the total is made of — stacked bars over time or a single sorted bar;
  table beside it.
- **Report table** — the rows — dense table with tabular figures, sortable columns, totals
  row, pagination, CSV export of the filtered set. Desktop.
- **Metric dictionary** — what each number means — definition list or table, linked from every
  chart title. Reading layout.
- **Empty and partial states** — a filter combination with no data explains itself and offers
  a way back; a failed chart does not blank the page.

## Recommended stack and why

This is a default. The actual choice is made in phase 3 and recorded in an ADR
(`docs/architecture/adr/`).

| Concern            | Default                                                                                       | Why                                                                                | Consider instead when                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Framework          | Next.js (App Router), TypeScript strict                                                       | Server-side queries, filters in the URL, shareable views                           | The dashboard is embedded in another app                                                                           |
| Database           | PostgreSQL                                                                                    | SQL aggregation, window functions, materialised views                              | A self-contained demo with a small dataset → SQLite; very large data → a columnar engine, with a named requirement |
| Queries            | SQL written directly for analytical queries, typed results validated with Zod                 | `docs/engineering/technology.md` exempts analytical workloads from the ORM default | Simple application tables → Drizzle                                                                                |
| Charts             | Apache ECharts                                                                                | Covers trend, comparison and composition with good interaction and large series    | Few simple charts in React → Recharts; bespoke visualisation → D3                                                  |
| Dataset generation | A deterministic seed script in TypeScript                                                     | One language, no extra runtime for a demo                                          | Real pipelines, scraping or heavier processing → Python (pandas or Polars) as a separate job                       |
| Export             | CSV generated on the server from the same query as the table                                  | Exported figures match the screen                                                  | Formatted workbooks are a named requirement                                                                        |
| Styling            | Tailwind CSS v4 with `@rydeson/design-tokens`, plus an app-level chart colour sequence        | Default; chart palette declared as app tokens                                      | —                                                                                                                  |
| Auth               | None for a public read-only demo; Auth.js or Better Auth when roles are in scope              | Do not add sign-in the demo does not need                                          | —                                                                                                                  |
| Tests              | Vitest for metric calculations against hand-computed fixtures; Playwright for filter-to-table | Wrong numbers are the main risk                                                    | —                                                                                                                  |

## Roles and permissions

| Role                           | Can                                                                     | Cannot                                                              |
| ------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Viewer                         | See all dashboards and tables for their permitted scope, filter, export | Edit definitions; see data outside their scope                      |
| Regional manager (if in scope) | Same as viewer, restricted to their region                              | See other regions' rows, including through export or URL parameters |
| Administrator                  | Edit the metric dictionary, manage users, trigger a data refresh        | Edit fact data through the UI                                       |

Demo account plan: by default the demo is read-only with no sign-in. If roles are in scope,
seed one viewer, one regional manager and one administrator with `example.com` addresses,
listed in the README and labelled on the login screen. Region restriction is enforced in the
query, not in the filter control.

## Demo data plan

- **Fictional business:** "Sembako Contoh Grup (Demo)", a distributor of daily household goods
  with twelve branches in four regions: Jawa Barat, Jawa Timur, Sumatera Utara and Sulawesi
  Selatan. This gives categories, regions and two time zones (WIB and WITA).
- **Volume:** 24–36 months of daily data ending yesterday relative to the seed run; about 200
  products in eight categories (beras, minyak goreng, gula, mi instan, minuman, perawatan
  rumah, and so on, with generic names); three channels. Several hundred thousand fact rows is
  enough to make aggregation real.
- **Deliberate patterns**, documented in the README so a presenter can find them:
  - seasonality: a rise before Lebaran and at year end, a dip in the week after Lebaran;
  - weekly rhythm: stronger at the start of the month and on weekends;
  - a trend: one region growing steadily, one flat;
  - an anomaly: one branch with a sharp two-week drop (a simulated supply problem);
  - a mix shift: one category gaining share while its margin falls;
  - a long tail: a few products carry most of the revenue.
- **Realism:** rupiah amounts at plausible levels (a branch selling tens of millions of rupiah
  a day; beras 5 kg around Rp 75.000), city and province names real, business and branch names
  fictional.
- **Labelling:** "Simulated dataset" beside the freshness stamp on every screen, in exports
  (a header line), and in the README.
- **Simulated:** the source systems, the refresh job (a button or schedule that regenerates
  the latest days), any alerts or email delivery.
- **Reset:** the dataset is read-only and generated from a fixed random seed, so regenerating
  it reproduces it; dates shift with the run date so the dashboard never looks stale.

## Design direction notes

Readers are unhurried but sceptical: they will act on these numbers, and one figure they
cannot reconcile ends their trust in all of them. That implies data first, text quiet, numbers
as the display type in tabular figures, chart titles that state the question answered, units
and periods always visible, and definitions one click away.

What makes this type look generic: a grid of boxed stat cards with icons and coloured
backgrounds, a donut for everything, a different colour per chart, dark "command centre"
styling, gauges, and decorative sparklines with no axis.

Staying on RYDESON tokens: white surface, hairlines, neutrals and type unchanged. Declare a
chart colour sequence as app-level tokens with contrast checked, use one hue for the primary
series and a neutral for the comparison series, and reserve a single accent for the anomaly or
selected item. Meaning never rests on colour alone: label series directly. Character comes
from the strict grid and the indicator row set as plain figures with labels.

## Risks and traps

- **Chart misreadings.** Truncated axes on bar charts, dual axes, pies with many slices,
  stacked areas read as lines, a cumulative chart mistaken for a daily one.
- **Numbers that disagree** between a card, a chart and a table because each has its own
  query. One definition, one query path per metric.
- **Unfair comparisons.** A partial period against a full one; periods with different weekday
  or holiday mixes shown as a plain percentage change.
- **Averages of averages** and ratios summed across rows.
- **Percentage change from a tiny base** shown as a headline.
- **Filter leaks.** A region-restricted user changing a URL parameter or exporting everything.
- **Slow queries** scanning the whole fact table for each chart; add summary tables for the
  measured queries only.
- **A dashboard with nothing to say** because the dataset is uniform noise. The planted
  patterns are a requirement, not decoration.
- **Too many charts.** Each one must name the question it answers or be removed.

## Scope for a first demonstrable version

In scope:

- Overview with four to six indicators and three chart types.
- Global filters for period, comparison, category and region, kept in the URL.
- One report table with sorting, pagination and CSV export.
- Metric dictionary linked from every chart.
- Simulated dataset with documented patterns; freshness and simulation labels.

Explicitly out of scope:

- Connections to real source systems; scheduled ingestion.
- Custom dashboard building, saved views, ad hoc query builder.
- Alerts, scheduled emails, PDF reports.
- Forecasting and AI-generated commentary.
- Row-level access by region, unless discovery promotes it.

## Questions to settle in discovery

1. Which business and which five or six metrics? Each needs a definition before any chart.
2. Who is the primary reader: the owner glancing on a phone or a manager analysing at a desk?
3. What are the three questions the overview must answer?
4. Is sign-in needed, and must any role be restricted to a region?
5. What is the reporting calendar: calendar months, weeks starting Monday, a fiscal year?
6. Which comparison is the default: previous period or the same period last year?
7. Is the dataset generated once, or does the demo simulate a daily refresh?
8. What must export contain: the visible table only, or the underlying rows?

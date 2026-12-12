import type { ReactNode } from 'react';
import { blockAmountSize } from './format';

const BLOCK_AMOUNT = { large: 'text-4xl', medium: 'text-3xl', small: 'text-2xl' } as const;

/** Without a navy block the figures share the whole twelve-column row evenly. */
const FIGURE_SPAN: Record<number, string> = {
  1: 'md:col-span-12',
  2: 'md:col-span-6',
  3: 'md:col-span-4',
  4: 'md:col-span-3',
  6: 'md:col-span-2',
};

/**
 * The office room's page frame (04-ui-plan.md, 11.2): the heading row with the page's one
 * primary action at its right, an optional scope line, and the content inside a 1280 px
 * measure.
 *
 * The content sits on one white sheet floating on the cool ground, which is how Etalase
 * separates a page's work from its chrome. A screen that builds its own set of cards —
 * Dasbor and Laporan, the two the design boards draw — passes `surface="bare"` and lays
 * them out itself.
 */
export function OfficePage({
  heading,
  action,
  note,
  subNav,
  scope,
  surface = 'sheet',
  children,
}: {
  heading: string;
  /** The page's primary action, where it has one. */
  action?: ReactNode;
  /** One line of context under the heading, such as "Berlaku untuk semua cabang." */
  note?: string;
  /** Sub-view links under the heading. */
  subNav?: ReactNode;
  /** The branch scope rail, on the screens whose query takes one branch or all. */
  scope?: ReactNode;
  /** `bare` leaves the content on the ground, for a screen that brings its own cards. */
  surface?: 'sheet' | 'bare';
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="pos-heading">{heading}</h1>
        {action}
      </div>
      {note ? <p className="text-ink-muted mt-1 text-sm">{note}</p> : null}
      {subNav}
      {scope}
      <div className={`mt-5 ${surface === 'sheet' ? 'pos-sheet p-4 md:px-5 md:py-6' : ''}`}>
        {children}
      </div>
    </div>
  );
}

/**
 * The counter room's page heading (04-ui-plan.md, 11.1): "{Layar} — Cabang {Nama}" on the
 * ground, deliberately large. It names the branch on every staff page, which is FR-1's
 * acceptance criterion discharged in one place, and it is the intended largest paint on
 * Kasir (plan 10.3).
 */
export function CounterHeading({
  screen,
  branchName,
  note,
  aside,
}: {
  screen: string;
  /** `null` before the owner has chosen a branch. */
  branchName: string | null;
  note?: ReactNode;
  /** A control that belongs beside the heading, such as "Ganti cabang". */
  aside?: ReactNode;
}) {
  return (
    <div className="shrink-0 px-4 pt-2 pb-2 md:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h1 className="pos-heading">
          {branchName === null ? screen : `${screen} — ${branchName}`}
        </h1>
        {aside}
      </div>
      {note ? <div className="mt-1 text-sm">{note}</div> : null}
    </div>
  );
}

export type Figure = { label: string; value: string };

/**
 * The answer a screen opens on: the one headline figure on the navy block, and beside it the
 * figures that qualify it, each on its own tile (design board `Dasbor-B`). Never an icon,
 * never a sparkline — the number is the thing.
 */
export function FigureBand({
  block,
  figures,
  beneath,
}: {
  block?: { label: string; amount: string };
  figures: Figure[];
  /** One line under the band, such as the count of sales excluded because they were voided. */
  beneath?: ReactNode;
}) {
  /*
   * Every `dt`/`dd` pair is its own `div` child of the `dl`, which is the only grouping HTML
   * allows; the two-row arrangement beside the block is grid placement, not a wrapper.
   */
  const figureSpan = block ? 'md:col-span-3' : (FIGURE_SPAN[figures.length] ?? 'md:col-span-3');
  return (
    <>
      <dl className="grid gap-3 sm:grid-cols-2 md:grid-cols-12">
        {block ? (
          <div
            className={`bg-block text-on-block rounded-sheet shadow-block p-5 sm:col-span-2 md:col-span-6 md:p-7 ${
              figures.length > 2 ? 'md:row-span-2' : ''
            }`}
          >
            <dt className="text-block-label tracking-label text-xs font-bold uppercase">
              {block.label}
            </dt>
            <dd
              className={`pos-num mt-1 leading-tight ${BLOCK_AMOUNT[blockAmountSize(block.amount)]}`}
            >
              {block.amount}
            </dd>
          </div>
        ) : null}
        {figures.map((figure) => (
          <div
            key={figure.label}
            className={`pos-tile flex flex-col justify-center px-4 py-4 ${figureSpan}`}
          >
            <dt className="pos-label">{figure.label}</dt>
            <dd className="pos-num mt-1 text-2xl">{figure.value}</dd>
          </div>
        ))}
      </dl>
      {beneath ? <div className="text-ink-muted mt-3 text-sm">{beneath}</div> : null}
    </>
  );
}

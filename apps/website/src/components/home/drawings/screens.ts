import { button, chip, textWidth, tick } from './prims';
import type { ChipTone, Prim } from './prims';

/**
 * The example screens of the redesign, as lists of primitives (see `prims.ts`). Geometry follows
 * the artboards "Stack", "Console" and "UseCases"; every word comes from the i18n dictionaries.
 * These are drawings of example systems with fictional data, never screens of a real product:
 * a real product is shown with its screenshot.
 */

// ── Website: the order page of a fictional coffee shop ───────────────────────────────────────

export interface WebsiteCopy {
  brand: string;
  nav: readonly string[];
  order: string;
  headline: readonly string[];
  sub: readonly string[];
  menu: string;
}

export interface WebsitePhotos {
  hero: string;
  products: readonly { name: string; price: string; src: string }[];
}

export function websiteScreen(copy: WebsiteCopy, photos: WebsitePhotos): Prim[] {
  const prims: Prim[] = [
    { k: 'rect', x: 0, y: 0, w: 1120, h: 640, fill: 'panel' },
    { k: 'text', x: 48, y: 48, size: 21, weight: 600, text: copy.brand },
  ];
  let x = 620;
  for (const item of copy.nav) {
    prims.push({ k: 'text', x, y: 47, size: 16, weight: 500, tone: 'muted', text: item });
    x += textWidth(item, 16) + 40;
  }
  prims.push(...button(930, 22, 142, 42, copy.order));
  copy.headline.forEach((line, i) =>
    prims.push({ k: 'text', x: 48, y: 176 + i * 66, size: 60, weight: 600, text: line }),
  );
  copy.sub.forEach((line, i) =>
    prims.push({ k: 'text', x: 48, y: 290 + i * 26, size: 18, tone: 'muted', text: line }),
  );
  prims.push(...button(48, 346, 150, 48, copy.menu));
  prims.push({ k: 'img', x: 600, y: 88, w: 472, h: 320, src: photos.hero });
  photos.products.slice(0, 4).forEach((product, i) => {
    const px = 48 + i * 262;
    prims.push(
      { k: 'img', x: px, y: 440, w: 238, h: 130, src: product.src },
      { k: 'text', x: px, y: 598, size: 17, weight: 600, text: product.name },
      {
        k: 'text',
        x: px + 238,
        y: 598,
        size: 16,
        weight: 500,
        tone: 'muted',
        anchor: 'end',
        text: product.price,
      },
    );
  });
  return prims;
}

/** The same page recomposed for a 480 × 400 box (the top layer of the hero stack). */
export function websiteScreenCompact(copy: WebsiteCopy, photos: WebsitePhotos): Prim[] {
  return [
    { k: 'rect', x: 0, y: 0, w: 480, h: 400, fill: 'panel' },
    { k: 'text', x: 24, y: 42, size: 21, weight: 600, text: copy.brand },
    {
      k: 'text',
      x: 456,
      y: 41,
      size: 17,
      weight: 500,
      tone: 'muted',
      anchor: 'end',
      text: copy.nav[0] ?? '',
    },
    ...copy.headline.map((line, i): Prim => ({
      k: 'text',
      x: 24,
      y: 112 + i * 50,
      size: 44,
      weight: 600,
      text: line,
    })),
    ...button(24, 186, 154, 46, copy.menu, 17),
    { k: 'img', x: 24, y: 256, w: 432, h: 144, src: photos.hero },
  ];
}

// ── Web application: sidebar, a table with statuses, and a detail panel ─────────────────────

export interface AppRow {
  cells: readonly string[];
  status: string;
  tone: ChipTone;
}

export interface AppCopy {
  brand: string;
  nav: readonly string[];
  title: string;
  action: string;
  search: string;
  columns: readonly string[];
  rows: readonly AppRow[];
  detail: {
    title: string;
    sub: string;
    checks: readonly string[];
    activityLabel: string;
    activity: readonly { title: string; when: string }[];
    action: string;
  };
}

/** Left edge of each table column; the last column holds the status chip. */
export type AppColumns = readonly [number, number, number, number];

export function appScreen(copy: AppCopy, columns: AppColumns = [222, 330, 520, 656]): Prim[] {
  const prims: Prim[] = [
    { k: 'rect', x: 0, y: 0, w: 1120, h: 640, fill: 'panel' },
    { k: 'rect', x: 0, y: 0, w: 190, h: 640, fill: 'ground' },
    { k: 'rect', x: 190, y: 0, w: 1, h: 640, fill: 'line' },
    { k: 'rect', x: 22, y: 24, w: 28, h: 28, rx: 4, fill: 'blue' },
    { k: 'text', x: 62, y: 45, size: 16, weight: 600, text: copy.brand },
    { k: 'rect', x: 12, y: 80, w: 166, h: 38, rx: 4, fill: 'area' },
  ];
  copy.nav.forEach((item, i) =>
    prims.push({
      k: 'text',
      x: 28,
      y: 105 + i * 46,
      size: 16,
      weight: i === 0 ? 600 : 500,
      tone: i === 0 ? 'accentSoft' : 'muted',
      text: item,
    }),
  );
  prims.push(
    { k: 'text', x: 222, y: 60, size: 28, weight: 600, text: copy.title },
    ...button(638, 30, 150, 44, copy.action),
    { k: 'rect', x: 222, y: 92, w: 566, h: 40, rx: 4, fill: 'panel', stroke: 'line' },
    { k: 'text', x: 238, y: 118, size: 15, tone: 'muted', text: copy.search },
  );
  copy.columns.forEach((label, i) =>
    prims.push({
      k: 'text',
      x: columns[i] ?? 0,
      y: 172,
      size: 14,
      weight: 600,
      tone: 'muted',
      text: label,
    }),
  );
  copy.rows.slice(0, 6).forEach((row, r) => {
    const y = 228 + r * 68;
    prims.push({ k: 'rect', x: 222, y: y - 38, w: 566, h: 1, fill: 'line' });
    row.cells.forEach((cell, c) =>
      prims.push({
        k: 'text',
        x: columns[c] ?? 0,
        y,
        size: 16,
        weight: c === 0 ? 600 : 400,
        text: cell,
      }),
    );
    prims.push(...chip(columns[3], y, row.status, row.tone));
  });

  const d = copy.detail;
  prims.push(
    { k: 'rect', x: 820, y: 0, w: 1, h: 640, fill: 'line' },
    { k: 'text', x: 848, y: 60, size: 21, weight: 600, text: d.title },
    { k: 'text', x: 848, y: 88, size: 16, tone: 'muted', text: d.sub },
    { k: 'rect', x: 848, y: 112, w: 244, h: 1, fill: 'line' },
  );
  d.checks.forEach((item, i) =>
    prims.push(tick(850, 150 + i * 40), {
      k: 'text',
      x: 876,
      y: 155 + i * 40,
      size: 16,
      weight: 500,
      text: item,
    }),
  );
  prims.push({
    k: 'text',
    x: 848,
    y: 262,
    size: 15,
    weight: 600,
    tone: 'muted',
    text: d.activityLabel,
  });
  d.activity.forEach((item, i) => {
    const y = 292 + i * 52;
    prims.push({ k: 'circle', cx: 854, cy: y, r: 4, fill: i === 0 ? 'blue' : 'lineStrong' });
    if (i < d.activity.length - 1) {
      prims.push({ k: 'rect', x: 853.5, y: y + 8, w: 1, h: 38, fill: 'line' });
    }
    prims.push(
      { k: 'text', x: 876, y: y + 5, size: 15, weight: 500, text: item.title },
      { k: 'text', x: 876, y: y + 25, size: 14, tone: 'muted', text: item.when },
    );
  });
  prims.push(...button(848, 560, 244, 48, d.action));
  return prims;
}

// ── Dashboard: four figures, a daily line and sales by branch ────────────────────────────────

export interface DashboardCopy {
  title: string;
  range: string;
  figures: readonly { label: string; value: string; before: string }[];
  chart: string;
  axis: readonly string[];
  branchesTitle: string;
  branches: readonly { name: string; value: string }[];
}

/** Share of the top branch, for the bar lengths. Fixed shape, so the drawing never changes. */
const branchShares = [1, 0.82, 0.64, 0.47];

const dayLine =
  'M56 518 L84 501 L112 508 L141 490 L169 473 L197 493 L225 482 L253 462 L282 468 L310 445 L338 455 L366 437 L394 448 L423 417 L451 406 L479 423 L507 398 L535 378 L564 391 L592 364 L620 370 L648 347 L676 357 L705 325';

export function dashboardScreen(copy: DashboardCopy): Prim[] {
  const prims: Prim[] = [
    { k: 'rect', x: 0, y: 0, w: 1120, h: 640, fill: 'ground' },
    { k: 'text', x: 36, y: 56, size: 28, weight: 600, text: copy.title },
    { k: 'rect', x: 910, y: 26, w: 174, h: 42, rx: 4, fill: 'panel', stroke: 'line' },
    {
      k: 'text',
      x: 997,
      y: 53,
      size: 16,
      weight: 500,
      anchor: 'middle',
      text: copy.range,
    },
  ];
  copy.figures.slice(0, 4).forEach((figure, i) => {
    const x = 36 + i * 266;
    prims.push(
      { k: 'rect', x, y: 92, w: 250, h: 126, rx: 8, fill: 'panel', stroke: 'line' },
      { k: 'text', x: x + 20, y: 124, size: 16, weight: 500, tone: 'muted', text: figure.label },
      { k: 'text', x: x + 20, y: 166, size: 32, weight: 600, text: figure.value },
      { k: 'text', x: x + 20, y: 196, size: 14, tone: 'muted', text: figure.before },
    );
  });
  prims.push(
    { k: 'rect', x: 36, y: 236, w: 690, h: 376, rx: 8, fill: 'panel', stroke: 'line' },
    { k: 'text', x: 56, y: 270, size: 17, weight: 600, text: copy.chart },
  );
  for (let i = 0; i < 5; i++) {
    prims.push({ k: 'rect', x: 56, y: 310 + i * 66, w: 650, h: 1, fill: 'line' });
  }
  prims.push(
    { k: 'path', d: `${dayLine} L706 574 L56 574Z`, fill: 'area', wire: 'outline' },
    { k: 'path', d: dayLine, stroke: 'accent', sw: 3, wire: 'soft' },
  );
  const axisX = [56, 272, 488, 704];
  copy.axis.slice(0, 4).forEach((label, i) =>
    prims.push({
      k: 'text',
      x: axisX[i] ?? 0,
      y: 600,
      size: 14,
      tone: 'muted',
      anchor: i === 3 ? 'end' : 'start',
      text: label,
    }),
  );
  prims.push(
    { k: 'rect', x: 742, y: 236, w: 342, h: 376, rx: 8, fill: 'panel', stroke: 'line' },
    { k: 'text', x: 762, y: 270, size: 17, weight: 600, text: copy.branchesTitle },
  );
  copy.branches.slice(0, 4).forEach((branch, i) => {
    const y = 316 + i * 72;
    prims.push(
      { k: 'text', x: 762, y, size: 16, weight: 500, text: branch.name },
      { k: 'text', x: 1064, y, size: 16, weight: 600, anchor: 'end', text: branch.value },
      { k: 'rect', x: 762, y: y + 14, w: 302, h: 10, rx: 2, fill: 'track', wire: 'rule' },
      {
        k: 'rect',
        x: 762,
        y: y + 14,
        w: Math.round(302 * (branchShares[i] ?? 0.4)),
        h: 10,
        rx: 2,
        fill: i === 0 ? 'blue' : 'blueSoft',
        wire: 'rule',
      },
    );
  });
  return prims;
}

const compactLine =
  'M40 345 L57 337 L75 340 L92 331 L110 322 L127 332 L144 326 L162 316 L179 319 L197 308 L214 313 L231 303 L249 309 L266 293 L284 288 L301 296 L318 283 L336 273 L353 280 L371 266 L388 269 L405 257 L423 262 L440 246';

/** Two figures and the daily line, for a 480 × 400 box (the bottom layer of the hero stack). */
export function dashboardScreenCompact(copy: DashboardCopy): Prim[] {
  const prims: Prim[] = [
    { k: 'rect', x: 0, y: 0, w: 480, h: 400, fill: 'ground' },
    { k: 'text', x: 24, y: 46, size: 26, weight: 600, text: copy.title },
  ];
  copy.figures.slice(0, 2).forEach((figure, i) => {
    const x = 24 + i * 222;
    prims.push(
      { k: 'rect', x, y: 66, w: 210, h: 112, rx: 8, fill: 'panel', stroke: 'line' },
      { k: 'text', x: x + 16, y: 95, size: 17, weight: 500, tone: 'muted', text: figure.label },
      { k: 'text', x: x + 16, y: 132, size: 30, weight: 600, text: figure.value },
      { k: 'text', x: x + 16, y: 160, size: 15, tone: 'muted', text: figure.before },
    );
  });
  prims.push(
    { k: 'rect', x: 24, y: 190, w: 432, h: 196, rx: 8, fill: 'panel', stroke: 'line' },
    { k: 'text', x: 40, y: 220, size: 17, weight: 600, text: copy.chart },
    { k: 'path', d: `${compactLine} L440 374 L40 374Z`, fill: 'area', wire: 'outline' },
    { k: 'path', d: compactLine, stroke: 'accent', sw: 3, wire: 'soft' },
  );
  return prims;
}

// ── Automation: a workflow from trigger to three actions ─────────────────────────────────────

export interface FlowCopy {
  title: string;
  status: string;
  steps: readonly { kind: string; title: string; note: string }[];
  runs: {
    title: string;
    items: readonly string[];
    length: string;
    status: string;
  };
}

const flowBoxes = [
  { x: 36, y: 264, w: 250 },
  { x: 356, y: 264, w: 250 },
  { x: 694, y: 128, w: 390 },
  { x: 694, y: 264, w: 390 },
  { x: 694, y: 400, w: 390 },
];

export function flowScreen(copy: FlowCopy, withRuns = true): Prim[] {
  const prims: Prim[] = [
    { k: 'rect', x: 0, y: 0, w: 1120, h: 640, fill: 'ground' },
    { k: 'text', x: 36, y: 56, size: 28, weight: 600, text: copy.title },
    { k: 'rect', x: 984, y: 26, w: 100, h: 42, rx: 4, fill: 'successBg' },
    {
      k: 'text',
      x: 1034,
      y: 53,
      size: 16,
      weight: 600,
      tone: 'success',
      anchor: 'middle',
      text: copy.status,
    },
    {
      k: 'path',
      d: 'M286 316H356M606 316H650M650 180V452M650 180H694M650 316H694M650 452H694',
      stroke: 'blueSoft',
      sw: 2.5,
      flow: true,
      wire: 'keep',
    },
  ];
  copy.steps.slice(0, 5).forEach((step, i) => {
    const box = flowBoxes[i];
    if (!box) return;
    prims.push(
      {
        k: 'rect',
        x: box.x,
        y: box.y,
        w: box.w,
        h: 104,
        rx: 8,
        fill: 'panel',
        stroke: i === 0 ? 'accent' : 'lineStrong',
        sw: i === 0 ? 2 : 1,
      },
      {
        k: 'text',
        x: box.x + 20,
        y: box.y + 32,
        size: 14,
        weight: 600,
        tone: 'link',
        text: step.kind,
      },
      { k: 'text', x: box.x + 20, y: box.y + 58, size: 18, weight: 600, text: step.title },
      { k: 'text', x: box.x + 20, y: box.y + 82, size: 14.5, tone: 'muted', text: step.note },
    );
  });
  if (withRuns) {
    prims.push(
      { k: 'rect', x: 36, y: 420, w: 570, h: 184, rx: 8, fill: 'panel', stroke: 'line' },
      { k: 'text', x: 56, y: 454, size: 17, weight: 600, text: copy.runs.title },
      { k: 'rect', x: 56, y: 474, w: 530, h: 1, fill: 'line' },
    );
    copy.runs.items.slice(0, 3).forEach((item, i) => {
      const y = 501 + i * 42;
      prims.push(
        { k: 'text', x: 56, y, size: 15, weight: 500, text: item },
        { k: 'text', x: 250, y, size: 15, tone: 'muted', text: copy.runs.length },
        ...chip(486, y, copy.runs.status, 'success'),
      );
      if (i < 2) prims.push({ k: 'rect', x: 56, y: y + 15, w: 530, h: 1, fill: 'line' });
    });
  }
  return prims;
}

// ── Roadmap: what to do first, and what can wait ─────────────────────────────────────────────

export interface RoadmapCopy {
  title: string;
  sub: string;
  months: readonly string[];
  rows: readonly { title: string; note: string; tag: string }[];
}

const roadmapBars = [
  { x: 320, w: 197, fill: 'blue' },
  { x: 486, w: 248, fill: 'blueSoft' },
  { x: 653, w: 210, fill: 'blueSoft' },
  { x: 781, w: 197, fill: 'line' },
  { x: 947, w: 133, fill: 'line' },
] as const;

export function roadmapScreen(copy: RoadmapCopy): Prim[] {
  const prims: Prim[] = [
    { k: 'rect', x: 0, y: 0, w: 1120, h: 640, fill: 'panel' },
    { k: 'text', x: 36, y: 56, size: 28, weight: 600, text: copy.title },
    { k: 'text', x: 36, y: 86, size: 17, tone: 'muted', text: copy.sub },
  ];
  copy.months.slice(0, 6).forEach((month, i) => {
    const x = 316 + i * 128;
    prims.push(
      { k: 'text', x: x + 14, y: 130, size: 15, weight: 600, tone: 'muted', text: month },
      { k: 'rect', x, y: 146, w: 1, h: 470, fill: 'line' },
    );
  });
  prims.push({ k: 'rect', x: 36, y: 154, w: 1048, h: 1, fill: 'line' });
  copy.rows.slice(0, 5).forEach((row, i) => {
    const top = 154 + i * 88;
    const bar = roadmapBars[i];
    if (!bar) return;
    prims.push(
      { k: 'text', x: 36, y: top + 42, size: 18, weight: 600, text: row.title },
      { k: 'text', x: 36, y: top + 66, size: 15, tone: 'muted', text: row.note },
      { k: 'rect', x: bar.x, y: top + 24, w: bar.w, h: 44, rx: 4, fill: bar.fill },
      {
        k: 'text',
        x: bar.x + 18,
        y: top + 52,
        size: 16,
        weight: 600,
        tone: bar.fill === 'blue' ? 'white' : 'ink',
        text: row.tag,
      },
      { k: 'rect', x: 36, y: top + 88, w: 1048, h: 1, fill: 'line' },
    );
  });
  return prims;
}

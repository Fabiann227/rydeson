/**
 * Primitives for the drawings of example screens (home page and the use-case block).
 *
 * Each drawing is built once as a list of primitives in a 1120 × 640 (or 480 × 400) box and
 * rendered by `Prims.astro` in one of two modes: the finished screen, or its wireframe. The
 * wireframe is derived, not drawn twice: text becomes a bar of roughly the same length, filled
 * shapes become dashed outlines, photographs become crossed boxes, hairlines stay hairlines.
 * That keeps "Wireframe" and "Result" in the build console the same layout by construction.
 *
 * Colours are named by role (`tone`, `fill`) and mapped to design tokens in `Prims.astro`.
 */

/** Text colours inside a drawn screen. */
export type Tone =
  'ink' | 'muted' | 'quiet' | 'white' | 'accentSoft' | 'link' | 'success' | 'warning';

/** Surface colours inside a drawn screen. */
export type Fill =
  | 'ground'
  | 'panel'
  | 'line'
  | 'track'
  | 'area'
  | 'blue'
  | 'blueSoft'
  | 'accent'
  | 'lineStrong'
  | 'successBg'
  | 'warningBg';

/** How a shape is drawn in the wireframe: a dashed outline (default), a hairline, or not at all. */
export type WireAs = 'outline' | 'rule' | 'hide' | 'soft' | 'keep';

export type Prim =
  | {
      k: 'text';
      x: number;
      y: number;
      size: number;
      weight?: 400 | 500 | 600;
      tone?: Tone;
      anchor?: 'start' | 'middle' | 'end';
      text: string;
    }
  | {
      k: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
      rx?: number;
      fill?: Fill;
      stroke?: Fill;
      sw?: number;
      wire?: WireAs;
    }
  | { k: 'img'; x: number; y: number; w: number; h: number; src: string }
  | {
      k: 'path';
      d: string;
      fill?: Fill;
      stroke?: Fill;
      sw?: number;
      /** Draws the line with the flowing dash of the design. */
      flow?: boolean;
      wire?: WireAs;
    }
  | { k: 'circle'; cx: number; cy: number; r: number; fill: Fill };

/** Width of a line of text, close enough to size a wireframe bar or a chip. */
export function textWidth(text: string, size: number): number {
  return Math.round(text.length * size * 0.5);
}

/** A status chip: tinted box and coloured label, sized to the label. */
export type ChipTone = 'success' | 'blue' | 'warning' | 'neutral';

const chipColours: Record<ChipTone, { fill: Fill; tone: Tone }> = {
  success: { fill: 'successBg', tone: 'success' },
  blue: { fill: 'area', tone: 'accentSoft' },
  warning: { fill: 'warningBg', tone: 'warning' },
  neutral: { fill: 'track', tone: 'quiet' },
};

export function chip(x: number, y: number, label: string, tone: ChipTone): Prim[] {
  const { fill, tone: text } = chipColours[tone];
  return [
    { k: 'rect', x, y: y - 17, w: Math.round(label.length * 7.6 + 22), h: 25, rx: 4, fill },
    { k: 'text', x: x + 11, y, size: 14, weight: 600, tone: text, text: label },
  ];
}

/** A filled button with a centred label. */
export function button(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  size = 16,
): Prim[] {
  return [
    { k: 'rect', x, y, w, h, rx: 4, fill: 'blue' },
    {
      k: 'text',
      x: x + w / 2,
      y: y + h / 2 + size * 0.35,
      size,
      weight: 600,
      tone: 'white',
      anchor: 'middle',
      text: label,
    },
  ];
}

/** A tick mark, as in the design's checklists. */
export function tick(x: number, y: number): Prim {
  return { k: 'path', d: `M${x} ${y}l5 5 9-10`, stroke: 'accent', sw: 2.5, wire: 'soft' };
}

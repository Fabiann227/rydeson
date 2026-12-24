/**
 * The foundation's background pattern (Claude Design canvas "RYDESON website redesign"): right
 * triangles cut at the 45° angle of the logo's fold, on a 30 px grid, thickest towards the
 * right edge and faded out downwards by `.landing-pattern`. Two quiet tones and a few cells in
 * the pulse tone; it does not move, so there is nothing to pause.
 *
 * Generated from a fixed seed, so the server and every visitor draw the same picture and the
 * markup is stable between renders. Decorative: `aria-hidden`, no text, no pointer events.
 */

const WIDTH = 1440;
const HEIGHT = 480;
const CELL = 30;
const LEG = 28;

/** A small deterministic generator (mulberry32), so the pattern never depends on `Math.random`. */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

type Tones = { one: string; two: string; pulse: string };

function buildTones(): Tones {
  const random = generator(45);
  const tones: Tones = { one: '', two: '', pulse: '' };
  for (let y = 0; y < HEIGHT; y += CELL) {
    for (let x = 0; x < WIDTH; x += CELL) {
      // Density rises over the right three-eighths of the width, and falls with depth.
      const across = Math.max(0, (x - WIDTH * 0.62) / (WIDTH * 0.38));
      const down = 1 - (y / HEIGHT) * 0.5;
      if (random() > across * across * down * 0.85) {
        continue;
      }
      // Two halves of the cell, either side of the 45° diagonal.
      const path =
        random() < 0.5
          ? `M${x + LEG + 1} ${y + LEG + 1}h-${LEG}l${LEG} -${LEG}z`
          : `M${x + 1} ${y + 1}h${LEG}l-${LEG} ${LEG}z`;
      const pick = random();
      if (pick < 0.035) {
        tones.pulse += path;
      } else if (pick < 0.54) {
        tones.one += path;
      } else {
        tones.two += path;
      }
    }
  }
  return tones;
}

const TONES = buildTones();

export function LandingPattern({ flipped = false }: { flipped?: boolean }) {
  return (
    <div aria-hidden="true" className={`landing-pattern ${flipped ? 'is-flipped' : ''}`}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMaxYMin slice">
        <path className="tone-1" d={TONES.one} />
        <path className="tone-2" d={TONES.two} />
        <path className="tone-pulse" d={TONES.pulse} />
      </svg>
    </div>
  );
}

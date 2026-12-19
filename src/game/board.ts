/**
 * Dartboard geometry and a throw model.
 *
 * Sizes are the regulation board in millimetres. A throw lands at the aimed
 * point plus a normal error on each axis; the error (sigma) sets the skill.
 */

/** Numbers clockwise from the top. */
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export const R = {
  bull: 6.35,
  outerBull: 15.9,
  trebleIn: 99,
  trebleOut: 107,
  doubleIn: 162,
  doubleOut: 170,
};

/** Where a dart landed. n is 0 off the board, 25 for both bulls. */
export interface Hit {
  n: number;
  mult: 0 | 1 | 2 | 3;
  value: number;
  label: string;
}

export const MISS: Hit = { n: 0, mult: 0, value: 0, label: 'Mis' };

export function hitAt(x: number, y: number): Hit {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return { n: 25, mult: 2, value: 50, label: 'BULL' };
  if (r <= R.outerBull) return { n: 25, mult: 1, value: 25, label: '25' };
  if (r > R.doubleOut) return MISS;
  // Angle clockwise from straight up, in degrees.
  const deg = ((Math.atan2(x, y) * 180) / Math.PI + 360 + 9) % 360;
  const n = ORDER[Math.floor(deg / 18) % 20];
  if (r >= R.doubleIn) return { n, mult: 2, value: 2 * n, label: `D${n}` };
  if (r >= R.trebleIn && r <= R.trebleOut) return { n, mult: 3, value: 3 * n, label: `T${n}` };
  return { n, mult: 1, value: n, label: String(n) };
}

/** The point to aim at for a label such as "T20", "D16", "19", "25" or "BULL". */
export function aimPoint(label: string): { x: number; y: number } {
  if (label === 'BULL') return { x: 0, y: 0 };
  if (label === '25') return { x: 0, y: (R.bull + R.outerBull) / 2 };
  const kind = label[0] === 'T' || label[0] === 'D' ? label[0] : 'S';
  const n = parseInt(kind === 'S' ? label : label.slice(1), 10);
  const r =
    kind === 'T'
      ? (R.trebleIn + R.trebleOut) / 2
      : kind === 'D'
        ? (R.doubleIn + R.doubleOut) / 2
        : (R.trebleOut + R.doubleIn) / 2;
  const a = (ORDER.indexOf(n) * 18 * Math.PI) / 180;
  return { x: r * Math.sin(a), y: r * Math.cos(a) };
}

export type Rng = () => number;

/** Standard normal sample (Box-Muller). */
function normal(rng: Rng): number {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
}

/** Where a dart thrown at `label` lands, in millimetres from the centre (y up). */
export function throwPoint(label: string, sigma: number, rng: Rng = Math.random): { x: number; y: number } {
  const p = aimPoint(label);
  return { x: p.x + normal(rng) * sigma, y: p.y + normal(rng) * sigma };
}

export function throwAt(label: string, sigma: number, rng: Rng = Math.random): Hit {
  const p = throwPoint(label, sigma, rng);
  return hitAt(p.x, p.y);
}

/** Small seeded generator for tests and calibration. */
export function seeded(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A repeatable random source for one throw of one match. The same match and move number always give the
 * same darts, so undoing a visit and entering it again does not hand the bot a fresh roll.
 */
export function rngFor(key: string, move: number): Rng {
  let h = 2166136261;
  for (const ch of `${key}#${move}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return seeded(h);
}

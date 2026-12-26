/** Getting better over time: the owner's number per week or month, and the goal they set themselves. */

export interface Goal {
  /** The number to reach: a three-dart average, or marks per round in Cricket. */
  value: number;
  /** Where they stood when they set it: the start of the bar. */
  from: number;
}

/** A goal per game; Cricket counts in marks per round. */
export type Goals = Partial<Record<'x01' | 'cricket', Goal>>;

export type Step = 'week' | 'month';

export interface Bucket {
  /** Weeks or months since the first one shown, so a gap in playing is a gap in the chart. */
  pos: number;
  /** The first day. */
  start: Date;
  value: number;
  matches: number;
}

/** As many weeks or months as fit a phone and still show a line. */
export const MAX_BUCKETS = 12;

/** The matches a goal is measured over: enough to even out one good night. */
export const FORM = 10;

const DAY = 24 * 3600 * 1000;

function startOf(at: number, step: Step): Date {
  const d = new Date(at);
  return step === 'month'
    ? new Date(d.getFullYear(), d.getMonth(), 1)
    : // Weeks start on Monday.
      new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
}

/** Whole steps between two starts; rounded, as a week with the clock change is an hour off. */
const between = (a: Date, b: Date, step: Step) =>
  step === 'month'
    ? (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()
    : Math.round((b.getTime() - a.getTime()) / (7 * DAY));

/** One number per week or month that was played in, oldest first, up to the last one played. */
export function perStep<T>(rows: T[], at: (r: T) => number, valueOf: (rows: T[]) => number | null, step: Step): Bucket[] {
  const groups = new Map<number, T[]>();
  for (const r of rows) {
    const k = startOf(at(r), step).getTime();
    const g = groups.get(k);
    if (g) g.push(r);
    else groups.set(k, [r]);
  }
  const all = [...groups].sort((a, b) => a[0] - b[0]).map(([k, g]) => ({ start: new Date(k), g }));
  if (!all.length) return [];
  const last = all[all.length - 1].start;
  const recent = all.filter((x) => between(x.start, last, step) < MAX_BUCKETS);
  return recent.flatMap(({ start, g }) => {
    const value = valueOf(g);
    return value === null ? [] : [{ pos: between(recent[0].start, start, step), start, value, matches: g.length }];
  });
}

/** How far along, from 0 at the start to 1 at the goal. */
export function reached(goal: Goal, now: number): number {
  if (now >= goal.value) return 1;
  if (goal.value <= goal.from) return 0;
  return Math.min(1, Math.max(0, (now - goal.from) / (goal.value - goal.from)));
}

export function cleanGoals(x: unknown): Goals {
  const out: Goals = {};
  if (!x || typeof x !== 'object') return out;
  for (const k of ['x01', 'cricket'] as const) {
    const g = (x as Goals)[k];
    if (g && Number.isFinite(g.value) && g.value > 0 && Number.isFinite(g.from)) out[k] = { value: g.value, from: g.from };
  }
  return out;
}

/** How a number went over time, as points for a line: per match over a short time, per week or month over a long one. */
import { shortDate } from '../store/match';
import { perStep, type Step } from '../store/progress';
import type { Point } from './components/AvgChart';

export type By = 'match' | Step;

/** With fewer weeks or months than this a line per match says more. */
const ENOUGH = 3;
/** As many matches as a phone can show apart from each other. */
const MATCHES = 20;

const monthYear = new Intl.DateTimeFormat('nl-NL', { month: 'short', year: 'numeric' });
const count = (n: number) => `${n} ${n === 1 ? 'wedstrijd' : 'wedstrijden'}`;

/** What one point stands for; only over the whole history do weeks and months make sense. */
export function stepFor<T>(rows: T[], at: (r: T) => number, whole: boolean): By {
  if (!whole) return 'match';
  const played = (step: Step) => perStep(rows, at, () => 0, step).length;
  return played('month') >= ENOUGH ? 'month' : played('week') >= ENOUGH ? 'week' : 'match';
}

/** The points of the line, oldest first, from rows that are newest first. */
export function pointsOf<T>(rows: T[], at: (r: T) => number, valueOf: (rows: T[]) => number | null, by: By): Point[] {
  if (by === 'match')
    return rows
      .flatMap((r) => {
        const value = valueOf([r]);
        return value === null ? [] : [{ value, label: shortDate(at(r)) }];
      })
      .slice(0, MATCHES)
      .reverse()
      .map((p, i) => ({ ...p, id: String(i), pos: i }));
  return perStep(rows, at, valueOf, by).map((b) => {
    const label = by === 'month' ? monthYear.format(b.start) : shortDate(b.start.getTime());
    return {
      id: String(b.pos),
      pos: b.pos,
      value: b.value,
      label,
      note: `${by === 'week' ? 'week van ' : ''}${label} · ${count(b.matches)}`,
    };
  });
}

export interface Trend {
  text: string;
  /** Better than it was. */
  up: boolean;
  /** What it is compared with. */
  than?: string;
}

/** "+2,3" from one number to another; nothing when either is missing. */
export function diff(
  now: number | null,
  then: number | null | undefined,
  { digits = 1, unit = '', less = false }: { digits?: number; unit?: string; less?: boolean } = {},
): Trend | null {
  if (now === null || then === null || then === undefined) return null;
  // The difference of the numbers as shown would be off by the rounding, so round once, at the end.
  const d = Number((now - then).toFixed(digits));
  const size = Math.abs(d).toFixed(digits).replace('.', ',');
  return { text: `${d > 0 ? '+' : d < 0 ? '−' : ''}${size}${unit}`, up: less ? d < 0 : d > 0 };
}

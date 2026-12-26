import { describe, expect, it } from 'vitest';
import { cleanGoals, perStep, reached } from './progress';
import { normalizePrefs } from './storage';

const row = (y: number, m: number, d: number, v: number, h = 12) => ({ at: new Date(y, m - 1, d, h).getTime(), v });
type Row = ReturnType<typeof row>;
const mean = (rows: Row[]) => (rows.length ? rows.reduce((n, r) => n + r.v, 0) / rows.length : null);
const per = (rows: Row[], step: 'week' | 'month') => perStep(rows, (r) => r.at, mean, step);

describe('progress per month', () => {
  it('takes the matches of a month together, oldest first, and leaves a gap for a month without', () => {
    const b = per([row(2026, 12, 1, 60), row(2026, 10, 31, 50, 23), row(2026, 10, 1, 40, 0)], 'month');
    expect(b.map((x) => [x.pos, x.value, x.matches])).toEqual([
      [0, 45, 2],
      [2, 60, 1],
    ]);
  });

  it('goes over the year and shows the last twelve', () => {
    const rows = Array.from({ length: 15 }, (_, i) => row(2025, 10 + i, 5, i));
    const b = per(rows, 'month');
    expect(b.map((x) => x.value)).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(b[11].pos).toBe(11);
    expect(b[11].start.getFullYear()).toBe(2026);
  });
});

it('starts a week on Monday, also when the clock changes', () => {
  // Sunday 25 October 2026 closes the week of the 19th.
  const b = per([row(2026, 10, 25, 40), row(2026, 10, 26, 50, 0), row(2026, 10, 19, 20), row(2026, 11, 2, 60)], 'week');
  expect(b.map((x) => [x.start.getDate(), x.pos, x.value])).toEqual([
    [19, 0, 30],
    [26, 1, 50],
    [2, 2, 60],
  ]);
});

it('shows nothing for no matches', () => {
  expect(per([], 'month')).toEqual([]);
});

describe('a goal', () => {
  it('fills from where it was set to the goal, never outside', () => {
    const g = { value: 50, from: 40 };
    expect([30, 40, 45, 50, 60].map((n) => reached(g, n))).toEqual([0, 0, 0.5, 1, 1]);
  });

  it('comes whole out of a back-up, or not at all', () => {
    expect(cleanGoals({ x01: { value: 50, from: 41.2 }, cricket: { value: 'veel' } })).toEqual({
      x01: { value: 50, from: 41.2 },
    });
    expect(normalizePrefs({}).goals).toEqual({});
  });
});

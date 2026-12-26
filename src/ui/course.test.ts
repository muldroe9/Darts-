import { describe, expect, it } from 'vitest';
import { diff, pointsOf, stepFor } from './course';

const row = (month: number, day: number, v: number | null) => ({ at: new Date(2026, month - 1, day, 12).getTime(), v });
type Row = ReturnType<typeof row>;
const at = (r: Row) => r.at;
const mean = (rows: Row[]) => {
  const v = rows.flatMap((r) => (r.v === null ? [] : [r.v]));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

describe('the course of a number', () => {
  // Newest first, as the history is.
  const rows = [row(5, 20, 60), row(5, 2, 50), row(4, 10, 52), row(3, 3, 40)];

  it('goes per month over a long time, per match over a short one', () => {
    expect(stepFor(rows, at, true)).toBe('month');
    expect(stepFor(rows.slice(0, 2), at, true)).toBe('match');
    expect(stepFor(rows, at, false)).toBe('match');
    expect(pointsOf(rows, at, mean, 'month').map((p) => p.value)).toEqual([40, 52, 55]);
    expect(pointsOf(rows, at, mean, 'match').map((p) => p.value)).toEqual([40, 52, 50, 60]);
  });

  it('leaves out a match that says nothing', () => {
    const points = pointsOf([rows[0], row(5, 10, null), rows[1]], at, mean, 'match');
    expect(points.map((p) => [p.pos, p.value])).toEqual([
      [0, 50],
      [1, 60],
    ]);
  });
});

it('tells better from worse, also where fewer is better', () => {
  expect(diff(52.31, 50)).toEqual({ text: '+2,3', up: true });
  expect(diff(18.2, 19, { less: true })).toEqual({ text: '−0,8', up: true });
  expect(diff(50, 50.04)).toEqual({ text: '0,0', up: false });
  expect(diff(50, null)).toBeNull();
});

import { describe, expect, it } from 'vitest';
import { againstSelf, better, figures, legsOf, ranking } from './result';
import type { Match } from './storage';

let id = 0;
const DAY = 864e5;
const make = (mode: string, players: string[], config: object, at: number, rest: object) =>
  ({
    id: `m${id++}`,
    mode,
    players,
    bots: players.map(() => null),
    config,
    startedAt: at * DAY,
    finishedAt: at * DAY,
    ...rest,
  }) as unknown as Match;

const X = { start: 301, inRule: 'straight', outRule: 'double', legsToWin: 1, setsToWin: 1 };
/** Rick takes 301 out in seven darts: 180, 81, 40. */
const x01 = (players: string[], other: number) =>
  make('x01', players, X, 1, {
    turns: [
      { player: 0, score: 180, darts: 3 },
      { player: 1, score: other, darts: 3 },
      { player: 0, score: 81, darts: 3 },
      { player: 1, score: other, darts: 3 },
      { player: 0, score: 40, darts: 1, dbl: 1 },
    ],
  });

const shanghai = (hits: number, at: number, rounds = 7, more: object = {}) =>
  make('shanghai', ['Rick'], { rounds }, at, {
    events: Array.from({ length: rounds * 3 }, (_, k) => ({ kind: 'dart', mult: k % 3 === 0 && k / 3 < hits ? 1 : 0 })),
    ...more,
  });

describe('figures of a match', () => {
  it('tells who did better, and says nothing about a dash against a dash', () => {
    const { rows } = figures(x01(['Rick', 'Sanne'], 60));
    const row = (l: string) => rows.find((r) => r.label === l)!;
    expect(row('3-darts gem.').values).toEqual(['129,00', '60,00']);
    expect(better(row('3-darts gem.'), 0, 1)).toBe(0);
    expect(better(row('3-darts gem.'), 1, 0)).toBe(1);
    // Fewer darts is better, and a leg beats no leg.
    expect(row('Beste leg').values).toEqual(['7', '–']);
    expect(better(row('Beste leg'), 0, 1)).toBe(0);
    expect(better(row('140–179'), 0, 1)).toBeNull();
    // 121 left was a chance too.
    expect(row('Uitgooi').sub?.[0]).toBe('1 van 2');
  });

  it('fewer is better where it says so', () => {
    const f = { label: 'x', values: ['15', '21'], n: [15, 21], low: true };
    expect(better(f, 0, 1)).toBe(0);
    expect(better({ ...f, low: false }, 0, 1)).toBe(1);
  });

  it('counts the darts of the winner per leg', () => {
    expect(legsOf(x01(['Rick', 'Sanne'], 60))).toEqual([{ player: 0, took: 7 }]);
  });
});

describe('ranking', () => {
  it('puts the winner first and gives the same score the same place', () => {
    const m = make('x01', ['Bas', 'Rick', 'Sanne'], X, 1, {
      turns: [
        [0, 60],
        [1, 180],
        [2, 60],
        [0, 60],
        [1, 81],
        [2, 60],
        [0, 60],
        [1, 40],
      ].map(([player, score]) => ({ player, score, darts: 3 })),
    });
    expect(ranking(m).map((p) => [p.player, p.place])).toEqual([
      [1, 1],
      [0, 2],
      [2, 2],
    ]);
  });
});

describe('against yourself', () => {
  it('needs two games before it, with the same settings and played to the end', () => {
    const m = shanghai(4, 9);
    expect(againstSelf([shanghai(2, 1), m], m, 'Rick')).toBeNull();
    expect(againstSelf([shanghai(2, 1), shanghai(3, 2, 20), m], m, 'Rick')).toBeNull();
    expect(againstSelf([shanghai(2, 1), shanghai(3, 2, 7, { stopped: true }), m], m, 'Rick')).toBeNull();
    expect(againstSelf([shanghai(2, 1), shanghai(3, 2), m], m, 'Rick')).toMatchObject({ record: true, low: false });
  });

  it('looks back only, so an old game keeps its own story', () => {
    const m = shanghai(4, 3);
    const s = againstSelf([shanghai(2, 1), shanghai(3, 2), m, shanghai(7, 4)], m, 'Rick')!;
    // Hits on 1, 2, 3 ... count their own number: 3, 6 and 10 points.
    expect(s).toMatchObject({ now: 10, average: 4.5, best: 6, record: true });
  });

  it('is no record when it only equals the best', () => {
    const m = shanghai(3, 9);
    expect(againstSelf([shanghai(2, 1), shanghai(3, 2), m], m, 'Rick')).toMatchObject({ now: 6, best: 6, record: false });
  });

  it('fewer darts is the record round the clock', () => {
    const clock = (miss: number, at: number) =>
      make('clock', ['Rick'], { hit: 'single', jumps: false, bull: true }, at, {
        events: Array.from({ length: 21 }, () => [
          ...Array(miss).fill({ kind: 'dart', mult: 0 }),
          { kind: 'dart', mult: 1 },
        ]).flat(),
      });
    const m = clock(0, 9);
    expect(againstSelf([clock(1, 1), clock(2, 2), m], m, 'Rick')).toMatchObject({ now: 21, best: 42, record: true, low: true });
  });
});

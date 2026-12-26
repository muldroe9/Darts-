import { describe, expect, it } from 'vitest';
import type { CricketEvent } from '../game/cricket';
import type { X01Turn } from '../game/x01';
import { createMatch, headline, soloResult, winnerOf } from './match';
import { cricketTotals, gameTotals, knownNames, myCricket, myX01, x01Totals } from './me';
import { DEFAULT_PREFS, type Match, type X01Match } from './storage';

const cfg = { ...DEFAULT_PREFS.x01, start: 301, legsToWin: 1 };
const t = (player: number, score: number, darts = 3): X01Turn => ({ player, score, darts });
const x01 = (players: string[], turns: X01Turn[], start = 301, at = 1): X01Match => ({
  ...(createMatch('x01', players, { ...cfg, start }) as X01Match),
  turns,
  startedAt: at,
  finishedAt: at,
});

describe('headline', () => {
  it("puts the winner's score first, whoever threw first", () => {
    const m = x01(['Rick', 'Sanne'], [t(0, 60), t(1, 180), t(0, 60), t(1, 121)]);
    expect(winnerOf(m)).toBe(1);
    expect(headline(m)).toBe('1–0');
  });

  it('names the unit with three or more', () => {
    const m = x01(['Rick', 'Sanne', 'Bas'], [t(0, 180), t(1, 60), t(2, 60), t(0, 121)]);
    expect(headline(m)).toBe('1 leg');
  });

  it('shows the average alone, not the legs', () => {
    const m = x01(['Rick'], [t(0, 180), t(0, 121)]);
    expect(headline(m)).toBe('150,50 3-darts gem.');
    expect(soloResult(m)).toEqual({ value: '150,50', unit: '3-darts gemiddelde' });
  });
});

describe('totals from different start scores', () => {
  const s301 = x01(['Rick'], [t(0, 180), t(0, 121)], 301, 1);
  const s501 = (at: number) => x01(['Rick'], [t(0, 180), t(0, 180), t(0, 60), t(0, 41), t(0, 40, 2)], 501, at);

  it('takes the best leg from the start score won most, not from a shorter game', () => {
    const all = x01Totals(myX01([s301, s501(2), s501(3)], 'Rick'));
    expect(all).toMatchObject({ bestLeg: 14, dartsPerLeg: 14, legStart: 501 });
  });

  it('names no start score when there is only one', () => {
    expect(x01Totals(myX01([s301], 'Rick'))).toMatchObject({ bestLeg: 6, legStart: null });
  });

  it('keeps the match in which a record was set first', () => {
    const rows = myX01([s501(3), s501(2), s301], 'Rick');
    const { recordIn } = x01Totals(rows);
    expect(recordIn.leg).toBe(rows[1].match);
    expect(recordIn.finish).toBe(rows[2].match);
    expect(recordIn.average).toBe(rows[2].match);
  });

  it('counts every visit on a finish, taken out or not', () => {
    // 301: 121 left after 180, missed once, then 61 left and out. No finish: the 301 it started on.
    const m = x01(['Rick'], [t(0, 180), t(0, 60), t(0, 61)]);
    const all = x01Totals(myX01([m], 'Rick'));
    expect([...all.tries]).toEqual([
      [121, 1],
      [61, 1],
    ]);
    expect([...all.finishes]).toEqual([[61, 1]]);
  });

  it('counts the real darts in the first nine', () => {
    // 301 in six darts, then 420 with the first nine of a 501.
    expect(x01Totals(myX01([s301, s501(2)], 'Rick')).firstNine).toBeCloseTo(((301 + 420) / 15) * 3, 6);
  });
});

it('keeps Rond de klok on doubles apart from the plain one', () => {
  const clock = (hit: 'single' | 'double') =>
    ({
      ...createMatch('clock', ['Rick'], { ...DEFAULT_PREFS.clock, hit }),
      events: [{ kind: 'dart', target: 1, mult: 2 }],
      stopped: true,
      finishedAt: 1,
    }) as Match;
  expect(gameTotals([clock('single'), clock('double'), clock('double')], 'Rick').map((g) => [g.variant, g.played])).toEqual([
    [undefined, 1],
    ['double', 2],
  ]);
});

it('offers names typed before, without the filler ones', () => {
  expect(knownNames([x01(['Rick', 'Speler 2'], []), x01(['rick', 'Sanne'], [])])).toEqual(['Rick', 'Sanne']);
});

describe('Cricket visits and records', () => {
  const dart = (target: 20 | 19 | 18 | 17 | 16 | 15 | 25 | 0, mult: 1 | 2 | 3 = 1): CricketEvent => ({
    kind: 'dart',
    target,
    mult,
  });
  const miss = [dart(0), dart(0), dart(0)];
  // Nine marks, nine marks, then the bull with a double and a single: three rounds.
  const quick = [
    ...[dart(20, 3), dart(19, 3), dart(18, 3)],
    ...miss,
    ...[dart(17, 3), dart(16, 3), dart(15, 3)],
    ...miss,
    ...[dart(25, 2), dart(25)],
  ];
  const cricket = (events: CricketEvent[], at: number, stopped = false) =>
    ({
      ...createMatch('cricket', ['Rick', 'Sanne'], DEFAULT_PREFS.cricket),
      events,
      startedAt: at,
      finishedAt: at,
      stopped,
    }) as Match;
  const one = { ...DEFAULT_PREFS.cricket, legsToWin: 1 };
  const won = (at: number) => ({ ...cricket(quick, at), config: one }) as Match;

  it('counts them by marks, with the best leg in rounds', () => {
    const t = cricketTotals(myCricket([won(2), won(1)], 'Rick'));
    expect(t).toMatchObject({ rounds: 6, bands: [2, 0, 0, 4], topVisit: 9, bestLeg: 3, marks: 42, wins: 2 });
    // The first time it was done.
    expect([t.topVisitIn?.startedAt, t.bestLegIn?.startedAt]).toEqual([1, 1]);
  });

  it('gives the loser no best leg', () => {
    expect(cricketTotals(myCricket([won(1)], 'Sanne'))).toMatchObject({
      rounds: 2,
      bands: [0, 0, 0, 0],
      topVisit: 0,
      bestLeg: null,
    });
  });

  it('counts the visit that was cut off by stopping', () => {
    const m = cricket([dart(20, 3), dart(20, 2)], 1, true);
    expect(cricketTotals(myCricket([m], 'Rick'))).toMatchObject({ rounds: 1, bands: [0, 1, 0, 0], topVisit: 5, bestLeg: null });
  });
});

describe('results of a training or party game', () => {
  const shanghai = (rounds: 7 | 10, hits: number, at: number) =>
    ({
      ...createMatch('shanghai', ['Rick'], { rounds }),
      // One single at the number of the round for the first rounds, then misses.
      events: Array.from({ length: rounds }, (_, i) => [
        { kind: 'dart', mult: i < hits ? 1 : 0 },
        { kind: 'dart', mult: 0 },
        { kind: 'dart', mult: 0 },
      ]).flat(),
      startedAt: at,
      finishedAt: at,
    }) as Match;

  it('compares only games with the same settings, those played most', () => {
    const [g] = gameTotals([shanghai(10, 10, 4), shanghai(7, 2, 3), shanghai(7, 3, 2), shanghai(7, 3, 1)], 'Rick');
    expect(g).toMatchObject({ played: 4, setup: '7 rondes', mixed: true, best: 6, average: 5 });
    expect(g.results.map((r) => r.value)).toEqual([3, 6, 6]);
    expect(g.bestIn?.startedAt).toBe(1);
  });

  it('says nothing about settings when they were all the same', () => {
    expect(gameTotals([shanghai(7, 2, 1)], 'Rick')[0]).toMatchObject({ mixed: false, best: 3 });
  });
});

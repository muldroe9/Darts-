import { describe, expect, it } from 'vitest';
import type { X01Turn } from '../game/x01';
import { createMatch, headline, soloResult, winnerOf } from './match';
import { gameTotals, knownNames, myX01, x01Totals } from './me';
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
    expect(headline(m)).toBe('150,50 gem.');
    expect(soloResult(m)).toEqual({ value: '150,50', unit: 'gemiddelde' });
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

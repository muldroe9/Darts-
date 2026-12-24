import { describe, expect, it } from 'vitest';
import { replayX01, type X01Turn } from '../game/x01';
import { isMatch, toCsv } from './backup';
import { createMatch, headline, replay, resumeMatch, stopMatch, winnerOf } from './match';
import { botRecords, friendRecords, gameTotals, myCricket, totals, x01Totals, myX01, cricketTotals } from './me';
import { bestsBefore, legRecord, newRecords } from './records';
import { DEFAULT_PREFS, type Match, type X01Match } from './storage';

const cfg = { ...DEFAULT_PREFS.x01, start: 301, legsToWin: 1 };
const t = (player: number, score: number, darts = 3): X01Turn => ({ player, score, darts });

function x01(players: string[], turns: X01Turn[], at: number, over: Partial<typeof cfg> = {}): X01Match {
  return { ...(createMatch('x01', players, { ...cfg, ...over }) as X01Match), turns, startedAt: at, finishedAt: at };
}
/** The first player takes out 121 in six darts, after the second threw 60. */
const winFirst = (a: string, b: string, at: number) => x01([a, b], [t(0, 180), t(1, 60), t(0, 121)], at);
/** Alone: 301 with a finish of the given score, in the darts of the last visit plus three per visit before. */
const solo = (scores: number[], at: number, over = {}) =>
  x01(
    ['Rick'],
    scores.map((s) => t(0, s)),
    at,
    over,
  );

describe('a stopped match', () => {
  const going = { ...x01(['Rick', 'Sanne'], [t(0, 180), t(1, 60)], 1), finishedAt: undefined } as Match;
  const kept = stopMatch(going);

  it('counts for the averages, not as won, lost or best match', () => {
    expect(winnerOf(kept)).toBeNull();
    const tt = totals([kept], 'Rick');
    expect(tt).toMatchObject({ matches: 0, wins: 0, s180: 1, average: 180, bestAverage: null });
    expect(x01Totals(myX01([kept], 'Rick'))).toMatchObject({ matches: 0, wins: 0, s180: 1, bestAverage: null });
    expect(friendRecords([kept], 'Rick')).toEqual([]);
    expect(botRecords([kept], 'Rick').records.size).toBe(0);
  });

  it('can be played on just as it was', () => {
    expect(resumeMatch(kept)).toEqual({ ...going, finishedAt: undefined });
    expect('stopped' in resumeMatch(kept)).toBe(false);
  });

  it('gets through a back-up and says so in the export', () => {
    expect(isMatch(JSON.parse(JSON.stringify(kept)))).toBe(true);
    expect(toCsv([kept], 'Rick').split('\r\n')[1]).toContain(';gestopt;');
    expect(headline(kept)).toBe('0–0');
  });

  it('keeps half a game out of the best and average of a training', () => {
    const m = { ...createMatch('bobs27', ['Rick'], DEFAULT_PREFS.bobs27), visits: [3, 3] } as Match;
    expect(gameTotals([stopMatch(m)], 'Rick')[0]).toMatchObject({ best: null, average: null, hits: 6, darts: 6 });
  });

  it('counts darts of a Cricket visit stopped halfway as a round', () => {
    const m = {
      ...createMatch('cricket', ['Rick', 'Sanne'], DEFAULT_PREFS.cricket),
      events: [{ kind: 'dart', target: 20, mult: 3 }],
    } as Match;
    expect(cricketTotals(myCricket([stopMatch(m)], 'Rick'))).toMatchObject({ mpr: 3, bestMpr: null, matches: 0 });
  });
});

describe('the record against friends', () => {
  it('adds up matches between two people, whatever the capitals or the seat', () => {
    const history = [
      winFirst('Rick', 'Sanne', 4),
      winFirst('sanne ', 'Rick', 3),
      winFirst('Rick', 'Sanne', 2),
      winFirst('Rick', 'Pieter', 1),
    ];
    const r = friendRecords(history, 'rick');
    expect(r.map(({ name, won, lost }) => ({ name, won, lost }))).toEqual([
      { name: 'Sanne', won: 2, lost: 1 },
      { name: 'Pieter', won: 1, lost: 0 },
    ]);
    // Rick: 301 in 6, 301 in 6 and 60 in 3 darts.
    expect(r[0].mine).toBeCloseTo(((301 + 301 + 60) / 15) * 3);
    expect(r[0].theirs).toBeCloseTo(((60 + 60 + 301) / 12) * 3);
  });

  it('leaves out groups, bots and matches without the owner', () => {
    const three = x01(['Rick', 'Sanne', 'Bas'], [t(0, 180), t(1, 60), t(2, 60), t(0, 121)], 1);
    const bot = { ...winFirst('Rick', 'Bot', 2), bots: [null, 3] } as Match;
    expect(friendRecords([three, bot, winFirst('Bas', 'Sanne', 3)], 'Rick')).toEqual([]);
  });
});

describe('personal records', () => {
  // Finish 41 in 12 darts, three times.
  const base = [1, 2, 3].map((at) => solo([100, 100, 60, 41], at));

  it('needs three matches of the same game first', () => {
    const now = solo([180, 121], 9);
    expect(newRecords(base.slice(1), now, 'Rick')).toEqual([]);
    expect(newRecords([...base.slice(1), solo([180, 180, 100, 41], 3, { start: 501 })], now, 'Rick')).toEqual([]);
    expect(newRecords([now, ...base], now, 'Rick').map((r) => [r.kind, Math.round(r.value), Math.round(r.was)])).toEqual([
      ['finish', 121, 41],
      ['leg', 6, 12],
      ['average', 151, 75],
    ]);
  });

  it('looks only at what came before, and equal is no record', () => {
    expect(newRecords([solo([180, 121], 9), ...base], base[2], 'Rick')).toEqual([]);
    const better = solo([180, 121], 8);
    expect(newRecords([better, ...base], solo([180, 121], 9), 'Rick')).toEqual([]);
  });

  it('says so on the board, once per best', () => {
    const b = bestsBefore(base, { ...solo([], 9), finishedAt: undefined }, 'Rick');
    expect(legRecord(b, 0, [{ finish: 121, darts: 12 }])).toBe('121 uit, je hoogste finish');
    expect(legRecord(b, 0, [{ finish: 20, darts: 9 }])).toBe('Leg in 9 pijlen, je beste');
    expect(legRecord(b, 0, [{ finish: 121, darts: 6 }])).toContain('hoogste finish en je beste leg');
    expect(
      legRecord(b, 0, [
        { finish: 121, darts: 6 },
        { finish: 100, darts: 9 },
      ]),
    ).toBeNull();
    expect(legRecord(b, 1, [{ finish: 121, darts: 6 }])).toBeNull();
    expect(legRecord(null, 0, [{ finish: 121, darts: 6 }])).toBeNull();
  });
});

describe('who starts a set', () => {
  // Legs of 40 in one dart: 3–1 in the first set, four legs.
  const sets = { ...cfg, start: 40, legsToWin: 3, setsToWin: 2 };
  const turns = [t(0, 40, 1), t(1, 0), t(0, 40, 1), t(0, 0), t(1, 40, 1), t(1, 0), t(0, 40, 1)];

  it('takes turns, also after an even number of legs', () => {
    const m = { ...createMatch('x01', ['Rick', 'Sanne'], sets), turns } as X01Match;
    const s = replay(m);
    expect(s.sets).toEqual([1, 0]);
    expect(s.set).toBe(2);
    expect(s.current).toBe(1);
  });

  it('leaves matches from before as they were played', () => {
    expect(replayX01(sets, 2, turns).current).toBe(0);
  });
});

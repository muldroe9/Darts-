import { describe, expect, it } from 'vitest';
import { botName, PERSONAS, tier } from '../game/bot';
import { createMatch } from './match';
import { botRecords } from './me';
import { DEFAULT_PREFS, type Match, type X01Match } from './storage';

/** A 301 leg won outright by whoever is first or second. */
function played(level: number, winner: 0 | 1, t: number): Match {
  const m = createMatch('x01', ['Jasper', botName(level)], { ...DEFAULT_PREFS.x01, start: 301, legsToWin: 1 }, [
    null,
    level,
  ]) as X01Match;
  const turns =
    winner === 0
      ? [
          { player: 0, score: 180, darts: 3 },
          { player: 1, score: 60, darts: 3 },
          { player: 0, score: 121, darts: 3 },
        ]
      : [
          { player: 0, score: 60, darts: 3 },
          { player: 1, score: 180, darts: 3 },
          { player: 0, score: 60, darts: 3 },
          { player: 1, score: 121, darts: 3 },
        ];
  return { ...m, turns, startedAt: t, finishedAt: t };
}

describe('bot personas', () => {
  it('has ten, the last four top players', () => {
    expect(PERSONAS).toHaveLength(10);
    expect(PERSONAS.map((p) => p.top)).toEqual([false, false, false, false, false, false, true, true, true, true]);
    expect(tier(1)).toBe('club');
    expect(tier(7)).toBe('top');
    expect(tier(10)).toBe('boss');
    // Real players get no invented words.
    expect(PERSONAS.filter((p) => p.top).every((p) => !p.on180 && !p.onWin)).toBe(true);
  });

  it('plays under the name the owner gave', () => {
    expect(botName(10)).toBe('Phil Taylor');
    expect(botName(10, { 10: 'Ome Henk' })).toBe('Ome Henk');
    expect(botName(10, { 10: '   ' })).toBe('Phil Taylor');
  });

  it('keeps score per level and the highest step beaten', () => {
    const history = [played(3, 0, 1), played(3, 1, 2), played(5, 0, 3), played(6, 1, 4)];
    const { records, top } = botRecords(history, 'Jasper');
    expect(top).toBe(5);
    expect(records.get(3)).toEqual({ won: 1, lost: 1 });
    expect(records.get(6)).toEqual({ won: 0, lost: 1 });
  });
});

describe('who is the owner in a match', () => {
  it('goes by name, else only a lone person', async () => {
    const { myIndex } = await import('./me');
    const m = (players: string[], bots: (number | null)[]) =>
      ({ id: 'x', mode: 'x01', players, bots, startedAt: 0, config: {}, turns: [] }) as never;
    // A group without the owner's name: nobody is "you", whoever won the bull-off and sits first.
    expect(myIndex(m(['Joris', 'Sanne'], [null, null]), '')).toBeNull();
    expect(myIndex(m(['Joris', 'Sanne'], [null, null]), 'Sanne')).toBe(1);
    // Alone, or alone against bots: that person.
    expect(myIndex(m(['Henk', 'Mr. 26'], [null, 1]), '')).toBe(0);
    expect(myIndex(m(['Mr. 26', 'Henk'], [1, null]), '')).toBe(1);
  });
});

describe('playing alone', () => {
  it('counts for the averages, not for won and lost', async () => {
    const { myX01, totals, x01Totals } = await import('./me');
    const alone = createMatch('x01', ['Jasper'], { ...DEFAULT_PREFS.x01, start: 301, legsToWin: 1 }) as X01Match;
    const solo: Match = {
      ...alone,
      turns: [
        { player: 0, score: 180, darts: 3 },
        { player: 0, score: 121, darts: 3 },
      ],
      finishedAt: 2,
    };
    const history = [solo, played(1, 1, 1)];
    expect(totals(history, 'Jasper')).toMatchObject({ matches: 1, wins: 0, highestFinish: 121 });
    expect(x01Totals(myX01(history, 'Jasper'))).toMatchObject({ matches: 1, wins: 0, bestLeg: 6 });
  });
});

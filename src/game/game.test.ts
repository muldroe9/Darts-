import { describe, expect, it } from 'vitest';
import { checkoutRoute, isPossibleScore, minDartsToFinish } from './checkout';
import { replayCricket, type CricketEvent } from './cricket';
import { x01Stats } from './stats';
import { checkTurn, replayX01, type X01Config, type X01Turn } from './x01';

const route = (n: number, rule: 'double' | 'master' | 'single' = 'double') =>
  checkoutRoute(n, rule)
    ?.map((d) => d.label)
    .join(' ') ?? null;

describe('checkout routes', () => {
  it('finds the classic finishes', () => {
    expect(route(170)).toBe('T20 T20 BULL');
    expect(route(100)).toBe('T20 D20');
    expect(route(81)).toBe('T19 D12');
    expect(route(60)).toBe('20 D20');
    expect(route(40)).toBe('D20');
    expect(route(50)).toBe('BULL');
    expect(route(3)).toBe('1 D1');
  });

  it('knows the bogey numbers', () => {
    for (const n of [159, 162, 163, 165, 166, 168, 169]) expect(route(n)).toBeNull();
    expect(route(171)).toBeNull();
    expect(route(1)).toBeNull();
  });

  it('lets master out finish on a treble', () => {
    expect(route(180, 'master')).toBe('T20 T20 T20');
    expect(route(57, 'master')).toBe('T19');
  });

  it('counts the fewest darts needed', () => {
    expect(minDartsToFinish(40)).toBe(1);
    expect(minDartsToFinish(81)).toBe(2);
    expect(minDartsToFinish(170)).toBe(3);
    expect(minDartsToFinish(169)).toBeNull();
  });

  it('rejects scores no three darts can make', () => {
    expect(isPossibleScore(180)).toBe(true);
    expect(isPossibleScore(179)).toBe(false);
    expect(isPossibleScore(181)).toBe(false);
  });
});

const base: X01Config = { start: 501, inRule: 'straight', outRule: 'double', legsToWin: 2, setsToWin: 1 };
const t = (player: number, score: number, darts = 3): X01Turn => ({ player, score, darts });

describe('X01', () => {
  it('subtracts scores and passes the turn', () => {
    const s = replayX01(base, 2, [t(0, 100), t(1, 60)]);
    expect(s.remaining).toEqual([401, 441]);
    expect(s.current).toBe(0);
  });

  it('busts below zero, on one and on a finish that is not a double', () => {
    const go = (rem: number, score: number, rule: X01Config['outRule'] = 'double') => {
      const s = replayX01({ ...base, start: rem, outRule: rule }, 2, [t(0, score)]);
      return { rem: s.remaining[0], bust: s.history[0].bust };
    };
    expect(go(40, 41)).toEqual({ rem: 40, bust: true });
    expect(go(40, 39)).toEqual({ rem: 40, bust: true });
    expect(go(169, 169)).toEqual({ rem: 169, bust: true });
    expect(go(40, 39, 'single')).toEqual({ rem: 1, bust: false });
  });

  it('wins legs, rotates the starter and ends the match', () => {
    const cfg = { ...base, start: 101 };
    const s = replayX01(cfg, 2, [t(0, 61), t(1, 60), t(0, 40, 1), t(1, 101, 2), t(0, 1), t(1, 0)]);
    expect(s.legWinners).toEqual([0, 1]);
    expect(s.leg).toBe(2);
    expect(s.current).toBe(0); // third leg: player 0 starts again
    const won = replayX01(cfg, 2, [t(0, 61), t(1, 60), t(0, 40, 1), t(1, 1), t(0, 101, 2)]);
    expect(won.winner).toBe(0);
  });

  it('plays sets', () => {
    const cfg = { ...base, start: 40, legsToWin: 1, setsToWin: 2 };
    const s = replayX01(cfg, 2, [t(0, 40, 1)]);
    expect(s.sets).toEqual([1, 0]);
    expect(s.set).toBe(2);
    expect(s.winner).toBeNull();
  });

  it('needs a double to start with double in', () => {
    const cfg: X01Config = { ...base, inRule: 'double' };
    const s = replayX01(cfg, 2, [t(0, 0), t(1, 60), t(0, 45)]);
    expect(s.remaining).toEqual([456, 441]);
  });

  it('checks a score before it is entered', () => {
    const s = replayX01({ ...base, start: 81 }, 2, []);
    expect(checkTurn(base, s, 179)).toEqual({ ok: false, reason: '179 kan niet met drie pijlen.' });
    expect(checkTurn(base, s, 81)).toEqual({ ok: true, finishes: true, bust: false, minDarts: 2 });
    expect(checkTurn(base, s, 80)).toMatchObject({ bust: true });
  });

  it('computes averages and finishing stats', () => {
    const cfg = { ...base, start: 301, legsToWin: 1 };
    const s = replayX01(cfg, 2, [t(0, 180), t(1, 60), t(0, 81), t(1, 60), t(0, 40, 2)]);
    const st = x01Stats(s.history, 0, 'double');
    expect(st.average).toBeCloseTo((301 / 8) * 3);
    expect(st.s180).toBe(1);
    expect(st.highestFinish).toBe(40);
    expect(st.checkoutHits).toBe(1);
    expect(st.checkoutChances).toBe(2); // 121 and 40
    expect(st.bestLeg).toBe(8);
  });
});

const dart = (target: 0 | 15 | 16 | 17 | 18 | 19 | 20 | 25, mult: 1 | 2 | 3 = 1): CricketEvent => ({
  kind: 'dart',
  target,
  mult,
});

describe('Cricket', () => {
  it('marks, closes and scores on open numbers', () => {
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, [dart(20, 3), dart(20, 2), dart(0)]);
    expect(s.marks[0][0]).toBe(3);
    expect(s.points[0]).toBe(40);
    expect(s.current).toBe(1);
  });

  it('does not score on a number everyone has closed', () => {
    const ev = [dart(20, 3), { kind: 'end' } as CricketEvent, dart(20, 3), dart(20, 3)];
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, ev);
    expect(s.points).toEqual([0, 0]);
  });

  it('gives points to opponents in cut-throat', () => {
    const s = replayCricket({ variant: 'cutthroat', legsToWin: 1 }, 2, [dart(19, 3), dart(19, 1)]);
    expect(s.points).toEqual([0, 19]);
  });

  it('wins when everything is closed with the most points', () => {
    const targets = [20, 19, 18, 17, 16, 15] as const;
    // Every visit of player 0 is T<n>, miss, miss; player 1 misses three times.
    const ev: CricketEvent[] = [];
    for (const n of targets) ev.push(dart(n, 3), dart(0), dart(0), dart(0), dart(0), dart(0));
    ev.push(dart(25, 2), dart(25, 1));
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, ev);
    expect(s.winner).toBe(0);
  });
});

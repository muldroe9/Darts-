import { describe, expect, it } from 'vitest';
import { bestAndWorst, doubleTotals, pctOf, type DoubleStat } from './doubles';
import { createMatch, stopMatch } from './match';
import { DEFAULT_PREFS, type Match } from './storage';

const bobs = (players: string[], visits: number[]) =>
  ({ ...createMatch('bobs27', players, DEFAULT_PREFS.bobs27), visits }) as Match;
const clock = (hit: 'single' | 'double', mults: (0 | 1 | 2)[]) =>
  ({
    ...createMatch('clock', ['Rick'], { ...DEFAULT_PREFS.clock, hit }),
    events: mults.map((mult) => ({ kind: 'dart', mult })),
  }) as Match;
const at = (d: DoubleStat[], label: string) => {
  const { darts, hits } = d.find((x) => x.label === label)!;
  return [hits, darts];
};

describe('the darts per double', () => {
  it("adds up Bob's 27 and Rond de klok on doubles", () => {
    // Bob's: 2 of 3 at D1, 0 of 3 at D2. The clock: D1 on the second dart, then two misses at D2.
    const d = doubleTotals([bobs(['Rick'], [2, 0]), clock('double', [0, 2, 0, 0])], 'Rick');
    expect(at(d, 'D1')).toEqual([3, 5]);
    expect(at(d, 'D2')).toEqual([0, 5]);
    expect(at(d, 'D3')).toEqual([0, 0]);
    expect(d).toHaveLength(21);
  });

  it('counts only the owner, also after someone else is out', () => {
    // Sanne misses until out: 27, 25, 21, 15, 7, -3 after D5. Rick hits one each time and goes on alone.
    const visits = [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 3, 2];
    const d = doubleTotals([bobs(['Rick', 'Sanne'], visits)], 'Rick');
    expect(['D1', 'D5', 'D6', 'D7', 'D8'].map((l) => at(d, l))).toEqual([
      [1, 3],
      [1, 3],
      [3, 3],
      [2, 3],
      [0, 0],
    ]);
  });

  it('counts a stopped game, and leaves out Rond de klok on singles', () => {
    expect(at(doubleTotals([stopMatch(bobs(['Rick'], [1]))], 'Rick'), 'D1')).toEqual([1, 3]);
    expect(doubleTotals([clock('single', [1, 2, 1])], 'Rick').every((x) => x.darts === 0)).toBe(true);
  });

  it('counts the bull at the end', () => {
    expect(at(doubleTotals([bobs(['Rick'], Array(21).fill(1))], 'Rick'), 'Bull')).toEqual([1, 3]);
    expect(at(doubleTotals([clock('double', Array(21).fill(2))], 'Rick'), 'Bull')).toEqual([1, 1]);
  });
});

describe('best and worst', () => {
  const s = (label: string, hits: number, darts: number, index = 0): DoubleStat => ({ index, label, hits, darts });

  it('ranks on enough darts only, and trusts more darts more', () => {
    const { best, worst } = bestAndWorst([s('D1', 3, 3), s('D2', 0, 9), s('D3', 0, 30), s('D4', 5, 10), s('D5', 6, 30)]);
    expect(best.map((d) => d.label)).toEqual(['D4', 'D5']);
    expect(worst.map((d) => d.label)).toEqual(['D3', 'D2']);
  });

  it('says nothing when all go the same', () => {
    expect(bestAndWorst([s('D1', 3, 9), s('D2', 3, 9)])).toEqual({ best: [], worst: [] });
    expect(bestAndWorst([])).toEqual({ best: [], worst: [] });
    expect(pctOf(s('D1', 0, 0))).toBe(0);
  });
});

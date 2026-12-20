import { describe, expect, it } from 'vitest';
import { replayCheckout, replayScoring, scoringAverage } from './training';

describe('121', () => {
  const c = { start: 121 as const, attempts: 10 as const };

  it('goes one higher when out and one lower when not, never below the start', () => {
    const s = replayCheckout(c, 1, [2, 1, 0, 0, 0]);
    // 121 out → 122 out → 123, then three misses: 122, 121, and it stays on 121.
    expect(s.target[0]).toBe(121);
    expect(s.best[0]).toBe(122);
    expect(s.outs[0]).toBe(2);
    expect(s.visits[0]).toBe(2 + 1 + 9);
  });

  it('ends after the attempts', () => {
    const s = replayCheckout({ start: 121, attempts: 20 }, 1, Array(60).fill(1));
    expect(s.over).toBe(true);
    expect(s.attempts[0]).toBe(20);
    expect(s.target[0]).toBe(141);
  });

  it('takes turns and is won by the most finishes, then the highest', () => {
    // Ten rounds of two players: player 1 is out every time, player 2 never.
    const s = replayCheckout(
      c,
      2,
      Array.from({ length: 20 }, (_, i) => (i % 2 ? 0 : 3)),
    );
    expect(s.over).toBe(true);
    expect(s.winner).toBe(0);
    expect(s.attempts).toEqual([10, 10]);
  });
});

describe('Scoren', () => {
  it('adds the visits and counts the bands', () => {
    const s = replayScoring({ visits: 10 }, 1, [60, 100, 140, 180, 26, 45, 81, 0, 60, 100]);
    expect(s.over).toBe(true);
    expect(s.total[0]).toBe(792);
    expect(scoringAverage(s, 0)).toBeCloseTo(79.2);
    expect([s.s60[0], s.s100[0], s.s140[0], s.s180[0]]).toEqual([3, 2, 1, 1]);
    expect(s.top[0]).toBe(180);
  });

  it('takes turns and the highest total wins', () => {
    const s = replayScoring(
      { visits: 10 },
      2,
      Array.from({ length: 20 }, (_, i) => (i % 2 ? 100 : 60)),
    );
    expect(s.winner).toBe(1);
    expect(s.thrown).toEqual([10, 10]);
  });
});

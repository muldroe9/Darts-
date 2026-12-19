import { describe, expect, it } from 'vitest';
import { dealNumbers, replayBobs27, replayClock, replayKiller, replayShanghai, type ClockConfig, type GameEvent } from './party';

const d = (mult: 0 | 1 | 2 | 3, target?: number): GameEvent =>
  target === undefined ? { kind: 'dart', mult } : { kind: 'dart', mult, target };
const end: GameEvent = { kind: 'end' };
const times = (k: number, e: GameEvent) => Array.from({ length: k }, () => e);

describe('Rond de klok', () => {
  const singles: ClockConfig = { hit: 'single', jumps: false, bull: false };

  it('moves on with every hit and passes the turn after three darts', () => {
    const s = replayClock(singles, 2, [d(1), d(0), d(1)]);
    expect(s.target).toEqual([2, 0]);
    expect(s.current).toBe(1);
    expect(s.hits[0]).toBe(2);
  });

  it('wins after the 20, or after the bull when that is on', () => {
    const solo = replayClock(singles, 1, times(20, d(1)));
    expect(solo.winner).toBe(0);
    expect(solo.darts[0]).toBe(20);
    const bull = replayClock({ ...singles, bull: true }, 1, times(20, d(1)));
    expect(bull.winner).toBeNull();
    expect(replayClock({ ...singles, bull: true }, 1, times(21, d(1))).winner).toBe(0);
  });

  it('jumps on doubles and triples, but never past the bull', () => {
    const s = replayClock({ hit: 'single', jumps: true, bull: true }, 1, [d(3), d(2)]);
    expect(s.target[0]).toBe(5);
    // From the 20, a triple lands on the bull, not past it.
    const late = replayClock({ hit: 'single', jumps: true, bull: true }, 1, [...times(19, d(1)), d(3)]);
    expect(late.target[0]).toBe(20);
    expect(late.winner).toBeNull();
  });

  it('lets the rest of the round throw once someone is round', () => {
    const ev: GameEvent[] = [];
    for (let r = 0; r < 6; r++) ev.push(...times(6, d(1)));
    ev.push(d(1), d(1)); // player 1 is round on dart 20
    const half = replayClock(singles, 2, ev);
    expect(half.finished).toEqual([true, false]);
    expect(half.winner).toBeNull();
    expect(half.current).toBe(1);
    // Player 2 misses: player 1 wins once that turn is done.
    expect(replayClock(singles, 2, [...ev, d(0), d(0)]).winner).toBeNull();
    expect(replayClock(singles, 2, [...ev, d(0), d(0), d(0)]).winner).toBe(0);
    // Player 2 is round in as many darts: the earlier seat wins.
    expect(replayClock(singles, 2, [...ev, d(1), d(1)]).winner).toBe(0);
  });

  it('gives the win to the later player who is round in fewer darts', () => {
    // Player 1 misses the first visit and is round on dart 23; player 2 is round on dart 20 in the same round.
    const visit = (k: number) => [...times(k, d(1)), ...times(3 - k, d(0))];
    const ev: GameEvent[] = [...visit(0), ...visit(3)];
    for (let r = 0; r < 5; r++) ev.push(...visit(3), ...visit(3));
    ev.push(...visit(3), ...visit(2));
    const s = replayClock(singles, 2, ev);
    // After 7 visits player 1 has 18 hits, so not yet round; player 2 is round on 20 darts.
    expect(s.finished).toEqual([false, true]);
    expect(s.winner).toBe(1);
  });

  it('only counts the chosen ring', () => {
    const s = replayClock({ hit: 'double', jumps: false, bull: false }, 1, [d(1), d(3), d(2)]);
    expect(s.target[0]).toBe(1);
  });
});

describe("Bob's 27", () => {
  it('adds the double for each hit and takes it off for a blank round', () => {
    // D1: 2 hits (+4) → 31. D2: none (−4) → 27. D3: 1 hit (+6) → 33.
    const s = replayBobs27({ bull: false }, 1, [2, 0, 1]);
    expect(s.score[0]).toBe(33);
    expect(s.round).toBe(3);
    expect(s.hits[0]).toBe(3);
    expect(s.thrown[0]).toBe(9);
  });

  it('is over at zero and skips players who are out', () => {
    // Solo: miss everything. 27 −2 −4 −6 −8 −10 → out after D5.
    const s = replayBobs27({ bull: false }, 1, [0, 0, 0, 0, 0]);
    expect(s.out[0]).toBe(true);
    expect(s.over).toBe(true);
    // Player 1 drops below zero at D5 (−3); player 2 is on 5 and throws D6 alone.
    const two = replayBobs27({ bull: false }, 2, [0, 3, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(two.out).toEqual([true, false]);
    expect(two.score[1]).toBe(5);
    expect(two.current).toBe(1);
    expect(two.round).toBe(5);
  });

  it('ends after the bull round and ranks by score', () => {
    const s = replayBobs27(
      { bull: true },
      2,
      Array.from({ length: 42 }, (_, i) => (i % 2 ? 1 : 2)),
    );
    expect(s.over).toBe(true);
    expect(s.winner).toBe(0);
  });
});

describe('Shanghai', () => {
  it('scores the number of the round times the ring', () => {
    const s = replayShanghai({ rounds: 7 }, 2, [d(3), d(1), d(0), d(2), end]);
    expect(s.points).toEqual([4, 2]);
    expect(s.target).toBe(2);
    expect(s.round).toBe(2);
    expect(s.current).toBe(0);
  });

  it('wins on the spot with single, double and triple in one visit', () => {
    const s = replayShanghai({ rounds: 7 }, 2, [d(1), d(2), d(3)]);
    expect(s.winner).toBe(0);
    expect(s.shanghai).toBe(0);
  });

  it('settles a tie at the bull between the leaders only', () => {
    const blank = times(7 * 3, end);
    const s = replayShanghai({ rounds: 7 }, 3, blank);
    expect(s.bullOff).toBe(true);
    expect(s.target).toBe(25);
    const won = replayShanghai({ rounds: 7 }, 3, [...blank, d(1), end, end, end]);
    expect(won.winner).toBe(0);
    expect(won.points[0]).toBe(25);
  });
});

describe('Killer', () => {
  const cfg = { lives: 3 as const, numbers: [7, 12, 19] };

  it('needs your own double before you can take lives', () => {
    const s = replayKiller(cfg, 3, [d(2, 1), d(2, 0), d(2, 1)]);
    expect(s.killer[0]).toBe(true);
    expect(s.lives).toEqual([3, 2, 3]);
    expect(s.taken[0]).toBe(1);
  });

  it('a killer who hits their own double loses a life', () => {
    const s = replayKiller(cfg, 3, [d(2, 0), d(2, 0)]);
    expect(s.lives[0]).toBe(2);
  });

  it('knocks players out and the last one standing wins', () => {
    // P1: killer, two lives off P2. P2 and P3 pass. P1: P2 out, two off P3. P3 passes. P1: P3 out.
    const s = replayKiller(cfg, 3, [d(2, 0), d(2, 1), d(2, 1), end, end, d(2, 1), d(2, 2), d(2, 2), end, d(2, 2)]);
    expect(s.out).toEqual([false, true, true]);
    expect(s.winner).toBe(0);
  });

  it('deals different numbers', () => {
    const n = dealNumbers(6);
    expect(new Set(n).size).toBe(6);
    expect(n.every((x) => x >= 1 && x <= 20)).toBe(true);
  });
});

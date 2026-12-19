import { describe, expect, it } from 'vitest';
import { seeded } from './board';
import { botBull, replayBull, zone } from './bull';

const at = (mm: number, angle = 0) => ({ x: Math.sin(angle) * mm, y: Math.cos(angle) * mm });

describe('bullen', () => {
  it('the closest dart starts', () => {
    const s = replayBull(2, [at(30), at(12, 2)]);
    expect(s.next).toBeNull();
    expect(s.order).toEqual([1, 0]);
  });

  it('asks the players in turn', () => {
    expect(replayBull(3, []).next).toBe(0);
    expect(replayBull(3, [at(40)]).next).toBe(1);
    expect(replayBull(3, [at(40), at(20)]).next).toBe(2);
  });

  it('two in the bull throw again, in reverse order', () => {
    const s = replayBull(2, [at(2), at(5, 1)]);
    expect(s.order).toBeNull();
    expect(s.rounds).toHaveLength(2);
    expect(s.next).toBe(1);
    const t = replayBull(2, [at(2), at(5, 1), at(40), at(25)]);
    expect(t.order).toEqual([0, 1]);
  });

  it('two in the 25 is a tie too, but bull beats 25', () => {
    expect(replayBull(2, [at(9), at(14, 3)]).order).toBeNull();
    expect(replayBull(2, [at(9), at(5, 3)]).order).toEqual([1, 0]);
  });

  it('everybody off the board throws again', () => {
    const s = replayBull(2, [null, at(200)]);
    expect(s.order).toBeNull();
    expect(s.rounds[0].darts).toEqual([null, null]);
  });

  it('orders a group by distance, the tie at the top settled by the rethrow', () => {
    // Players 1 and 2 both in the bull, 0 at 30 mm, 3 off the board.
    const s = replayBull(4, [at(30), at(3), at(4, 2), null, at(20), at(50)]);
    // The rethrow goes 2 then 1: 2 at 20 mm beats 1 at 50 mm.
    expect(s.rounds[1].throwers).toEqual([2, 1]);
    expect(s.order).toEqual([2, 1, 0, 3]);
  });

  it('a bot throws at the bull, closer when it is better', () => {
    const near = (sigma: number) => {
      const rng = seeded(7);
      let n = 0;
      for (let i = 0; i < 2000; i++) {
        const z = zone(botBull(sigma, rng));
        if (z === 'bull' || z === '25') n++;
      }
      return n;
    };
    expect(near(5.35)).toBeGreaterThan(near(37.2) * 5);
  });
});

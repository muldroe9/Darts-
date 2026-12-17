import { describe, expect, it } from 'vitest';
import { aimPoint, hitAt, seeded, throwAt } from './board';
import { BOT_LEVELS, botCricketDart, botX01Visit, cricketAim, sigmaFor, x01Aim } from './bot';
import { replayCricket } from './cricket';
import { replayX01, type X01Config } from './x01';

describe('board', () => {
  it('reads the board as a darter does', () => {
    expect(hitAt(0, 0).label).toBe('BULL');
    expect(hitAt(0, 10).label).toBe('25');
    expect(hitAt(0, 103).label).toBe('T20');
    expect(hitAt(0, 166).label).toBe('D20');
    expect(hitAt(0, 130).label).toBe('20');
    expect(hitAt(0, 180).label).toBe('Mis');
    expect(hitAt(0, -103).label).toBe('T3');
    expect(hitAt(103, 0).label).toBe('T6');
    expect(hitAt(-103, 0).label).toBe('T11');
  });

  it('aims at the middle of every bed', () => {
    for (const label of ['T20', 'T19', 'D16', 'D1', '7', '25', 'BULL']) {
      const p = aimPoint(label);
      expect(hitAt(p.x, p.y).label).toBe(label);
    }
  });

  it('a perfect thrower hits what it aims at', () => {
    expect(throwAt('T19', 0, seeded(1)).label).toBe('T19');
  });
});

describe('bot X01', () => {
  const rules = { inRule: 'straight' as const, outRule: 'double' as const };

  it('follows the checkout route', () => {
    expect(x01Aim(81, 3, 'double')).toBe('T19');
    expect(x01Aim(40, 1, 'double')).toBe('D20');
    expect(x01Aim(501, 3, 'double')).toBe('T20');
    // One dart left and no finish: set up a double.
    expect(x01Aim(57, 1, 'double')).toBe('17');
  });

  it('a perfect bot checks out 170 in three darts', () => {
    const v = botX01Visit(170, true, rules, 0, seeded(3));
    expect(v.hits.map((h) => h.label)).toEqual(['T20', 'T20', 'BULL']);
    expect(v).toMatchObject({ score: 170, darts: 3, finished: true, bust: false });
  });

  it('reaching zero on a single is a bust, and the replay agrees', () => {
    const config: X01Config = { start: 501, inRule: 'straight', outRule: 'double', legsToWin: 1, setsToWin: 1 };
    const s = replayX01(config, 1, [
      { player: 0, score: 180, darts: 3 },
      { player: 0, score: 180, darts: 3 },
      { player: 0, score: 121, darts: 3, bust: true },
    ]);
    expect(s.history[2].bust).toBe(true);
    expect(s.remaining[0]).toBe(141);
    expect(s.winner).toBeNull();
  });

  it('only scores after the opening double with double in', () => {
    const v = botX01Visit(501, false, { inRule: 'double', outRule: 'double' }, 0, seeded(4));
    expect(v.hits[0].label).toBe('D20');
    expect(v.score).toBe(40 + 60 + 60);
  });

  it('levels play near their advertised average', () => {
    for (const lvl of [BOT_LEVELS[1], BOT_LEVELS[4], BOT_LEVELS[8]]) {
      const rng = seeded(lvl.level * 101);
      let scored = 0;
      let darts = 0;
      for (let leg = 0; leg < 300; leg++) {
        let rem = 501;
        while (rem > 0) {
          const v = botX01Visit(rem, true, rules, sigmaFor(lvl.level), rng);
          darts += v.darts;
          if (!v.bust) {
            rem -= v.score;
            scored += v.score;
          }
        }
      }
      const avg = (scored / darts) * 3;
      expect(Math.abs(avg - lvl.average)).toBeLessThan(lvl.average * 0.08);
    }
  });
});

describe('bot cricket', () => {
  it('closes the highest open number first', () => {
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, []);
    expect(cricketAim(s, 0, 'standard')).toBe('T20');
  });

  it('scores when behind on a number it owns', () => {
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, [
      { kind: 'dart', target: 20, mult: 3 },
      { kind: 'end' },
      { kind: 'dart', target: 19, mult: 3 },
      { kind: 'dart', target: 19, mult: 3 },
      { kind: 'end' },
    ]);
    // Player 0 owns 20 and trails 0 to 57.
    expect(cricketAim(s, 0, 'standard')).toBe('T20');
    // Player 1 leads and owns 19: it closes 20 instead of piling on.
    expect(cricketAim(s, 1, 'standard')).toBe('T20');
  });

  it('a perfect bot wins a solo cricket leg in three visits', () => {
    const config = { variant: 'standard' as const, legsToWin: 1 };
    let events = [] as Parameters<typeof replayCricket>[2];
    const rng = seeded(9);
    for (let i = 0; i < 60; i++) {
      const s = replayCricket(config, 1, events);
      if (s.winner !== null) break;
      events = [...events, botCricketDart(s, 0, 'standard', 0, rng)];
    }
    const s = replayCricket(config, 1, events);
    expect(s.winner).toBe(0);
    // Six trebles and three bull hits: nine darts at most.
    expect(events.length).toBeLessThanOrEqual(9);
  });
});

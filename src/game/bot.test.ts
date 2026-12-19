import { describe, expect, it } from 'vitest';
import { aimPoint, hitAt, seeded, throwAt } from './board';
import { BOT_LEVELS, botCricketDart, botX01Visit, cricketAim, persona, sigmaFor, x01Aim } from './bot';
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

describe('bots with a style of their own', () => {
  const nico = persona(3).style;
  const daan = persona(6).style;

  it('Negentien-Nico scores on the 19 but still checks out by the book', () => {
    expect(x01Aim(501, 3, 'double', nico)).toBe('T19');
    expect(x01Aim(100, 3, 'double', nico)).toBe('T20');
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, []);
    expect(cricketAim(s, 0, 'standard', nico?.cricket)).toBe('T19');
  });

  it('Daan goes out on double 16 whenever the darts in hand allow it', () => {
    expect(x01Aim(40, 3, 'double', daan)).toBe('8');
    expect(x01Aim(32, 1, 'double', daan)).toBe('D16');
    expect(x01Aim(64, 3, 'double', daan)).toBe('D16');
    // One dart at 40: no time for the detour.
    expect(x01Aim(40, 1, 'double', daan)).toBe('D20');
    // A missed D16 leaves 16, and the halving goes on.
    expect(x01Aim(16, 3, 'double', daan)).toBe('D8');
    // Single out has no double to love.
    expect(x01Aim(40, 3, 'single', daan)).toBe(x01Aim(40, 3, 'single'));
  });

  it('a perfect Daan takes 40 as 8 and D16', () => {
    const v = botX01Visit(40, true, { inRule: 'straight', outRule: 'double' }, 0, seeded(2), daan);
    expect(v.hits.map((h) => h.label)).toEqual(['8', 'D16']);
    expect(v.finished).toBe(true);
  });

  it('Double Trouble gets to a finish fast, then misses the double', () => {
    const rules = { inRule: 'straight' as const, outRule: 'double' as const };
    const legs = (style: ReturnType<typeof persona>['style']) => {
      const rng = seeded(21);
      let toFinish = 0;
      let dbl = 0;
      for (let leg = 0; leg < 300; leg++) {
        let rem = 501;
        let darts = 0;
        let reached = 0;
        while (rem > 0) {
          const v = botX01Visit(rem, true, rules, sigmaFor(1), rng, style);
          darts += v.darts;
          dbl += v.dbl ?? 0;
          if (!v.bust) rem -= v.score;
          if (!reached && rem <= 40) reached = darts;
        }
        toFinish += reached || darts;
      }
      return { toFinish, checkout: 300 / dbl };
    };
    const trouble = legs(persona(1).style);
    const plain = legs(undefined);
    expect(trouble.toFinish).toBeLessThan(plain.toFinish * 0.8);
    expect(trouble.checkout).toBeLessThan(plain.checkout);
  });

  it('their style keeps them at their level', () => {
    const rules = { inRule: 'straight' as const, outRule: 'double' as const };
    for (const level of [1, 3, 6]) {
      const rng = seeded(level * 13);
      let scored = 0;
      let darts = 0;
      for (let leg = 0; leg < 300; leg++) {
        let rem = 501;
        while (rem > 0) {
          const v = botX01Visit(rem, true, rules, sigmaFor(level), rng, persona(level).style);
          darts += v.darts;
          if (!v.bust) {
            rem -= v.score;
            scored += v.score;
          }
        }
      }
      const avg = (scored / darts) * 3;
      expect(Math.abs(avg - BOT_LEVELS[level - 1].average)).toBeLessThan(BOT_LEVELS[level - 1].average * 0.08);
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

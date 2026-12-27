import { describe, expect, it } from 'vitest';
import { aimPoint, hitAt, seeded, throwAt } from './board';
import {
  BOT_LEVELS,
  botCricketDart,
  botCricketTurn,
  botX01Turn,
  botX01Visit,
  cricketAim,
  drawBot,
  drawFoes,
  formOf,
  formText,
  persona,
  PERSONAS,
  rosterAt,
  sigmaFor,
  x01Aim,
  x01Moment,
} from './bot';
import { replayCricket, type Target } from './cricket';
import { replayX01, type X01Config, type X01Turn } from './x01';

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
});

describe('bots with a style of their own', () => {
  const nico = persona(3).style;
  const daan = persona(6).style;

  it('Negentien Nico scores on the 19 but still checks out by the book', () => {
    expect(nico?.score).toBe('T19');
    expect(x01Aim(501, 3, 'double', nico, 'T19')).toBe('T19');
    expect(x01Aim(100, 3, 'double', nico, 'T19')).toBe('T20');
    const s = replayCricket({ variant: 'standard', legsToWin: 1 }, 2, []);
    expect(cricketAim(s, 0, 'standard', nico?.cricket as Target[])).toBe('T19');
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
    const legs = (style: ReturnType<typeof persona>['style'], sigma: number) => {
      const rng = seeded(21);
      let toFinish = 0;
      let dbl = 0;
      for (let leg = 0; leg < 300; leg++) {
        let rem = 501;
        let darts = 0;
        let reached = 0;
        while (rem > 0) {
          const v = botX01Visit(rem, true, rules, sigma, rng, style);
          darts += v.darts;
          dbl += v.dbl ?? 0;
          if (!v.bust) rem -= v.score;
          if (!reached && rem <= 40) reached = darts;
        }
        toFinish += reached || darts;
      }
      return { toFinish, checkout: 300 / dbl };
    };
    const trouble = legs(persona(2).style, sigmaFor(2));
    const plain = legs(undefined, BOT_LEVELS[1].sigma);
    expect(trouble.toFinish).toBeLessThan(plain.toFinish * 0.8);
    expect(trouble.checkout).toBeLessThan(plain.checkout);
  });

  it('Kamikaze Maarten never sets up a double', () => {
    const maarten = persona(11).style;
    expect(x01Aim(57, 1, 'double', maarten)).toBe('T18');
    expect(x01Aim(35, 3, 'double', maarten)).toBe('T11');
    expect(x01Aim(40, 3, 'double', maarten)).toBe('D20');
  });

  it('Showman Sjonnie and Tops Tina go out on their own double', () => {
    const last = (rem: number, id: number) => botX01Visit(rem, true, rules, 0, seeded(5), persona(id).style).hits.at(-1)?.label;
    expect(last(90, 34)).toBe('BULL');
    expect(last(60, 18)).toBe('D20');
  });
});

const rules = { inRule: 'straight' as const, outRule: 'double' as const };
const config: X01Config = { ...rules, start: 501, legsToWin: 3, setsToWin: 1 };

/**
 * The average of a bot over whole matches with its form of the day, as the result screen shows it, against
 * somebody of the level without any quirks.
 */
function averageOf(id: number, matches: number): number {
  const plain = BOT_LEVELS[persona(id).level - 1].sigma;
  let scored = 0;
  let darts = 0;
  for (let k = 0; k < matches; k++) {
    const key = `level-${id}-${k}`;
    const seat = k % 2;
    const rng = seeded(id * 1000 + k);
    const turns: X01Turn[] = [];
    let s = replayX01(config, 2, turns);
    while (s.winner === null) {
      const p = s.current;
      const v =
        p === seat ? botX01Turn(key, id, p, config, s, formOf(key, id)) : botX01Visit(s.remaining[p], true, rules, plain, rng);
      turns.push({ player: p, score: v.score, darts: v.darts, ...(v.bust ? { bust: true } : {}) });
      s = replayX01(config, 2, turns);
    }
    for (const t of s.history) {
      if (t.player !== seat) continue;
      scored += t.scored;
      darts += t.darts;
    }
  }
  return (scored / darts) * 3;
}

describe('the roster', () => {
  it('gives every opponent a name that fits and an id of its own', () => {
    expect(new Set(PERSONAS.map((p) => p.id)).size).toBe(PERSONAS.length);
    expect(new Set(PERSONAS.map((p) => p.name)).size).toBe(PERSONAS.length);
    for (const p of PERSONAS) expect(p.name.length).toBeLessThanOrEqual(16);
    // The first ten keep their id: matches already played point at them.
    for (let level = 1; level <= 10; level++) expect(persona(level).level).toBe(level);
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((l) => rosterAt(l).length)).toEqual([5, 5, 5, 5, 5, 5, 4, 5, 2, 1]);
  });

  it('draws on the level, and somebody new when it can', () => {
    for (let i = 0; i < 40; i++) {
      const id = drawBot(3, [3, 19], seeded(i));
      expect(persona(id).level).toBe(3);
      expect([3, 19]).not.toContain(id);
    }
    expect(drawBot(10, [10])).toBe(10);
    expect(persona(drawBot(14)).level).toBe(10);
  });

  it('fills the seats of a match by level, without doubles or the last opponents', () => {
    for (let i = 0; i < 40; i++) {
      const foes = drawFoes([null, 3, 3, 9], [19, 9], seeded(i));
      expect(foes[0]).toBeNull();
      expect(foes.slice(1).map((b) => persona(b!).level)).toEqual([3, 3, 9]);
      expect(new Set(foes).size).toBe(4);
      expect(foes).not.toContain(19);
      expect(foes[3]).toBe(42);
    }
    // Both on the level played last: only the very last one stays out.
    expect(drawFoes([9], [42, 9], seeded(1))).toEqual([9]);
  });

  for (const level of BOT_LEVELS) {
    it(`everybody on level ${level.level} averages about ${level.average}`, () => {
      for (const p of rosterAt(level.level)) {
        const avg = averageOf(p.id, 80);
        expect(Math.abs(avg / level.average - 1), `${p.name}: ${avg.toFixed(1)}`).toBeLessThan(0.1);
      }
    }, 20_000);
  }
});

describe('the form of the day', () => {
  it('belongs to the match and stays within reason', () => {
    const forms = Array.from({ length: 500 }, (_, i) => formOf(`m${i}`, 19));
    expect(formOf('m1', 19)).toBe(forms[1]);
    expect(Math.min(...forms)).toBeGreaterThan(0.8);
    expect(Math.max(...forms)).toBeLessThan(1.25);
    const texts = forms.map(formText);
    for (const t of ['topdag', 'gewone dag', 'mindere dag'] as const) {
      expect(texts.filter((x) => x === t).length).toBeGreaterThan(50);
    }
    // Carla never has a good or a bad day.
    expect(formOf('m1', 4)).toBe(1);
  });
});

describe('reading the match', () => {
  const turn = (player: number, score: number): X01Turn => ({ player, score, darts: 3 });

  it('knows who is ahead, on a finish and what was just thrown', () => {
    const s = replayX01(config, 2, [turn(0, 180), turn(1, 60), turn(0, 180)]);
    expect(x01Moment(config, s, 1)).toMatchObject({
      visit: 1,
      danger: true,
      behind: true,
      ahead: false,
      foe: 180,
      decider: false,
    });
  });

  it('knows a lost leg and the deciding leg', () => {
    const one: X01Config = { ...config, start: 301, legsToWin: 2 };
    const a = [turn(0, 180), turn(1, 60), turn(0, 121)];
    const b = [turn(1, 180), turn(0, 60), turn(1, 121)];
    const after1 = replayX01(one, 2, a);
    expect(x01Moment(one, after1, 1)).toMatchObject({ leg: 1, lostLast: true, decider: false });
    expect(x01Moment(one, after1, 0)).toMatchObject({ lostLast: false });
    expect(x01Moment(one, replayX01(one, 2, [...a, ...b]), 1)).toMatchObject({ leg: 2, decider: true });
  });

  it('gives the same darts for the same match and moment', () => {
    const s = replayX01(config, 2, [turn(0, 60)]);
    expect(botX01Turn('m', 19, 1, config, s)).toEqual(botX01Turn('m', 19, 1, config, s));
    const c = { variant: 'standard' as const, legsToWin: 1 };
    const cs = replayCricket(c, 2, []);
    expect(botCricketTurn('m', 25, 0, c, cs, 0)).toEqual(botCricketTurn('m', 25, 0, c, cs, 0));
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

  it('only closes numbers in a race', () => {
    const s = replayCricket({ variant: 'race', legsToWin: 1 }, 2, [{ kind: 'dart', target: 20, mult: 3 }]);
    expect(cricketAim(s, 0, 'race')).toBe('T19');
    expect(cricketAim(s, 1, 'race')).toBe('T20');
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

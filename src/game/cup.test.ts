import { describe, expect, it } from 'vitest';
import { seeded } from './board';
import { levelOf } from './bot';
import {
  cupFor,
  CUPS,
  cupWinner,
  finishGame,
  friendsCup,
  isCup,
  openGames,
  playBots,
  roundName,
  roundsOf,
  sidesOf,
  soloCup,
  type Cup,
  type FriendsSetup,
} from './cup';

const setup: FriendsSetup = { players: ['Rick', 'Sanne', 'Bas', 'Pieter'], size: 4, start: 501, legs: 2, level: 3 };
const names = (c: Cup) => c.entrants.map((e) => e.name);
/** The side of a game where this person is. */
const sideOf = (c: Cup, game: number, name: string) =>
  sidesOf(c, game).findIndex((s) => s !== null && c.entrants[s].name === name);

describe('a cup alone', () => {
  it('gives stronger bots every round, all different, on every cup', () => {
    CUPS.forEach((cup, i) => {
      const c = soloCup('x', i, 'Rick', seeded(i + 1));
      const levels = c.entrants.map((e) => (e.bot === null ? null : levelOf(e.bot)));
      expect(new Set(c.entrants.map((e) => e.bot)).size).toBe(8);
      expect(levels.slice(1, 4)).toEqual([cup.levels[0], cup.levels[1], cup.levels[1]]);
      if (i < 6) expect(levels.slice(4)).toEqual(Array(4).fill(cup.levels[2]));
      else expect(levels.slice(4)).toContain(cup.levels[2]);
    });
  });

  it('plays the other games after your own, and shows the next one', () => {
    const c = soloCup('x', 1, 'Rick', seeded(3));
    expect(c.games.every((g) => g === null)).toBe(true);
    expect(openGames(c)).toEqual([0]);
    const next = finishGame(c, 0, [2, 1]);
    expect(next.games.slice(0, 4).every(Boolean)).toBe(true);
    expect(next.games.slice(4).every((g) => g === null)).toBe(true);
    expect(openGames(next)).toEqual([4]);
    expect(sidesOf(next, 4)[0]).toBe(0);
    const final = finishGame(next, 4, [3, 0]);
    expect(openGames(final)).toEqual([6]);
    const won = finishGame(final, 6, [4, 3]);
    expect(cupWinner(won)).toBe(0);
    expect(openGames(won)).toEqual([]);
  });

  it('runs through to a winner when you are out', () => {
    const out = finishGame(soloCup('x', 1, 'Rick', seeded(3)), 0, [1, 2]);
    expect(out.games.every(Boolean)).toBe(true);
    expect(cupWinner(out)).toBeGreaterThan(0);
    expect(openGames(out)).toEqual([]);
  });

  it('keeps a result once it is in', () => {
    const c = finishGame(soloCup('x', 1, 'Rick', seeded(3)), 0, [2, 1]);
    expect(finishGame(c, 0, [0, 2])).toBe(c);
    expect(finishGame(c, 6, [4, 0])).toBe(c);
  });

  it('picks the cup with a final on your own level', () => {
    expect([null, 12, 40, 49.24, 61, 110, 140].map(cupFor)).toEqual([0, 0, 0, 1, 2, 7, 7]);
  });
});

describe('a cup with friends', () => {
  it('needs no bots with four, and everybody plays at the board', () => {
    const c = friendsCup('x', setup, seeded(1));
    expect(names(c).sort()).toEqual(['Bas', 'Pieter', 'Rick', 'Sanne']);
    expect(openGames(c)).toEqual([0, 1]);
    expect(c.legs).toEqual([2, 3]);
    const semi = finishGame(finishGame(c, 1, [2, 0]), 0, [0, 2]);
    expect(sidesOf(semi, 2)).toEqual([1, 2]);
    expect(cupWinner(finishGame(semi, 2, [1, 3]))).toBe(2);
  });

  it('fills up with different bots', () => {
    for (let n = 2; n <= 8; n++) {
      const players = Array.from({ length: n }, (_, i) => `P${i}`);
      for (const size of n <= 4 ? ([4, 8] as const) : ([8] as const)) {
        const c = friendsCup('x', { ...setup, players, size, level: 10 }, seeded(n));
        const bots = c.entrants.flatMap((e) => (e.bot === null ? [] : [e.bot]));
        expect(bots.length).toBe(size - n);
        expect(new Set(bots).size).toBe(bots.length);
        expect(names(c).filter(Boolean).sort()).toEqual(players);
        expect(isCup(JSON.parse(JSON.stringify(c)))).toBe(true);
      }
    }
  });

  it('draws openly: two friends can meet in any round, and it always plays through', () => {
    const met = new Set<number>();
    for (let i = 0; i < 60; i++) {
      let c = friendsCup(`d${i}`, { ...setup, players: ['Rick', 'Sanne'], size: 8 }, seeded(i));
      while (cupWinner(c) === null) {
        const g = openGames(c)[0];
        const [a, b] = sidesOf(c, g).map((side) => c.entrants[side!].bot === null);
        if (a && b) met.add(roundsOf(c).findIndex((r) => r.includes(g)));
        // Friends beat bots, so they always meet.
        c = finishGame(c, g, a ? [2, 0] : [0, 2]);
      }
    }
    expect([...met].sort()).toEqual([0, 1, 2]);
  });

  it('goes on for the friends who are still in', () => {
    const c = friendsCup('x', { ...setup, players: ['Rick', 'Sanne'], size: 8 }, seeded(2));
    const lose = (x: Cup, name: string, wins: boolean) => {
      const g = openGames(x).find((i) => sideOf(x, i, name) >= 0)!;
      const up = sideOf(x, g, name) === 0;
      return finishGame(x, g, up === wins ? [2, 0] : [0, 2]);
    };
    const one = lose(c, 'Rick', false);
    expect(cupWinner(one)).toBeNull();
    expect(openGames(one)).toHaveLength(1);
    const two = lose(one, 'Sanne', true);
    expect(openGames(two)).toHaveLength(1);
    expect(cupWinner(lose(two, 'Sanne', false))).not.toBeNull();
  });
});

describe('the bracket', () => {
  it('names the rounds from the final back', () => {
    expect([0, 1, 2].map((r) => roundName(soloCup('x', 0, 'Rick'), r))).toEqual(['Kwartfinale', 'Halve finale', 'Finale']);
    expect([0, 1].map((r) => roundName(friendsCup('x', setup), r))).toEqual(['Halve finale', 'Finale']);
  });

  it('lets two bots play a real match, the same every time', () => {
    const c = soloCup('x', 1, 'Rick', seeded(3));
    const score = playBots(c, 1, 3, 19);
    expect(Math.max(...score)).toBe(2);
    expect(Math.min(...score)).toBeLessThan(2);
    expect(playBots(c, 1, 3, 19)).toEqual(score);
  });

  it('lets the stronger bot win most of the time', () => {
    let wins = 0;
    for (let i = 0; i < 30; i++) {
      const [a, b] = playBots(soloCup(`m${i}`, 1, 'Rick', seeded(3)), 1, 6, 3);
      if (a > b) wins++;
    }
    expect(wins).toBeGreaterThan(24);
  });

  it('refuses something that is no tournament', () => {
    for (const x of [null, {}, { id: 'x', cup: 99 }, { ...soloCup('x', 0, 'Rick'), games: [] }]) expect(isCup(x)).toBe(false);
  });
});

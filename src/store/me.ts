import { marksPerRound } from '../game/cricket';
import { x01Stats, type X01Stats } from '../game/stats';
import { isBot, replay, winnerOf } from './match';
import type { CricketMatch, Match, X01Match } from './storage';

/** Which player in a match is the owner: their name if it appears, else the first person. */
export function myIndex(m: Match, name: string): number | null {
  const people = m.players.map((_, i) => i).filter((i) => !isBot(m, i));
  if (!people.length) return null;
  const wanted = name.trim().toLowerCase();
  const byName = wanted ? people.find((i) => m.players[i].trim().toLowerCase() === wanted) : undefined;
  return byName ?? people[0];
}

/**
 * The owner in a match, only where we can be sure: their name, or the one person playing against bots.
 * Used to tell "won" from "lost"; a game among friends without the owner's name stays neutral.
 */
export function ownerIndex(m: Match, name: string): number | null {
  const wanted = name.trim().toLowerCase();
  if (wanted) {
    const i = m.players.findIndex((p, k) => !isBot(m, k) && p.trim().toLowerCase() === wanted);
    if (i >= 0) return i;
  }
  const people = m.players.map((_, i) => i).filter((i) => !isBot(m, i));
  return people.length === 1 && people.length < m.players.length ? people[0] : null;
}

export interface MyX01 {
  match: X01Match;
  player: number;
  stats: X01Stats;
  won: boolean;
}

/** The owner's X01 matches, newest first. */
export function myX01(history: Match[], name: string): MyX01[] {
  const out: MyX01[] = [];
  for (const m of history) {
    if (m.mode !== 'x01') continue;
    const player = myIndex(m, name);
    if (player === null) continue;
    const s = replay(m);
    out.push({ match: m, player, stats: x01Stats(s.history, player, m.config.outRule), won: winnerOf(m) === player });
  }
  return out;
}

export interface MyCricket {
  match: CricketMatch;
  player: number;
  mpr: number;
  marks: number;
  rounds: number;
  won: boolean;
}

/** The owner's Cricket matches, newest first. */
export function myCricket(history: Match[], name: string): MyCricket[] {
  const out: MyCricket[] = [];
  for (const m of history) {
    if (m.mode !== 'cricket') continue;
    const player = myIndex(m, name);
    if (player === null) continue;
    const s = replay(m);
    out.push({
      match: m,
      player,
      mpr: marksPerRound(s, player),
      marks: s.totalMarks[player],
      rounds: s.totalVisits[player],
      won: winnerOf(m) === player,
    });
  }
  return out;
}

export interface X01Totals {
  matches: number;
  wins: number;
  average: number | null;
  firstNine: number | null;
  bestAverage: number | null;
  highestFinish: number;
  bestLeg: number | null;
  checkoutHits: number;
  checkoutChances: number;
  s60: number;
  s100: number;
  s140: number;
  s180: number;
  legs: number;
}

/** Totals over a list of the owner's X01 matches; averages are weighted by darts, not by match. */
export function x01Totals(rows: MyX01[]): X01Totals {
  let scored = 0;
  let darts = 0;
  let nine = 0;
  let nineDarts = 0;
  const t: X01Totals = {
    matches: rows.length,
    wins: rows.filter((r) => r.won).length,
    average: null,
    firstNine: null,
    bestAverage: null,
    highestFinish: 0,
    bestLeg: null,
    checkoutHits: 0,
    checkoutChances: 0,
    s60: 0,
    s100: 0,
    s140: 0,
    s180: 0,
    legs: 0,
  };
  for (const r of rows) {
    const st = r.stats;
    scored += (st.average * st.darts) / 3;
    darts += st.darts;
    // First nine: up to nine darts per leg.
    const nd = Math.min(st.darts, 9 * st.legs);
    nine += (st.firstNine * nd) / 3;
    nineDarts += nd;
    if (st.darts) t.bestAverage = Math.max(t.bestAverage ?? 0, st.average);
    t.highestFinish = Math.max(t.highestFinish, st.highestFinish);
    if (st.bestLeg !== null) t.bestLeg = t.bestLeg === null ? st.bestLeg : Math.min(t.bestLeg, st.bestLeg);
    t.checkoutHits += st.checkoutHits;
    t.checkoutChances += st.checkoutChances;
    t.s60 += st.s60;
    t.s100 += st.s100;
    t.s140 += st.s140;
    t.s180 += st.s180;
    t.legs += st.legs;
  }
  if (darts) t.average = (scored / darts) * 3;
  if (nineDarts) t.firstNine = (nine / nineDarts) * 3;
  return t;
}

export interface CricketTotals {
  matches: number;
  wins: number;
  mpr: number | null;
  bestMpr: number | null;
  marks: number;
}

export function cricketTotals(rows: MyCricket[]): CricketTotals {
  const marks = rows.reduce((n, r) => n + r.marks, 0);
  const rounds = rows.reduce((n, r) => n + r.rounds, 0);
  return {
    matches: rows.length,
    wins: rows.filter((r) => r.won).length,
    mpr: rounds ? marks / rounds : null,
    bestMpr: rows.some((r) => r.rounds) ? Math.max(...rows.filter((r) => r.rounds).map((r) => r.mpr)) : null,
    marks,
  };
}

export interface Totals {
  matches: number;
  wins: number;
  average: number | null;
  bestAverage: number | null;
  highestFinish: number;
  s180: number;
  checkoutHits: number;
  checkoutChances: number;
  bestLeg: number | null;
}

export function totals(history: Match[], name: string): Totals {
  const x = myX01(history, name);
  let scored = 0;
  let darts = 0;
  const t: Totals = {
    matches: history.length,
    wins: history.filter((m) => winnerOf(m) === myIndex(m, name)).length,
    average: null,
    bestAverage: null,
    highestFinish: 0,
    s180: 0,
    checkoutHits: 0,
    checkoutChances: 0,
    bestLeg: null,
  };
  for (const r of x) {
    scored += (r.stats.average * r.stats.darts) / 3;
    darts += r.stats.darts;
    if (r.stats.darts) t.bestAverage = Math.max(t.bestAverage ?? 0, r.stats.average);
    t.highestFinish = Math.max(t.highestFinish, r.stats.highestFinish);
    t.s180 += r.stats.s180;
    t.checkoutHits += r.stats.checkoutHits;
    t.checkoutChances += r.stats.checkoutChances;
    if (r.stats.bestLeg !== null) t.bestLeg = t.bestLeg === null ? r.stats.bestLeg : Math.min(t.bestLeg, r.stats.bestLeg);
  }
  if (darts) t.average = (scored / darts) * 3;
  return t;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 6) return 'Goedenacht';
  if (h < 12) return 'Goedemorgen';
  if (h < 18) return 'Goedemiddag';
  return 'Goedenavond';
}

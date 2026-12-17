import { x01Stats, type X01Stats } from '../game/stats';
import { isBot, replay, winnerOf } from './match';
import type { Match, X01Match } from './storage';

/** Which player in a match is the owner: their name if it appears, else the first person. */
export function myIndex(m: Match, name: string): number | null {
  const people = m.players.map((_, i) => i).filter((i) => !isBot(m, i));
  if (!people.length) return null;
  const wanted = name.trim().toLowerCase();
  const byName = wanted ? people.find((i) => m.players[i].trim().toLowerCase() === wanted) : undefined;
  return byName ?? people[0];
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

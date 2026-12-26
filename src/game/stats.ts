import { checkoutRoute, maxCheckout, type OutRule } from './checkout';
import type { ResolvedTurn } from './x01';

export interface X01Stats {
  average: number;
  firstNine: number;
  /** The darts behind that, fewer than nine for a leg that was over sooner. */
  firstNineDarts: number;
  checkoutHits: number;
  checkoutChances: number;
  highestFinish: number;
  highestScore: number;
  bestLeg: number | null;
  /** Legs won and the darts they took together, for darts per leg. */
  legsWon: number;
  wonLegDarts: number;
  s180: number;
  s140: number;
  s100: number;
  s60: number;
  /** Legs this player played in. */
  legs: number;
  darts: number;
  /** Every finish, by the score it took out. */
  finishes: number[];
  /** The score at the start of every visit that could have finished the leg, taken out or not. */
  tries: number[];
}

const avg = (scored: number, darts: number) => (darts ? (scored / darts) * 3 : 0);

export function x01Stats(history: ResolvedTurn[], player: number, outRule: OutRule): X01Stats {
  const mine = history.filter((t) => t.player === player);
  const scored = mine.reduce((n, t) => n + t.scored, 0);
  const darts = mine.reduce((n, t) => n + t.darts, 0);
  const nine = mine.filter((t) => t.visit < 3);
  const nineDarts = nine.reduce((n, t) => n + t.darts, 0);

  // Darts at the double where the player told us; otherwise each visit on a finish counts as one chance.
  const onFinish = (t: ResolvedTurn) => t.before <= maxCheckout(outRule) && checkoutRoute(t.before, outRule) !== null;
  const chances = mine.reduce((n, t) => n + (t.dbl ?? (onFinish(t) ? 1 : 0)), 0);
  const finishes = mine.filter((t) => t.checkout);

  const legDarts = new Map<number, number>();
  for (const t of mine) legDarts.set(t.leg, (legDarts.get(t.leg) ?? 0) + t.darts);
  const wonLegs = finishes.map((t) => legDarts.get(t.leg) ?? 0);

  return {
    average: avg(scored, darts),
    firstNine: avg(
      nine.reduce((n, t) => n + t.scored, 0),
      nineDarts,
    ),
    firstNineDarts: nineDarts,
    checkoutHits: finishes.length,
    checkoutChances: chances,
    highestFinish: finishes.reduce((m, t) => Math.max(m, t.before), 0),
    finishes: finishes.map((t) => t.before),
    tries: mine.filter(onFinish).map((t) => t.before),
    highestScore: mine.reduce((m, t) => Math.max(m, t.scored), 0),
    bestLeg: wonLegs.length ? Math.min(...wonLegs) : null,
    legsWon: wonLegs.length,
    wonLegDarts: wonLegs.reduce((n, d) => n + d, 0),
    s180: mine.filter((t) => t.scored === 180).length,
    s140: mine.filter((t) => t.scored >= 140 && t.scored < 180).length,
    s100: mine.filter((t) => t.scored >= 100 && t.scored < 140).length,
    s60: mine.filter((t) => t.scored >= 60 && t.scored < 100).length,
    legs: new Set(mine.map((t) => t.leg)).size,
    darts,
  };
}

/** Dutch number format with two decimals: 68,42. */
export function fmt2(n: number): string {
  return n.toFixed(2).replace('.', ',');
}

export function fmtPct(hits: number, chances: number): string {
  if (!chances) return '–';
  return `${Math.round((hits / chances) * 100)}%`;
}

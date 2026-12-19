/**
 * Bullen: before the match everybody throws one dart at the bull, and the closest throws first.
 *
 * A dart is where it landed, in millimetres from the centre (y up), or null when it missed the board.
 * When the best darts land in the same bull (both in the bull, or both in the 25), or everybody misses,
 * those players throw again, in reverse order.
 */
import { R, throwPoint, type Rng } from './board';

export type BullDart = { x: number; y: number } | null;

export interface BullRound {
  /** Who throws this round, in order. */
  throwers: number[];
  /** Darts so far, in the order of `throwers`. */
  darts: BullDart[];
}

export interface BullState {
  rounds: BullRound[];
  /** Who throws next, or null when it is decided. */
  next: number | null;
  /** The playing order once decided: the first one starts. */
  order: number[] | null;
}

export type BullZone = 'bull' | '25' | 'board' | 'miss';

export function distance(d: BullDart): number {
  return d ? Math.hypot(d.x, d.y) : Infinity;
}

export function zone(d: BullDart): BullZone {
  const r = distance(d);
  if (r <= R.bull) return 'bull';
  if (r <= R.outerBull) return '25';
  if (r <= R.doubleOut) return 'board';
  return 'miss';
}

/** A dart off the board counts as a miss. */
export function onBoard(d: BullDart): BullDart {
  return d && distance(d) <= R.doubleOut ? d : null;
}

/** The players who share the best dart of a round, in the order they threw. One player means a winner. */
export function bestOf(round: BullRound): number[] {
  const ds = round.darts.map(distance);
  const best = Math.min(...ds);
  if (best === Infinity) return [...round.throwers];
  const z = zone(round.darts[ds.indexOf(best)]);
  return round.throwers.filter((_, i) => {
    if (z === 'bull' || z === '25') return zone(round.darts[i]) === z;
    return ds[i] === best;
  });
}

export function replayBull(players: number, darts: BullDart[]): BullState {
  const rounds: BullRound[] = [{ throwers: Array.from({ length: players }, (_, i) => i), darts: [] }];
  const close = () => {
    const r = rounds[rounds.length - 1];
    if (r.darts.length < r.throwers.length) return false;
    const tied = bestOf(r);
    if (tied.length < 2) return true;
    rounds.push({ throwers: [...tied].reverse(), darts: [] });
    return false;
  };
  let done = players < 2;
  for (const d of darts) {
    if (done) break;
    rounds[rounds.length - 1].darts.push(onBoard(d));
    done = close();
  }
  const last = rounds[rounds.length - 1];
  return {
    rounds,
    next: done ? null : last.throwers[last.darts.length],
    order: done ? rank(rounds, 0, rounds[0].throwers) : null,
  };
}

/** Closest first; a tie at the top is settled by the next round. */
function rank(rounds: BullRound[], r: number, group: number[]): number[] {
  const round = rounds[r];
  const dist = (p: number) => distance(round.darts[round.throwers.indexOf(p)]);
  const sorted = [...group].sort((a, b) => dist(a) - dist(b));
  const next = rounds[r + 1];
  if (!next) return sorted;
  const top = new Set(next.throwers);
  return [...rank(rounds, r + 1, next.throwers), ...sorted.filter((p) => !top.has(p))];
}

/** A bot's dart at the bull. */
export function botBull(sigma: number, rng: Rng): BullDart {
  return onBoard(throwPoint('BULL', sigma, rng));
}

/** Put players (and anything kept per player) in the decided order. */
export function inOrder<T>(list: T[], order: number[]): T[] {
  return order.map((i) => list[i]);
}

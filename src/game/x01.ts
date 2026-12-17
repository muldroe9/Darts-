import { checkoutRoute, isPossibleScore, maxCheckout, minDartsToFinish, type OutRule } from './checkout';

export type InRule = 'straight' | 'double';

export interface X01Config {
  start: number;
  inRule: InRule;
  outRule: OutRule;
  /** Legs needed to win a set (or the match when setsToWin is 1). */
  legsToWin: number;
  /** 1 means the match is played in legs only. */
  setsToWin: number;
}

/** One visit to the board as it was entered. */
export interface X01Turn {
  player: number;
  score: number;
  /** Darts thrown: 3, or fewer when the leg was finished early. */
  darts: number;
  /** Set when the thrower already knows it was a bust, e.g. a bot reaching 0 without a double. */
  bust?: boolean;
}

/** A turn after the rules were applied to it. */
export interface ResolvedTurn {
  player: number;
  entered: number;
  /** What counted: 0 for a bust. */
  scored: number;
  darts: number;
  bust: boolean;
  before: number;
  after: number;
  checkout: boolean;
  /** 0-based leg number over the whole match. */
  leg: number;
  /** 0-based number of this player's visit within the leg. */
  visit: number;
}

export interface X01State {
  remaining: number[];
  legs: number[];
  sets: number[];
  current: number;
  /** 0-based leg number over the whole match. */
  leg: number;
  /** Leg number within the current set, from 1. */
  legInSet: number;
  /** Set number, from 1. */
  set: number;
  opened: boolean[];
  winner: number | null;
  /** Who won each finished leg, in order. */
  legWinners: number[];
  history: ResolvedTurn[];
}

export function replayX01(config: X01Config, playerCount: number, turns: X01Turn[]): X01State {
  const fresh = () => Array.from({ length: playerCount }, () => config.start);
  const s: X01State = {
    remaining: fresh(),
    legs: Array(playerCount).fill(0),
    sets: Array(playerCount).fill(0),
    current: 0,
    leg: 0,
    legInSet: 1,
    set: 1,
    opened: Array(playerCount).fill(config.inRule === 'straight'),
    winner: null,
    legWinners: [],
    history: [],
  };
  const visits = Array(playerCount).fill(0);

  for (const t of turns) {
    if (s.winner !== null) break;
    const p = s.current;
    const before = s.remaining[p];
    let entered = t.score;
    if (!s.opened[p] && entered > 0) s.opened[p] = true;
    if (!s.opened[p]) entered = 0;

    const after = before - entered;
    const finished = !t.bust && after === 0 && checkoutRoute(before, config.outRule, t.darts) !== null;
    const bust = t.bust === true || after < 0 || (after === 0 && !finished) || (after === 1 && config.outRule !== 'single');

    s.history.push({
      player: p,
      entered: t.score,
      scored: bust ? 0 : entered,
      darts: t.darts,
      bust,
      before,
      after: bust ? before : after,
      checkout: finished,
      leg: s.leg,
      visit: visits[p],
    });
    visits[p]++;

    if (bust) {
      s.current = (p + 1) % playerCount;
      continue;
    }
    s.remaining[p] = after;
    if (!finished) {
      s.current = (p + 1) % playerCount;
      continue;
    }

    // Leg won.
    s.legWinners.push(p);
    s.legs[p]++;
    if (s.legs[p] >= config.legsToWin) {
      s.sets[p]++;
      if (s.sets[p] >= config.setsToWin) {
        s.winner = p;
        break;
      }
      s.legs = Array(playerCount).fill(0);
      s.set++;
      s.legInSet = 1;
    } else {
      s.legInSet++;
    }
    s.leg++;
    s.remaining = fresh();
    s.opened = Array(playerCount).fill(config.inRule === 'straight');
    visits.fill(0);
    s.current = s.leg % playerCount;
  }
  return s;
}

export type TurnCheck =
  | { ok: false; reason: string }
  | { ok: true; finishes: boolean; bust: boolean; minDarts: number };

/** What a score would do for the player at the board, before it is entered. */
export function checkTurn(config: X01Config, state: X01State, score: number): TurnCheck {
  if (!isPossibleScore(score)) return { ok: false, reason: `${score} kan niet met drie pijlen.` };
  const p = state.current;
  const before = state.remaining[p];
  const counted = state.opened[p] || score > 0 ? score : 0;
  const after = before - counted;
  const minDarts = after === 0 ? minDartsToFinish(before, config.outRule) : null;
  const finishes = after === 0 && minDarts !== null;
  const bust = after < 0 || (after === 0 && !finishes) || (after === 1 && config.outRule !== 'single');
  return { ok: true, finishes, bust, minDarts: minDarts ?? 3 };
}

/** Whether the player at the board could finish this visit. */
export function onFinish(config: X01Config, remaining: number): boolean {
  return remaining <= maxCheckout(config.outRule) && checkoutRoute(remaining, config.outRule) !== null;
}

export const OUT_LABEL: Record<OutRule, string> = { double: 'dubbel uit', master: 'master uit', single: 'enkel uit' };

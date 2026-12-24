import { checkoutRoute, doubleChances, isPossibleScore, maxCheckout, minDartsToFinish, type OutRule } from './checkout';

export type InRule = 'straight' | 'double';

export interface X01Config {
  start: number;
  inRule: InRule;
  outRule: OutRule;
  /** Legs needed to win a set (or the match when setsToWin is 1). */
  legsToWin: number;
  /** 1 means the match is played in legs only. */
  setsToWin: number;
  /** Set up as sets: only so the setup opens on Sets again when it was one set, which plays like legs. */
  bySets?: boolean;
  /** The players take turns starting a set. Missing in matches from before that: the legs just went on rotating. */
  altSets?: true;
}

/** One visit to the board as it was entered. */
export interface X01Turn {
  player: number;
  score: number;
  /** Darts thrown: 3, or fewer when the leg was finished early. */
  darts: number;
  /** Set when the thrower already knows it was a bust, e.g. a bot reaching 0 without a double. */
  bust?: boolean;
  /** Darts thrown at a finishing double this visit, when known. */
  dbl?: number;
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
  /** Darts thrown at a finishing double, when known. */
  dbl?: number;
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
      dbl: t.dbl,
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
    s.current = (config.altSets ? s.set - 1 + (s.legInSet - 1) : s.leg) % playerCount;
  }
  return s;
}

export type TurnCheck = { ok: false; reason: string } | { ok: true; finishes: boolean; bust: boolean; minDarts: number };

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

export type EditResult = { ok: true; turns: X01Turn[] } | { ok: false; reason: string };

/**
 * Change the score of one visit already entered. Allowed only when every leg still ends on the same visit
 * with the same winner, so nothing after it has to be thrown again.
 */
export function editTurn(config: X01Config, playerCount: number, turns: X01Turn[], index: number, score: number): EditResult {
  if (!isPossibleScore(score)) return { ok: false, reason: `${score} kan niet met drie pijlen.` };
  const old = turns[index];
  if (!old) return { ok: false, reason: 'Die beurt bestaat niet.' };
  const was = replayX01(config, playerCount, turns);
  const before = was.history[index].before;
  const after = before - score;

  // Keep the darts and double count only where they still make sense.
  const min = after === 0 ? minDartsToFinish(before, config.outRule) : null;
  const darts = min !== null ? Math.max(old.darts, min) : 3;
  const most = doubleChances(before, config.outRule);
  const changed: X01Turn = { player: old.player, score, darts };
  if (old.dbl !== undefined && most > 0) {
    const floor = min !== null ? 1 : 0;
    const top = min !== null ? Math.min(most, darts - (min - 1)) : most;
    changed.dbl = Math.max(floor, Math.min(old.dbl, top));
  }

  const next = [...turns.slice(0, index), changed, ...turns.slice(index + 1)];
  const now = replayX01(config, playerCount, next);
  const sameShape =
    now.history.length === was.history.length &&
    now.winner === was.winner &&
    now.legWinners.join() === was.legWinners.join() &&
    now.history.every((t, i) => t.player === was.history[i].player && t.checkout === was.history[i].checkout);
  if (!sameShape) return { ok: false, reason: 'Dan verandert wie de leg uitgooit. Draai de beurten terug om dat te herstellen.' };
  // Later visits now start from other numbers: keep their double counts within what was possible.
  const fixed = next.map((turn, i) => {
    if (i <= index || turn.dbl === undefined) return turn;
    const h = now.history[i];
    const top = doubleChances(h.before, config.outRule);
    const dbl = Math.max(h.checkout ? 1 : 0, Math.min(turn.dbl, top));
    return dbl === turn.dbl ? turn : { ...turn, dbl };
  });
  return { ok: true, turns: fixed };
}

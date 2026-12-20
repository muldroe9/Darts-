/**
 * Two training games entered per visit, like Bob's 27: 121 (checkout training) and Scoren (scoring training).
 * Players take turns, one attempt or visit each per round.
 */

/* ---------- 121 ---------- */

export interface CheckoutConfig {
  /** The first finish to go for. */
  start: 61 | 81 | 121;
  /** Attempts per player, nine darts each. */
  attempts: 10 | 20;
}

/** The highest finish there is. */
export const CHECKOUT_TOP = 170;

export interface CheckoutState {
  /** The finish each player goes for next. */
  target: number[];
  /** Highest finish checked out, 0 for none yet. */
  best: number[];
  outs: number[];
  attempts: number[];
  /** Visits used: three for each failed attempt, the visit of the finish for a good one. */
  visits: number[];
  /** Attempt index, from 0. */
  round: number;
  current: number;
  over: boolean;
  winner: number | null;
}

/**
 * Each entry is the visit (1, 2 or 3) in which the finish was thrown, or 0 when nine darts were not enough.
 * Out goes one finish higher (up to 170), not out one lower, never below the start.
 */
export function replayCheckout(c: CheckoutConfig, n: number, entries: number[]): CheckoutState {
  const s: CheckoutState = {
    target: Array(n).fill(c.start),
    best: Array(n).fill(0),
    outs: Array(n).fill(0),
    attempts: Array(n).fill(0),
    visits: Array(n).fill(0),
    round: 0,
    current: 0,
    over: false,
    winner: null,
  };
  for (const e of entries) {
    if (s.over) break;
    const p = s.current;
    const visit = Math.max(0, Math.min(3, Math.round(e)));
    s.attempts[p]++;
    if (visit) {
      s.outs[p]++;
      s.visits[p] += visit;
      s.best[p] = Math.max(s.best[p], s.target[p]);
      s.target[p] = Math.min(CHECKOUT_TOP, s.target[p] + 1);
    } else {
      s.visits[p] += 3;
      s.target[p] = Math.max(c.start, s.target[p] - 1);
    }
    if (p + 1 < n) s.current = p + 1;
    else {
      s.current = 0;
      s.round++;
      if (s.round >= c.attempts) s.over = true;
    }
  }
  if (s.over) s.winner = bestOf(s.outs, s.best);
  return s;
}

/* ---------- Scoren ---------- */

export interface ScoringConfig {
  /** Visits per player. */
  visits: 10 | 20;
}

export interface ScoringState {
  total: number[];
  thrown: number[];
  /** Best single visit. */
  top: number[];
  s60: number[];
  s100: number[];
  s140: number[];
  s180: number[];
  /** Visit index, from 0. */
  round: number;
  current: number;
  over: boolean;
  winner: number | null;
}

/** Each entry is the score of one visit of three darts. */
export function replayScoring(c: ScoringConfig, n: number, scores: number[]): ScoringState {
  const zero = () => Array(n).fill(0);
  const s: ScoringState = {
    total: zero(),
    thrown: zero(),
    top: zero(),
    s60: zero(),
    s100: zero(),
    s140: zero(),
    s180: zero(),
    round: 0,
    current: 0,
    over: false,
    winner: null,
  };
  for (const v of scores) {
    if (s.over) break;
    const p = s.current;
    const x = Math.max(0, Math.min(180, Math.round(v)));
    s.total[p] += x;
    s.thrown[p]++;
    s.top[p] = Math.max(s.top[p], x);
    if (x === 180) s.s180[p]++;
    else if (x >= 140) s.s140[p]++;
    else if (x >= 100) s.s100[p]++;
    else if (x >= 60) s.s60[p]++;
    if (p + 1 < n) s.current = p + 1;
    else {
      s.current = 0;
      s.round++;
      if (s.round >= c.visits) s.over = true;
    }
  }
  if (s.over) s.winner = bestOf(s.total, s.top);
  return s;
}

/** Average per visit of three darts. */
export const scoringAverage = (s: ScoringState, p: number) => (s.thrown[p] ? s.total[p] / s.thrown[p] : 0);

/** Highest first, then the tiebreak, then the earlier player. */
function bestOf(score: number[], tiebreak: number[]): number {
  let best = 0;
  for (let i = 1; i < score.length; i++) {
    if (score[i] > score[best] || (score[i] === score[best] && tiebreak[i] > tiebreak[best])) best = i;
  }
  return best;
}

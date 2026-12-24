/**
 * Rules for the practice and party games: Rond de klok, Bob's 27, Shanghai and Killer.
 * Like X01 and Cricket, every game is a list of events that a pure function replays.
 */

/** One dart. `mult` is 0 for a miss, else 1 (single), 2 (double) or 3 (triple). Killer adds `target`. */
export type GameDart = { kind: 'dart'; mult: 0 | 1 | 2 | 3; target?: number };
export type GameEvent = GameDart | { kind: 'end' };

/** Turn bookkeeping shared by the per-dart games. */
interface Turns {
  current: number;
  /** Darts thrown in the visit at the board. */
  dartsThisTurn: GameDart[];
  round: number;
  winner: number | null;
}

/** The next player who is still in, after `from`. Counts a new round when it wraps past the end. */
function nextPlayer(from: number, out: boolean[]): { next: number; wrapped: boolean } {
  const n = out.length;
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (!out[i]) return { next: i, wrapped: from + k >= n };
  }
  return { next: from, wrapped: false };
}

const firstIn = (out: boolean[]) =>
  Math.max(
    0,
    out.findIndex((o) => !o),
  );

/* ---------- Rond de klok ---------- */

export type ClockHit = 'single' | 'double' | 'triple';

export interface ClockConfig {
  /** Which ring counts as a hit. */
  hit: ClockHit;
  /** With singles: a double moves you two numbers on, a triple three. */
  jumps: boolean;
  /** Finish on the bull after 20. */
  bull: boolean;
}

export interface ClockState extends Turns {
  /** Index of the next target per player: 0 is the 1, 19 the 20, 20 the bull. */
  target: number[];
  darts: number[];
  hits: number[];
  finished: boolean[];
  /** Per player and target: the darts thrown at it and how many hit. */
  tally: { darts: number; hits: number }[][];
}

export const clockLast = (c: ClockConfig) => (c.bull && c.hit !== 'triple' ? 20 : 19);

export function clockLabel(c: ClockConfig, index: number): string {
  const n = index === 20 ? 'Bull' : String(index + 1);
  if (index === 20) return c.hit === 'double' ? 'Bull (50)' : 'Bull';
  return c.hit === 'double' ? `D${n}` : c.hit === 'triple' ? `T${n}` : n;
}

export function replayClock(c: ClockConfig, n: number, events: GameEvent[]): ClockState {
  const s: ClockState = {
    target: Array(n).fill(0),
    darts: Array(n).fill(0),
    hits: Array(n).fill(0),
    finished: Array(n).fill(false),
    tally: Array.from({ length: n }, () => Array.from({ length: 21 }, () => ({ darts: 0, hits: 0 }))),
    current: 0,
    dartsThisTurn: [],
    round: 1,
    winner: null,
  };
  const last = clockLast(c);
  // Someone who is round still lets the rest of that round throw, so everyone has had as many turns.
  // Then the fewest darts wins; on equal darts the earlier seat.
  const settle = () => {
    let best = -1;
    s.finished.forEach((f, i) => {
      if (f && (best < 0 || s.darts[i] < s.darts[best])) best = i;
    });
    s.winner = best;
  };
  const pass = () => {
    const { next, wrapped } = nextPlayer(s.current, s.finished);
    if (s.finished.some(Boolean) && (wrapped || s.finished[next])) return settle();
    s.current = next;
    s.dartsThisTurn = [];
    if (wrapped) s.round++;
  };
  for (const e of events) {
    if (s.winner !== null) break;
    if (e.kind === 'end') {
      pass();
      continue;
    }
    const p = s.current;
    s.dartsThisTurn.push(e);
    s.darts[p]++;
    const onBull = s.target[p] === 20;
    const aimed = s.tally[p][s.target[p]];
    aimed.darts++;
    const counts = c.hit === 'single' ? e.mult >= 1 : onBull ? e.mult >= 1 : e.mult === (c.hit === 'double' ? 2 : 3);
    if (counts) {
      s.hits[p]++;
      aimed.hits++;
      const step = c.hit === 'single' && c.jumps && !onBull ? e.mult : 1;
      const next = s.target[p] + step;
      // Jumps never skip the bull, and never run past the end.
      s.target[p] = Math.min(next, last + 1);
      if (c.bull && last === 20 && s.target[p] > 19 && !onBull) s.target[p] = 20;
      if (s.target[p] > last) {
        s.finished[p] = true;
        pass();
        continue;
      }
    }
    if (s.dartsThisTurn.length >= 3) pass();
  }
  return s;
}

/* ---------- Bob's 27 ---------- */

export interface Bobs27Config {
  /** End with a round at the bull (each hit 50). */
  bull: boolean;
}

export interface Bobs27State {
  score: number[];
  out: boolean[];
  /** Doubles hit and thrown per player. */
  hits: number[];
  thrown: number[];
  /** Hits per round and player, in order: the first is D1. */
  perRound: number[][];
  /** Round index: 0 is D1, 19 is D20, 20 the bull. */
  round: number;
  current: number;
  over: boolean;
  winner: number | null;
}

export const bobsRounds = (c: Bobs27Config) => (c.bull ? 21 : 20);
export const bobsTarget = (round: number) => (round === 20 ? 25 : round + 1);
export const bobsLabel = (round: number) => (round === 20 ? 'Bull' : `D${round + 1}`);

/** Each entry is how many of the three darts hit the double of the round, for whoever was at the board. */
export function replayBobs27(c: Bobs27Config, n: number, visits: number[]): Bobs27State {
  const s: Bobs27State = {
    score: Array(n).fill(27),
    out: Array(n).fill(false),
    hits: Array(n).fill(0),
    thrown: Array(n).fill(0),
    perRound: Array.from({ length: n }, () => []),
    round: 0,
    current: 0,
    over: false,
    winner: null,
  };
  const rounds = bobsRounds(c);
  for (const h of visits) {
    if (s.over) break;
    const p = s.current;
    const value = bobsTarget(s.round) * 2;
    const hits = Math.max(0, Math.min(3, h));
    s.score[p] += hits ? hits * value : -value;
    s.hits[p] += hits;
    s.thrown[p] += 3;
    s.perRound[p].push(hits);
    if (s.score[p] <= 0) s.out[p] = true;
    const { next, wrapped } = nextPlayer(p, s.out);
    if (s.out.every(Boolean)) s.over = true;
    else if (wrapped || next <= p) {
      s.round++;
      s.current = firstIn(s.out);
      if (s.round >= rounds) s.over = true;
    } else s.current = next;
  }
  if (s.over) s.winner = rank(s.score, s.hits);
  return s;
}

/** Highest score wins; a tie goes to more hits, then to the earlier player. */
function rank(score: number[], tiebreak: number[]): number {
  let best = 0;
  for (let i = 1; i < score.length; i++) {
    if (score[i] > score[best] || (score[i] === score[best] && tiebreak[i] > tiebreak[best])) best = i;
  }
  return best;
}

/* ---------- Shanghai ---------- */

export interface ShanghaiConfig {
  /** Rounds at 1 up to this number. */
  rounds: 7 | 10 | 20;
}

export interface ShanghaiState extends Turns {
  points: number[];
  hits: number[];
  darts: number[];
  /** Number aimed at this round; 25 during a bull-off after a tie. */
  target: number;
  shanghai: number | null;
  bullOff: boolean;
  /** During a bull-off, who is still in it. */
  contenders: boolean[];
}

export function replayShanghai(c: ShanghaiConfig, n: number, events: GameEvent[]): ShanghaiState {
  const s: ShanghaiState = {
    points: Array(n).fill(0),
    hits: Array(n).fill(0),
    darts: Array(n).fill(0),
    current: 0,
    dartsThisTurn: [],
    round: 1,
    winner: null,
    target: 1,
    shanghai: null,
    bullOff: false,
    contenders: Array(n).fill(true),
  };
  const pass = () => {
    const skip = s.contenders.map((c) => !c);
    const { wrapped, next } = nextPlayer(s.current, skip);
    s.current = next;
    s.dartsThisTurn = [];
    if (!wrapped) return;
    s.round++;
    if (s.round <= c.rounds) {
      s.target = s.round;
      return;
    }
    // After the last round: the highest score wins; the leaders settle a tie at the bull.
    const top = Math.max(...s.points.filter((_, i) => s.contenders[i]));
    const leaders = s.points.map((x, i) => s.contenders[i] && x === top);
    if (leaders.filter(Boolean).length === 1) s.winner = leaders.indexOf(true);
    else {
      s.bullOff = true;
      s.target = 25;
      s.contenders = leaders;
      s.current = leaders.indexOf(true);
    }
  };
  for (const e of events) {
    if (s.winner !== null) break;
    if (e.kind === 'end') {
      pass();
      continue;
    }
    const p = s.current;
    s.dartsThisTurn.push(e);
    s.darts[p]++;
    const mult = s.target === 25 ? Math.min(e.mult, 2) : e.mult;
    if (mult) {
      s.hits[p]++;
      s.points[p] += s.target * mult;
    }
    // Single, double and triple of the number in one visit wins on the spot.
    const m = new Set(s.dartsThisTurn.map((d) => d.mult));
    if (s.target !== 25 && m.has(1) && m.has(2) && m.has(3)) {
      s.shanghai = p;
      s.winner = p;
      break;
    }
    if (s.dartsThisTurn.length >= 3) pass();
  }
  return s;
}

/* ---------- Killer ---------- */

export interface KillerConfig {
  lives: 3 | 5;
  /** Each player's number, given out at random when the match starts. */
  numbers: number[];
}

export interface KillerState extends Turns {
  lives: number[];
  killer: boolean[];
  out: boolean[];
  /** Lives taken from others, per player. */
  taken: number[];
  darts: number[];
}

/** Darts hit the double of a player's number: `target` is that player, or absent for a miss. */
export function replayKiller(c: KillerConfig, n: number, events: GameEvent[]): KillerState {
  const s: KillerState = {
    lives: Array(n).fill(c.lives),
    killer: Array(n).fill(false),
    out: Array(n).fill(false),
    taken: Array(n).fill(0),
    darts: Array(n).fill(0),
    current: 0,
    dartsThisTurn: [],
    round: 1,
    winner: null,
  };
  const pass = () => {
    const { next, wrapped } = nextPlayer(s.current, s.out);
    s.current = next;
    s.dartsThisTurn = [];
    if (wrapped) s.round++;
  };
  for (const e of events) {
    if (s.winner !== null) break;
    if (e.kind === 'end') {
      pass();
      continue;
    }
    const p = s.current;
    s.dartsThisTurn.push(e);
    s.darts[p]++;
    const t = e.mult === 2 ? e.target : undefined;
    if (t !== undefined && t >= 0 && t < n && !s.out[t]) {
      if (!s.killer[p]) {
        // Your own double makes you a killer; other doubles do nothing yet.
        if (t === p) s.killer[p] = true;
      } else {
        s.lives[t]--;
        if (t !== p) s.taken[p]++;
        if (s.lives[t] <= 0) s.out[t] = true;
      }
    }
    const left = s.out.map((o, i) => (o ? -1 : i)).filter((i) => i >= 0);
    if (left.length === 1) {
      s.winner = left[0];
      break;
    }
    if (s.out[p] || s.dartsThisTurn.length >= 3) pass();
  }
  return s;
}

/** Hand out different random numbers from 1 to 20. */
export function dealNumbers(n: number, rng: () => number = Math.random): number[] {
  const pool = Array.from({ length: 20 }, (_, i) => i + 1);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

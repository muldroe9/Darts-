export const TARGETS = [20, 19, 18, 17, 16, 15, 25] as const;
export type Target = (typeof TARGETS)[number];

/** In a race nobody scores points: the first with everything closed wins. */
export type CricketVariant = 'standard' | 'race' | 'cutthroat';

export interface CricketConfig {
  variant: CricketVariant;
  legsToWin: number;
}

/** A dart, or the player ending a visit early. Target 0 is a miss. */
export type CricketEvent = { kind: 'dart'; target: Target | 0; mult: 1 | 2 | 3 } | { kind: 'end' };

export interface CricketState {
  /** marks[player][targetIndex], capped at 3. */
  marks: number[][];
  points: number[];
  legs: number[];
  current: number;
  /** Darts thrown in the visit at the board. */
  dartsThisTurn: { target: Target | 0; mult: number; marks: number }[];
  leg: number;
  /** Visit round within the leg, from 1. */
  round: number;
  winner: number | null;
  legWinners: number[];
  /** All marks scored over the match, for marks per round. */
  totalMarks: number[];
  totalVisits: number[];
  /** Marks of each finished visit, per player. */
  visitMarks: number[][];
  /** Visits the winner needed, per leg. */
  legVisits: number[];
}

export function targetLabel(t: Target | 0, mult = 1): string {
  if (t === 0) return 'Mis';
  if (t === 25) return mult === 2 ? 'Bull' : '25';
  return mult === 3 ? `T${t}` : mult === 2 ? `D${t}` : `${t}`;
}

export function replayCricket(config: CricketConfig, playerCount: number, events: CricketEvent[]): CricketState {
  const freshMarks = () => Array.from({ length: playerCount }, () => TARGETS.map(() => 0));
  const s: CricketState = {
    marks: freshMarks(),
    points: Array(playerCount).fill(0),
    legs: Array(playerCount).fill(0),
    current: 0,
    dartsThisTurn: [],
    leg: 0,
    round: 1,
    winner: null,
    legWinners: [],
    totalMarks: Array(playerCount).fill(0),
    totalVisits: Array(playerCount).fill(0),
    visitMarks: Array.from({ length: playerCount }, () => []),
    legVisits: [],
  };
  let visitsInLeg = 0;

  const countVisit = () => {
    s.totalVisits[s.current]++;
    s.visitMarks[s.current].push(visitTotal(s.dartsThisTurn));
  };

  const endVisit = () => {
    countVisit();
    visitsInLeg++;
    s.dartsThisTurn = [];
    s.current = (s.current + 1) % playerCount;
    s.round = Math.floor(visitsInLeg / playerCount) + 1;
  };

  const hasWon = (p: number) => {
    if (s.marks[p].some((m) => m < 3)) return false;
    const others = s.points.filter((_, i) => i !== p);
    if (others.length === 0 || config.variant === 'race') return true;
    return config.variant === 'standard' ? s.points[p] >= Math.max(...others) : s.points[p] <= Math.min(...others);
  };

  for (const e of events) {
    if (s.winner !== null) break;
    const p = s.current;
    if (e.kind === 'end') {
      endVisit();
      continue;
    }
    const dart = { target: e.target, mult: e.mult, marks: 0 };
    s.dartsThisTurn.push(dart);
    if (e.target !== 0) {
      const ti = TARGETS.indexOf(e.target);
      const hits = e.target === 25 ? Math.min(e.mult, 2) : e.mult;
      const before = s.marks[p][ti];
      const extra = Math.max(0, before + hits - 3);
      s.marks[p][ti] = Math.min(3, before + hits);
      // In a race a hit past the third is worth nothing, so it is no mark either.
      dart.marks = config.variant === 'race' ? hits - Math.min(hits, extra) : hits;
      s.totalMarks[p] += dart.marks;
      if (extra > 0 && config.variant !== 'race') {
        const value = extra * e.target;
        if (config.variant === 'standard') {
          const open = s.marks.some((m, i) => i !== p && m[ti] < 3);
          if (open) s.points[p] += value;
        } else {
          s.marks.forEach((m, i) => {
            if (i !== p && m[ti] < 3) s.points[i] += value;
          });
        }
      }
    }

    if (hasWon(p)) {
      countVisit();
      s.legWinners.push(p);
      // Everybody before the winner in the order threw as often, so the round is what the leg took.
      s.legVisits.push(s.round);
      s.legs[p]++;
      if (s.legs[p] >= config.legsToWin) {
        s.winner = p;
        s.dartsThisTurn = [];
        break;
      }
      s.leg++;
      s.marks = freshMarks();
      s.points = Array(playerCount).fill(0);
      s.dartsThisTurn = [];
      visitsInLeg = 0;
      s.round = 1;
      s.current = s.leg % playerCount;
      continue;
    }
    if (s.dartsThisTurn.length >= 3) endVisit();
  }
  return s;
}

/** Which numbers a player can still do something with: in a race a number is done once they closed it. */
export function isDone(config: Pick<CricketConfig, 'variant'>, s: CricketState, player: number, t: Target): boolean {
  const ti = TARGETS.indexOf(t);
  return config.variant === 'race' ? s.marks[player][ti] >= 3 : s.marks.every((m) => m[ti] >= 3);
}

export const closedCount = (s: CricketState, player: number): number => s.marks[player].filter((m) => m >= 3).length;

/** Everything closed and still no win: the points this player is short of it. */
export function shortOf(config: Pick<CricketConfig, 'variant'>, s: CricketState, player: number): number {
  if (config.variant === 'race' || closedCount(s, player) < TARGETS.length) return 0;
  const others = s.points.filter((_, i) => i !== player);
  if (!others.length) return 0;
  return Math.max(
    0,
    config.variant === 'standard' ? Math.max(...others) - s.points[player] : s.points[player] - Math.min(...others),
  );
}

/** The marks of the darts of one visit. */
export const visitTotal = (darts: CricketState['dartsThisTurn']): number => darts.reduce((n, d) => n + d.marks, 0);

/** Marks per round over the match. */
export function marksPerRound(state: CricketState, player: number): number {
  const visits = state.totalVisits[player] + (state.current === player && state.dartsThisTurn.length ? 1 : 0);
  return visits ? state.totalMarks[player] / visits : 0;
}

export const TARGETS = [20, 19, 18, 17, 16, 15, 25] as const;
export type Target = (typeof TARGETS)[number];

export type CricketVariant = 'standard' | 'cutthroat';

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
  dartsThisTurn: { target: Target | 0; mult: number }[];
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
    if (others.length === 0) return true;
    return config.variant === 'standard' ? s.points[p] >= Math.max(...others) : s.points[p] <= Math.min(...others);
  };

  for (const e of events) {
    if (s.winner !== null) break;
    const p = s.current;
    if (e.kind === 'end') {
      endVisit();
      continue;
    }
    s.dartsThisTurn.push({ target: e.target, mult: e.mult });
    if (e.target !== 0) {
      const ti = TARGETS.indexOf(e.target);
      const hits = e.target === 25 ? Math.min(e.mult, 2) : e.mult;
      const before = s.marks[p][ti];
      const extra = Math.max(0, before + hits - 3);
      s.marks[p][ti] = Math.min(3, before + hits);
      s.totalMarks[p] += hits;
      if (extra > 0) {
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

/** The marks of the darts of one visit; the bull has no triple. */
export const visitTotal = (darts: CricketState['dartsThisTurn']): number =>
  darts.reduce((n, d) => n + (d.target === 0 ? 0 : d.target === 25 ? Math.min(d.mult, 2) : d.mult), 0);

/** Marks per round over the match. */
export function marksPerRound(state: CricketState, player: number): number {
  const visits = state.totalVisits[player] + (state.current === player && state.dartsThisTurn.length ? 1 : 0);
  return visits ? state.totalMarks[player] / visits : 0;
}

/**
 * Checkout routes: the darts to throw to finish a remaining score.
 *
 * Every candidate route is scored on how comfortable it is to throw
 * (favourite trebles to set up, favourite doubles to finish on) and the
 * cheapest route with the fewest darts wins.
 */

export type OutRule = 'double' | 'master' | 'single';

export interface Dart {
  /** Label as a darter says it: "T20", "D16", "19", "25", "BULL". */
  label: string;
  value: number;
}

interface Weighted extends Dart {
  cost: number;
}

function trebleCost(n: number): number {
  if (n >= 19) return 0;
  if (n >= 16) return 1;
  if (n >= 14) return 2;
  return 3;
}

function doubleCost(n: number): number {
  if (n === 20 || n === 16) return 0;
  if (n === 18 || n === 12 || n === 10 || n === 8) return 1;
  if (n <= 3) return 5;
  return 3;
}

const SETUPS: Weighted[] = [];
for (let n = 20; n >= 1; n--) {
  SETUPS.push({ label: `T${n}`, value: 3 * n, cost: trebleCost(n) });
  SETUPS.push({ label: `${n}`, value: n, cost: 1 });
  SETUPS.push({ label: `D${n}`, value: 2 * n, cost: 4 });
}
SETUPS.push({ label: '25', value: 25, cost: 4 });
SETUPS.push({ label: 'BULL', value: 50, cost: 5 });

function finishersFor(rule: OutRule): Weighted[] {
  const out: Weighted[] = [];
  for (let n = 20; n >= 1; n--) out.push({ label: `D${n}`, value: 2 * n, cost: doubleCost(n) });
  out.push({ label: 'BULL', value: 50, cost: 4 });
  if (rule === 'master' || rule === 'single') {
    for (let n = 20; n >= 1; n--) out.push({ label: `T${n}`, value: 3 * n, cost: trebleCost(n) + 2 });
  }
  if (rule === 'single') {
    for (let n = 20; n >= 1; n--) out.push({ label: `${n}`, value: n, cost: 0 });
    out.push({ label: '25', value: 25, cost: 2 });
  }
  return out;
}

const FINISHERS: Record<OutRule, Weighted[]> = {
  double: finishersFor('double'),
  master: finishersFor('master'),
  single: finishersFor('single'),
};

const cache = new Map<string, Dart[] | null>();

/** Highest score that can be finished in three darts for a rule. */
export function maxCheckout(rule: OutRule): number {
  return rule === 'double' ? 170 : 180;
}

/**
 * The best route to finish `remaining` with at most `darts` darts,
 * or null when it cannot be done. With `on`, only routes that end on that
 * finishing bed ("D16") count.
 */
export function checkoutRoute(remaining: number, rule: OutRule = 'double', darts = 3, on?: string): Dart[] | null {
  if (remaining < 1 || remaining > maxCheckout(rule) || darts < 1) return null;
  const key = `${rule}:${remaining}:${darts}:${on ?? ''}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  const finishers = on ? FINISHERS[rule].filter((f) => f.label === on) : FINISHERS[rule];
  let best: Weighted[] | null = null;
  let bestCost = Infinity;

  for (const f of finishers) {
    if (f.value === remaining && f.cost < bestCost) {
      best = [f];
      bestCost = f.cost;
    }
  }
  if (!best && darts >= 2) {
    for (const a of SETUPS) {
      for (const f of finishers) {
        const cost = a.cost + f.cost;
        if (a.value + f.value === remaining && cost < bestCost) {
          best = [a, f];
          bestCost = cost;
        }
      }
    }
  }
  if (!best && darts >= 3) {
    for (const a of SETUPS) {
      for (const b of SETUPS) {
        if (b.value > a.value) continue;
        const need = remaining - a.value - b.value;
        if (need < 1) continue;
        for (const f of finishers) {
          const cost = a.cost + b.cost + f.cost;
          if (f.value === need && cost < bestCost) {
            best = [a, b, f];
            bestCost = cost;
          }
        }
      }
    }
  }

  const route = best ? best.map(({ label, value }) => ({ label, value })) : null;
  cache.set(key, route);
  return route;
}

/** Fewest darts needed to finish, or null when it cannot be done in three. */
export function minDartsToFinish(remaining: number, rule: OutRule = 'double'): number | null {
  for (let d = 1; d <= 3; d++) if (checkoutRoute(remaining, rule, d)) return d;
  return null;
}

/** How a label looks on the screen. */
export const dartText = (label: string) => (label === 'BULL' ? 'Bull' : label);

/** Three-dart totals that cannot be thrown. */
const IMPOSSIBLE = new Set([163, 166, 169, 172, 173, 175, 176, 178, 179]);

export function isPossibleScore(score: number): boolean {
  return Number.isInteger(score) && score >= 0 && score <= 180 && !IMPOSSIBLE.has(score);
}

/**
 * The most darts a player can have thrown at a finishing double in one visit that starts on `remaining`:
 * 0 when no finish was on, 3 when it was a one-dart finish. Single out has no finishing double: always 0.
 */
export function doubleChances(remaining: number, rule: OutRule = 'double'): number {
  if (rule === 'single') return 0;
  const d = minDartsToFinish(remaining, rule);
  return d === null ? 0 : 4 - d;
}

/** Every score one dart can make, a miss included. */
const ONE_DART = [
  ...new Set([0, 25, 50, ...Array.from({ length: 20 }, (_, i) => [i + 1, 2 * (i + 1), 3 * (i + 1)]).flat()]),
].sort((a, b) => a - b);

const visitCache = new Map<string, number>();

/**
 * The most darts that can have gone at a finishing double in a visit that starts on `start`, scores `score`
 * with `darts` darts, and finishes or not. A dart counts when the score left before it could be finished with
 * that one dart. From 120, scoring 40 never leaves a finish on, so that is 0; from 100, scoring 60 can be T20
 * and two misses at D20, so 2.
 */
export function doubleChancesIn(start: number, score: number, darts: number, rule: OutRule, finished: boolean): number {
  if (rule === 'single') return 0;
  const key = `${rule}:${start}:${score}:${darts}:${finished ? 1 : 0}`;
  const kept = visitCache.get(key);
  if (kept !== undefined) return kept;
  const onDouble = (rem: number) => checkoutRoute(rem, rule, 1) !== null;
  let best = 0;
  const go = (i: number, rem: number, scored: number, k: number) => {
    const at = onDouble(rem) ? 1 : 0;
    if (finished && i === darts - 1) {
      // The last dart is the finishing one, so the score left is a one-dart finish.
      if (at) best = Math.max(best, k + 1);
      return;
    }
    if (i === darts) {
      if (scored === score) best = Math.max(best, k);
      return;
    }
    for (const v of ONE_DART) {
      if (scored + v > score) break;
      // Before the end of the visit the score left stays playable: not finished, not bust.
      if (rem - v < 2) break;
      go(i + 1, rem - v, scored + v, k + at);
    }
  };
  if (darts >= 1 && (!finished || score === start)) go(0, start, 0, 0);
  visitCache.set(key, best);
  return best;
}

export interface RoutePlan {
  darts: Dart[];
  /** 'out' when the darts finish, 'bust' when the first dart busts, 'none' when no finish is left. */
  outcome: 'out' | 'bust' | 'none';
}

/** Can a dart with this label finish a leg under the rule? */
export function isFinisher(dart: Dart, rule: OutRule): boolean {
  if (dart.value === 0) return false;
  if (rule === 'single') return true;
  if (dart.label === 'BULL' || dart.label.startsWith('D')) return true;
  return rule === 'master' && dart.label.startsWith('T');
}

/** The route when the first dart is (or will be) `first`: the rest is worked out for the darts after it. */
export function routeAfter(remaining: number, rule: OutRule, first: Dart, darts = 3): RoutePlan {
  const left = remaining - first.value;
  if (left === 0) return { darts: [first], outcome: isFinisher(first, rule) ? 'out' : 'bust' };
  if (left < 0 || (left === 1 && rule !== 'single')) return { darts: [first], outcome: 'bust' };
  const rest = checkoutRoute(left, rule, darts - 1);
  return rest ? { darts: [first, ...rest], outcome: 'out' } : { darts: [first], outcome: 'none' };
}

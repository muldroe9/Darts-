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

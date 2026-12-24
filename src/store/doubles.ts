import { bobsLabel, clockLast } from '../game/party';
import { replay } from './match';
import { myIndex } from './me';
import type { Match } from './storage';

/** The darts the owner threw at one double. */
export interface DoubleStat {
  /** 0 is D1, 19 is D20, 20 the bull. */
  index: number;
  label: string;
  darts: number;
  hits: number;
}

/** Three games of Bob's 27. With fewer darts a double says more about luck than about the thrower. */
export const ENOUGH = 9;

export const pctOf = (d: { darts: number; hits: number }) => (d.darts ? Math.round((d.hits / d.darts) * 100) : 0);

/**
 * Every double from D1 to the bull, from the games where each dart is known to be aimed at one double:
 * Bob's 27 and Rond de klok on doubles. X01 only knows how many darts went at a double, not at which.
 */
export function doubleTotals(history: Match[], name: string): DoubleStat[] {
  const out: DoubleStat[] = Array.from({ length: 21 }, (_, index) => ({ index, label: bobsLabel(index), darts: 0, hits: 0 }));
  for (const m of history) {
    if (m.mode !== 'bobs27' && m.mode !== 'clock') continue;
    const me = myIndex(m, name);
    if (me === null) continue;
    if (m.mode === 'bobs27') {
      replay(m).perRound[me].forEach((hits, i) => {
        out[i].darts += 3;
        out[i].hits += hits;
      });
    } else if (m.config.hit === 'double') {
      replay(m)
        .tally[me].slice(0, clockLast(m.config) + 1)
        .forEach((t, i) => {
          out[i].darts += t.darts;
          out[i].hits += t.hits;
        });
    }
  }
  return out;
}

/**
 * The doubles that go best and worst, at most three each and never the same one in both. Each rate is pulled
 * toward the owner's own average by nine darts' worth, so 0 of 30 is weaker than 0 of 9.
 */
export function bestAndWorst(doubles: DoubleStat[]): { best: DoubleStat[]; worst: DoubleStat[] } {
  const sure = doubles.filter((d) => d.darts >= ENOUGH);
  const darts = sure.reduce((n, d) => n + d.darts, 0);
  const mean = darts ? sure.reduce((n, d) => n + d.hits, 0) / darts : 0;
  const rate = (d: DoubleStat) => (d.hits + mean * ENOUGH) / (d.darts + ENOUGH);
  const best = sure.filter((d) => rate(d) > mean).sort((a, b) => rate(b) - rate(a));
  const worst = sure.filter((d) => rate(d) < mean).sort((a, b) => rate(a) - rate(b));
  return { best: best.slice(0, 3), worst: worst.slice(0, 3) };
}

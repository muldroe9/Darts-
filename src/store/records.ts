import { myIndex, playerX01 } from './me';
import type { Match, X01Match } from './storage';

/** The owner's best in X01 before a match, over matches with the same start score and the same in and out. */
export interface Bests {
  /** The owner's seat in the match these are for. */
  player: number;
  finish: number;
  leg: number;
  average: number;
}

export interface PersonalRecord {
  kind: 'finish' | 'leg' | 'average';
  value: number;
  was: number;
}

/** Fewer matches than this and nearly everything would be a record. */
const MIN_MATCHES = 3;

const when = (m: Match) => m.finishedAt ?? Infinity;
const rules = (m: X01Match) => `${m.config.start} ${m.config.inRule} ${m.config.outRule}`;

/** Null when there is nothing to beat yet, or the owner does not play in this match. */
export function bestsBefore(history: Match[], m: Match, name: string): Bests | null {
  if (m.mode !== 'x01') return null;
  const player = myIndex(m, name);
  if (player === null) return null;
  const b: Bests = { player, finish: 0, leg: Infinity, average: 0 };
  let matches = 0;
  for (const x of history) {
    if (x.mode !== 'x01' || x.id === m.id || when(x) >= when(m) || rules(x) !== rules(m)) continue;
    const i = myIndex(x, name);
    if (i === null) continue;
    const st = playerX01(x, i);
    b.finish = Math.max(b.finish, st.highestFinish);
    b.leg = Math.min(b.leg, st.bestLeg ?? Infinity);
    if (x.stopped) continue;
    matches++;
    b.average = Math.max(b.average, st.average);
  }
  return matches >= MIN_MATCHES ? b : null;
}

/** What the owner did better in this match than ever before it. */
export function newRecords(history: Match[], m: Match, name: string): PersonalRecord[] {
  const b = bestsBefore(history, m, name);
  if (!b || m.mode !== 'x01') return [];
  const st = playerX01(m, b.player);
  const out: PersonalRecord[] = [];
  if (b.finish && st.highestFinish > b.finish) out.push({ kind: 'finish', value: st.highestFinish, was: b.finish });
  if (b.leg < Infinity && st.bestLeg !== null && st.bestLeg < b.leg) out.push({ kind: 'leg', value: st.bestLeg, was: b.leg });
  if (b.average && !m.stopped && st.average > b.average) out.push({ kind: 'average', value: st.average, was: b.average });
  return out;
}

/** What to say on the board when a leg just won by the owner is a record, or null. */
export function legRecord(b: Bests | null, player: number, legs: { finish: number; darts: number }[]): string | null {
  const now = legs[legs.length - 1];
  if (!b || !now || player !== b.player) return null;
  const before = legs.slice(0, -1);
  const finish = b.finish > 0 && now.finish > Math.max(b.finish, ...before.map((l) => l.finish));
  const leg = b.leg < Infinity && now.darts < Math.min(b.leg, ...before.map((l) => l.darts));
  if (finish && leg) return `${now.finish} uit in ${now.darts} pijlen: je hoogste finish en je beste leg`;
  if (finish) return `${now.finish} uit, je hoogste finish`;
  if (leg) return `Leg in ${now.darts} pijlen, je beste`;
  return null;
}

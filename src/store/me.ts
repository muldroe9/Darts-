import { levelOf } from '../game/bot';
import { marksPerRound, visitTotal } from '../game/cricket';
import { x01Stats, type X01Stats } from '../game/stats';
import { scoringAverage } from '../game/training';
import { isBot, replay, winnerOf } from './match';
import { GAME_MODES, isGameMode, type CricketMatch, type GameMode, type Match, type X01Match } from './storage';

/** Which player in a match is the owner: their name if it appears, else the only person playing. */
export function myIndex(m: Match, name: string): number | null {
  const people = m.players.map((_, i) => i).filter((i) => !isBot(m, i));
  if (!people.length) return null;
  const wanted = name.trim().toLowerCase();
  const byName = wanted ? people.find((i) => m.players[i].trim().toLowerCase() === wanted) : undefined;
  // Without the owner's name in the match, only a lone person is surely them: in a group the first seat
  // says nothing (bullen reorders it), and someone else's numbers must not pass for theirs.
  return byName ?? (people.length === 1 ? people[0] : null);
}

/**
 * The owner in a match, only where we can be sure: their name, or the one person playing against bots.
 * Used to tell "won" from "lost"; a game among friends without the owner's name stays neutral.
 */
export function ownerIndex(m: Match, name: string): number | null {
  const wanted = name.trim().toLowerCase();
  if (wanted) {
    const i = m.players.findIndex((p, k) => !isBot(m, k) && p.trim().toLowerCase() === wanted);
    if (i >= 0) return i;
  }
  const people = m.players.map((_, i) => i).filter((i) => !isBot(m, i));
  return people.length === 1 && people.length < m.players.length ? people[0] : null;
}

export interface MyX01 {
  match: X01Match;
  player: number;
  stats: X01Stats;
  won: boolean;
}

const statsCache = new WeakMap<X01Match, Map<number, X01Stats>>();

/** One player's X01 numbers in a match, worked out once per match object. */
export function playerX01(m: X01Match, player: number): X01Stats {
  let byPlayer = statsCache.get(m);
  if (!byPlayer) statsCache.set(m, (byPlayer = new Map()));
  let st = byPlayer.get(player);
  if (!st) byPlayer.set(player, (st = x01Stats(replay(m).history, player, m.config.outRule)));
  return st;
}

/** The owner's X01 matches, newest first. */
export function myX01(history: Match[], name: string): MyX01[] {
  const out: MyX01[] = [];
  for (const m of history) {
    if (m.mode !== 'x01') continue;
    const player = myIndex(m, name);
    if (player === null) continue;
    out.push({ match: m, player, stats: playerX01(m, player), won: winnerOf(m) === player });
  }
  return out;
}

export interface MyCricket {
  match: CricketMatch;
  player: number;
  mpr: number;
  marks: number;
  rounds: number;
  won: boolean;
  /** Marks of each visit. */
  visits: number[];
  /** The fewest rounds in which they won a leg. */
  bestLeg: number | null;
}

/** The owner's Cricket matches, newest first. */
export function myCricket(history: Match[], name: string): MyCricket[] {
  const out: MyCricket[] = [];
  for (const m of history) {
    if (m.mode !== 'cricket') continue;
    const player = myIndex(m, name);
    if (player === null) continue;
    const s = replay(m);
    // A match stopped halfway a visit: those darts are a round too.
    const cut = m.stopped && s.current === player && s.dartsThisTurn.length ? [visitTotal(s.dartsThisTurn)] : [];
    const visits = [...s.visitMarks[player], ...cut];
    const legs = s.legVisits.filter((_, i) => s.legWinners[i] === player);
    out.push({
      match: m,
      player,
      mpr: marksPerRound(s, player),
      marks: s.totalMarks[player],
      rounds: visits.length,
      won: winnerOf(m) === player,
      visits,
      bestLeg: legs.length ? Math.min(...legs) : null,
    });
  }
  return out;
}

/** Playing alone is no match to win, nor is one that was stopped: they count for the averages, not for won and lost. */
export const versus = (m: Match) => m.players.length > 1 && !m.stopped;

export interface X01Totals {
  /** Matches against somebody. */
  matches: number;
  wins: number;
  average: number | null;
  firstNine: number | null;
  bestAverage: number | null;
  highestFinish: number;
  highestScore: number;
  bestLeg: number | null;
  /** Darts per won leg, on average. */
  dartsPerLeg: number | null;
  /** The start score those two are about, when legs from different ones were won; a leg of 301 is no best 501. */
  legStart: number | null;
  checkoutHits: number;
  checkoutChances: number;
  s60: number;
  s100: number;
  s140: number;
  s180: number;
  legs: number;
  /** How often each finish was taken out, and how many visits started on it. */
  finishes: Map<number, number>;
  tries: Map<number, number>;
  /** The start score that the darts per leg are about. */
  start: number | null;
  /** The match in which each record was first set. */
  recordIn: { finish: X01Match | null; leg: X01Match | null; average: X01Match | null };
}

/** Totals over a list of the owner's X01 matches; averages are weighted by darts, not by match. */
export function x01Totals(rows: MyX01[]): X01Totals {
  let scored = 0;
  let darts = 0;
  let nine = 0;
  let nineDarts = 0;
  let legsWon = 0;
  let wonDarts = 0;
  // Legs compare only from the same start score: the one won most often, the higher one when equal.
  const wins = new Map<number, number>();
  for (const r of rows)
    if (r.stats.legsWon) wins.set(r.match.config.start, (wins.get(r.match.config.start) ?? 0) + r.stats.legsWon);
  const start = [...wins].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0];
  const t: X01Totals = {
    matches: rows.filter((r) => versus(r.match)).length,
    wins: rows.filter((r) => r.won && versus(r.match)).length,
    average: null,
    firstNine: null,
    bestAverage: null,
    highestFinish: 0,
    highestScore: 0,
    bestLeg: null,
    dartsPerLeg: null,
    legStart: wins.size > 1 ? start : null,
    checkoutHits: 0,
    checkoutChances: 0,
    s60: 0,
    s100: 0,
    s140: 0,
    s180: 0,
    legs: 0,
    finishes: new Map(),
    tries: new Map(),
    start: start ?? null,
    recordIn: { finish: null, leg: null, average: null },
  };
  for (const r of rows) {
    for (const f of r.stats.finishes) t.finishes.set(f, (t.finishes.get(f) ?? 0) + 1);
    for (const f of r.stats.tries) t.tries.set(f, (t.tries.get(f) ?? 0) + 1);
    const st = r.stats;
    scored += (st.average * st.darts) / 3;
    darts += st.darts;
    nine += (st.firstNine * st.firstNineDarts) / 3;
    nineDarts += st.firstNineDarts;
    // One good visit and stopping is no best match.
    if (st.darts && !r.match.stopped && st.average >= (t.bestAverage ?? 0)) {
      t.bestAverage = st.average;
      t.recordIn.average = r.match;
    }
    // The rows run from new to old, so with equals the one who was first keeps the record.
    if (st.highestFinish && st.highestFinish >= t.highestFinish) {
      t.highestFinish = st.highestFinish;
      t.recordIn.finish = r.match;
    }
    t.highestScore = Math.max(t.highestScore, st.highestScore);
    if (r.match.config.start === start) {
      legsWon += st.legsWon;
      wonDarts += st.wonLegDarts;
      if (st.bestLeg !== null && st.bestLeg <= (t.bestLeg ?? Infinity)) {
        t.bestLeg = st.bestLeg;
        t.recordIn.leg = r.match;
      }
    }
    t.checkoutHits += st.checkoutHits;
    t.checkoutChances += st.checkoutChances;
    t.s60 += st.s60;
    t.s100 += st.s100;
    t.s140 += st.s140;
    t.s180 += st.s180;
    t.legs += st.legs;
  }
  if (darts) t.average = (scored / darts) * 3;
  if (nineDarts) t.firstNine = (nine / nineDarts) * 3;
  if (legsWon) t.dartsPerLeg = wonDarts / legsWon;
  return t;
}

export interface CricketTotals {
  matches: number;
  wins: number;
  mpr: number | null;
  bestMpr: number | null;
  /** The match of that best number. */
  bestIn: CricketMatch | null;
  marks: number;
  rounds: number;
  /** Visits of 3 or 4, 5 or 6, 7 or 8, and 9 marks. */
  bands: [number, number, number, number];
  /** The best visit, and the fewest rounds for a leg, each with the match it was first set in. */
  topVisit: number;
  topVisitIn: CricketMatch | null;
  bestLeg: number | null;
  bestLegIn: CricketMatch | null;
}

export function cricketTotals(rows: MyCricket[]): CricketTotals {
  const marks = rows.reduce((n, r) => n + r.marks, 0);
  const rounds = rows.reduce((n, r) => n + r.rounds, 0);
  const whole = rows.filter((r) => r.rounds && !r.match.stopped);
  const best = whole.reduce<MyCricket | null>((b, r) => (!b || r.mpr >= b.mpr ? r : b), null);
  const bands: CricketTotals['bands'] = [0, 0, 0, 0];
  let topVisit = 0;
  let topVisitIn: CricketMatch | null = null;
  let bestLeg: number | null = null;
  let bestLegIn: CricketMatch | null = null;
  for (const r of rows) {
    for (const v of r.visits) if (v >= 3) bands[Math.min(3, Math.floor((v - 3) / 2))]++;
    const top = Math.max(0, ...r.visits);
    // Newest first, so equal or better moves it back to where it was first set.
    if (top && top >= topVisit) [topVisit, topVisitIn] = [top, r.match];
    if (r.bestLeg !== null && (bestLeg === null || r.bestLeg <= bestLeg)) [bestLeg, bestLegIn] = [r.bestLeg, r.match];
  }
  return {
    matches: rows.filter((r) => versus(r.match)).length,
    wins: rows.filter((r) => r.won && versus(r.match)).length,
    mpr: rounds ? marks / rounds : null,
    bestMpr: best ? best.mpr : null,
    bestIn: best ? best.match : null,
    marks,
    rounds,
    bands,
    topVisit,
    topVisitIn,
    bestLeg,
    bestLegIn,
  };
}

export interface Totals {
  matches: number;
  wins: number;
  average: number | null;
  bestAverage: number | null;
  highestFinish: number;
  s180: number;
  checkoutHits: number;
  checkoutChances: number;
  bestLeg: number | null;
}

export function totals(history: Match[], name: string): Totals {
  const x = myX01(history, name);
  let scored = 0;
  let darts = 0;
  const matches = history.filter(versus);
  const t: Totals = {
    matches: matches.length,
    wins: matches.filter((m) => winnerOf(m) === myIndex(m, name)).length,
    average: null,
    bestAverage: null,
    highestFinish: 0,
    s180: 0,
    checkoutHits: 0,
    checkoutChances: 0,
    bestLeg: null,
  };
  for (const r of x) {
    scored += (r.stats.average * r.stats.darts) / 3;
    darts += r.stats.darts;
    if (r.stats.darts && !r.match.stopped) t.bestAverage = Math.max(t.bestAverage ?? 0, r.stats.average);
    t.highestFinish = Math.max(t.highestFinish, r.stats.highestFinish);
    t.s180 += r.stats.s180;
    t.checkoutHits += r.stats.checkoutHits;
    t.checkoutChances += r.stats.checkoutChances;
    if (r.stats.bestLeg !== null) t.bestLeg = t.bestLeg === null ? r.stats.bestLeg : Math.min(t.bestLeg, r.stats.bestLeg);
  }
  if (darts) t.average = (scored / darts) * 3;
  return t;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 6) return 'Goedenacht';
  if (h < 12) return 'Goedemorgen';
  if (h < 18) return 'Goedemiddag';
  return 'Goedenavond';
}

export interface GameTotals {
  mode: GameMode;
  /** Rond de klok on doubles or triples is a game of its own: its darts do not mix with the others. */
  variant?: 'double' | 'triple';
  played: number;
  /** Matches against others, and how many of those the owner won. */
  versus: number;
  wins: number;
  /** The best result in the game's own terms: fewest darts round the clock, else the highest score. */
  best: number | null;
  average: number | null;
  hits: number;
  darts: number;
  /** Scoren: the best visit. */
  top: number;
  /** The match of the best result. */
  bestIn: Match | null;
  /** The finished games that compare with each other, newest first: those with the settings played most. */
  results: GameResult[];
  /** Those settings, and whether there were games with other ones. */
  setup: string;
  mixed: boolean;
}

export interface GameResult {
  match: Match;
  value: number;
}

/** What makes two games of a kind worth comparing: seven rounds of Shanghai are no twenty. */
export function setupOf(m: GameMatch): string {
  switch (m.mode) {
    case 'clock':
      return `${m.config.bull ? 'met' : 'zonder'} bull${m.config.jumps ? ' en sprongen' : ''}`;
    case 'bobs27':
      return `${m.config.bull ? 'met' : 'zonder'} bull`;
    case 'checkout':
      return `vanaf ${m.config.start}`;
    case 'shanghai':
      return `${m.config.rounds} rondes`;
    default:
      return '';
  }
}

/** The owner's numbers per training and party game. */
type GameMatch = Extract<Match, { mode: GameMode }>;
const isGame = (m: Match): m is GameMatch => isGameMode(m.mode);

export function gameTotals(history: Match[], name: string): GameTotals[] {
  const by = new Map<string, GameTotals>();
  const get = (m: GameMatch) => {
    const variant = m.mode === 'clock' && m.config.hit !== 'single' ? m.config.hit : undefined;
    const key = variant ? `${m.mode} ${variant}` : m.mode;
    let t = by.get(key);
    if (!t)
      by.set(
        key,
        (t = {
          mode: m.mode,
          ...(variant ? { variant } : {}),
          played: 0,
          versus: 0,
          wins: 0,
          best: null,
          average: null,
          hits: 0,
          darts: 0,
          top: 0,
          bestIn: null,
          results: [],
          setup: '',
          mixed: false,
        }),
      );
    return t;
  };
  const found = new Map<GameTotals, Map<string, GameResult[]>>();
  const add = (t: GameTotals, match: GameMatch, value: number) => {
    const sets = found.get(t) ?? new Map<string, GameResult[]>();
    found.set(t, sets);
    const setup = setupOf(match);
    sets.set(setup, [...(sets.get(setup) ?? []), { match, value }]);
  };
  for (const m of history) {
    if (!isGame(m)) continue;
    const me = myIndex(m, name);
    if (me === null) continue;
    const t = get(m);
    const w = winnerOf(m);
    t.played++;
    if (versus(m)) {
      t.versus++;
      if (w === me) t.wins++;
    }
    switch (m.mode) {
      case 'clock': {
        const s = replay(m);
        t.hits += s.hits[me];
        t.darts += s.darts[me];
        if (s.finished[me]) add(t, m, s.darts[me]);
        break;
      }
      case 'bobs27': {
        const s = replay(m);
        t.hits += s.hits[me];
        t.darts += s.thrown[me];
        // Half a game has no score to compare; its darts do count.
        if (m.stopped) break;
        add(t, m, s.score[me]);
        break;
      }
      case 'checkout': {
        // Hits are finishes, darts are attempts; the best is the highest finish.
        const s = replay(m);
        t.hits += s.outs[me];
        t.darts += s.attempts[me];
        // A finish is a finish, wherever the training began and also when it was stopped.
        if (s.best[me] && s.best[me] >= (t.best ?? 0)) [t.best, t.bestIn] = [s.best[me], m];
        if (!m.stopped) add(t, m, s.best[me]);
        break;
      }
      case 'scoring': {
        // The best and average are averages per visit; hits count the visits of 100 or more.
        const s = replay(m);
        if (!s.thrown[me]) break;
        const avg = scoringAverage(s, me);
        t.hits += s.s100[me] + s.s140[me] + s.s180[me];
        t.darts += s.thrown[me];
        t.top = Math.max(t.top, s.top[me]);
        if (m.stopped) break;
        add(t, m, avg);
        break;
      }
      case 'shanghai': {
        const s = replay(m);
        t.hits += s.hits[me];
        t.darts += s.darts[me];
        if (m.stopped) break;
        add(t, m, s.points[me]);
        break;
      }
      case 'killer': {
        const s = replay(m);
        t.darts += s.darts[me];
        t.hits += s.taken[me];
        break;
      }
    }
  }
  for (const [t, sets] of found) {
    // The settings played most; as many of each: the ones played last, which came in first.
    const [setup, results] = [...sets].reduce((a, b) => (b[1].length > a[1].length ? b : a));
    Object.assign(t, { setup, results, mixed: sets.size > 1 });
    t.average = results.reduce((n, r) => n + r.value, 0) / results.length;
    if (t.mode === 'checkout') continue;
    const better = (a: number, b: number) => (t.mode === 'clock' ? a <= b : a >= b);
    const best = results.reduce((a, b) => (better(b.value, a.value) ? b : a));
    [t.best, t.bestIn] = [best.value, best.match];
  }
  const all = [...by.values()];
  return GAME_MODES.flatMap((mode) => {
    const of = all.filter((t) => t.mode === mode);
    return [undefined, 'double', 'triple'].flatMap((v) => of.filter((t) => t.variant === v));
  });
}

export interface BotRecord {
  won: number;
  lost: number;
}

/**
 * The owner's results against each bot, from matches of the owner against one bot. The highest level
 * beaten is where they stand on the ladder.
 */
export function botRecords(history: Match[], name: string): { records: Map<number, BotRecord>; top: number } {
  const records = new Map<number, BotRecord>();
  let top = 0;
  for (const m of history) {
    if (m.mode !== 'x01' && m.mode !== 'cricket') continue;
    const bots = (m.bots ?? []).map((b, i) => (b === null || b === undefined ? -1 : i)).filter((i) => i >= 0);
    if (bots.length !== 1) continue;
    const bot = m.bots![bots[0]]!;
    const me = ownerIndex(m, name);
    const w = winnerOf(m);
    if (me === null || w === null) continue;
    const r = records.get(bot) ?? { won: 0, lost: 0 };
    if (w === me) {
      r.won++;
      top = Math.max(top, levelOf(bot));
    } else if (w === bots[0]) r.lost++;
    else continue;
    records.set(bot, r);
  }
  return { records, top };
}

export interface FriendRecord extends BotRecord {
  name: string;
  /** Average in X01, marks per round in Cricket, over the matches between the two. */
  mine: number;
  theirs: number;
}

/**
 * The owner's results against each other person, from matches between the two of them alone. Most played first.
 * Names are the same person whatever the capitals; the name shown is the one used last.
 */
export function friendRecords(history: Match[], name: string): FriendRecord[] {
  type Sum = FriendRecord & { weight: [number, number] };
  const by = new Map<string, Sum>();
  for (const m of history) {
    if ((m.mode !== 'x01' && m.mode !== 'cricket') || m.players.length !== 2 || m.bots?.some((b) => b !== null)) continue;
    const me = ownerIndex(m, name);
    const w = winnerOf(m);
    if (me === null || w === null) continue;
    const them = 1 - me;
    const key = m.players[them].trim().toLowerCase();
    let r = by.get(key);
    if (!r) by.set(key, (r = { name: m.players[them].trim(), won: 0, lost: 0, mine: 0, theirs: 0, weight: [0, 0] }));
    if (w === me) r.won++;
    else r.lost++;
    [me, them].forEach((p, k) => {
      const [value, weight] =
        m.mode === 'x01'
          ? [playerX01(m, p).average, playerX01(m, p).darts]
          : [marksPerRound(replay(m), p), replay(m).totalVisits[p]];
      r.weight[k] += weight;
      r[k ? 'theirs' : 'mine'] += value * weight;
    });
  }
  return [...by.values()]
    .map(({ weight, mine, theirs, ...r }) => ({ ...r, mine: mine / (weight[0] || 1), theirs: theirs / (weight[1] || 1) }))
    .sort((a, b) => b.won + b.lost - (a.won + a.lost));
}

/** The people in a match, without the bots; null when there are fewer than two. */
export function matesOf(players: string[], bots: (number | null)[] | undefined): string[] | null {
  const people = players.filter((_, i) => (bots?.[i] ?? null) === null);
  return people.length > 1 ? people : null;
}

/** Who to open Samen spelen with: the people remembered, else those of the last such match in the history. */
export function lastMates(mates: string[], history: Match[]): string[] {
  if (mates.length > 1) return mates;
  for (const m of history) {
    const people = m.mode === 'x01' || m.mode === 'cricket' ? matesOf(m.players, m.bots) : null;
    if (people) return people;
  }
  return [];
}

/** Everybody who played on this phone, last seen first: to pick a name instead of typing it again. */
export function knownNames(history: Match[]): string[] {
  const names = new Map<string, string>();
  for (const m of history)
    m.players.forEach((n, i) => {
      const key = n.trim().toLowerCase();
      if (key && (m.bots?.[i] ?? null) === null && !names.has(key) && !/^speler \d+$/.test(key)) names.set(key, n.trim());
    });
  return [...names.values()].slice(0, 30);
}

export interface LevelRecord extends BotRecord {
  level: number;
  /** The opponents met on this level, most played first. */
  bots: [number, BotRecord][];
}

/** The records per bot added up per level, from the bottom of the ladder up. */
export function levelRecords(records: Map<number, BotRecord>): LevelRecord[] {
  const by = new Map<number, LevelRecord>();
  for (const [bot, r] of records) {
    const level = levelOf(bot);
    const l = by.get(level) ?? { level, won: 0, lost: 0, bots: [] };
    l.won += r.won;
    l.lost += r.lost;
    l.bots.push([bot, r]);
    by.set(level, l);
  }
  const played = (r: BotRecord) => r.won + r.lost;
  for (const l of by.values()) l.bots.sort((a, b) => played(b[1]) - played(a[1]) || a[0] - b[0]);
  return [...by.values()].sort((a, b) => a.level - b.level);
}

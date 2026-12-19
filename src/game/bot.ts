import { throwAt, type Hit, type Rng } from './board';
import { checkoutRoute, type OutRule } from './checkout';
import { TARGETS, type CricketEvent, type CricketState, type CricketVariant, type Target } from './cricket';
import type { InRule } from './x01';

/**
 * Computer opponents. Each level has a throwing error in millimetres,
 * calibrated so its 501 match average lands near the advertised number.
 */
/** Average is the 501 three-dart average; mpr the Cricket marks per round, both measured by simulation. */
export const BOT_LEVELS = [
  { level: 1, average: 20, sigma: 37.2, mpr: 1.4 },
  { level: 2, average: 30, sigma: 25.9, mpr: 1.75 },
  { level: 3, average: 40, sigma: 19.9, mpr: 2.15 },
  { level: 4, average: 50, sigma: 16.0, mpr: 2.65 },
  { level: 5, average: 60, sigma: 13.15, mpr: 3.25 },
  { level: 6, average: 70, sigma: 10.85, mpr: 3.75 },
  { level: 7, average: 80, sigma: 9.35, mpr: 4.25 },
  { level: 8, average: 90, sigma: 7.75, mpr: 4.8 },
  { level: 9, average: 100, sigma: 6.4, mpr: 5.3 },
  { level: 10, average: 110, sigma: 5.35, mpr: 5.8 },
];

export interface Persona {
  /** The name on the scoreboard. */
  name: string;
  /** With a stage name, for the top players. */
  full: string;
  /** Who they are, in one line. */
  line: string;
  /** Said after their own 180 and after winning the match. Only for the made-up players: real players get no invented words. */
  on180?: string;
  onWin?: string;
  /** The last four steps of the ladder are the top players. */
  top: boolean;
  /** How they really throw, when it differs from the textbook. */
  style?: BotStyle;
}

export interface BotStyle {
  /** Where to score when no finish is on: 'T19' instead of the usual 'T20'. */
  score?: string;
  /** The double to finish on whenever the darts in hand allow it: 'D16'. */
  double?: string;
  /** Cricket numbers in the order they get closed. */
  cricket?: Target[];
  /** Throwing error in mm for X01 instead of the level's: one for scoring, one for darts at a finishing double. */
  sigma?: { score: number; double: number };
}

/** Double Trouble scores like a level 4 but goes to pieces on the double; together they average about 30. */
const SCORE_SIGMA = 16;
const DOUBLE_SIGMA = 32.5;

/**
 * Ten opponents, a ladder from the canteen to the stage: six made-up club players, then four real top players
 * (the owner's choice, for their own use). The real players say nothing: no invented quotes in their name.
 */
export const PERSONAS: Persona[] = [
  {
    name: 'Mr. 26',
    full: 'Mr. 26',
    line: 'Gooit zo vaak 20, 1 en 5 dat iedereen hem Mr. 26 noemt.',
    on180: 'Dat is géén 26!',
    onWin: 'Zie je, 26 is ook gewoon punten.',
    top: false,
  },
  {
    name: 'Double Trouble',
    full: 'Double Trouble',
    line: 'Staat zo op een finish, en dan begint het gedoe: dubbel mis, dubbel mis, dubbel mis.',
    on180: 'Nu nog een dubbel.',
    onWin: 'Eindelijk die dubbel!',
    top: false,
    style: { sigma: { score: SCORE_SIGMA, double: DOUBLE_SIGMA } },
  },
  {
    name: 'Negentien-Nico',
    full: 'Negentien-Nico',
    line: 'Gooit op de 19, want de 20 wil bij hem toch nooit.',
    on180: 'Op de 20 nog wel!',
    onWin: 'Ik zei het toch: de 19.',
    top: false,
    style: { score: 'T19', cricket: [19, 20, 18, 17, 16, 15, 25] },
  },
  {
    name: 'Carla',
    full: 'Competitie-Carla',
    line: 'Speelt elke vrijdag in de cafécompetitie en schrijft de stand op het krijtbord.',
    on180: 'Die gaat op het krijtbord.',
    onWin: 'Punt voor het team.',
    top: false,
  },
  {
    name: 'Tonnie',
    full: 'Tonnie Honderd',
    line: 'Gooit geregeld een ton, honderd of meer in één beurt, en viert ze allemaal.',
    on180: 'Dat is er bijna twee!',
    onWin: 'Rondje van mij.',
    top: false,
  },
  {
    name: 'Daan Zestien',
    full: 'Daan “Dubbel 16”',
    line: 'Speelt het liefst uit op dubbel 16: mis je, dan blijft 8, 4, 2 of 1 over.',
    on180: 'Nu nog naar de 32.',
    onWin: 'Via de 16, zoals altijd.',
    top: false,
    style: { double: 'D16' },
  },
  {
    name: 'Van Barneveld',
    full: 'Raymond “Barney” van Barneveld',
    line: 'Vijfvoudig wereldkampioen. Zette darts in Nederland op de kaart.',
    top: true,
  },
  {
    name: 'Van Gerwen',
    full: 'Michael “Mighty Mike” van Gerwen',
    line: 'Drievoudig wereldkampioen bij de PDC.',
    top: true,
  },
  {
    name: 'Luke Littler',
    full: 'Luke “The Nuke” Littler',
    line: 'Werd in 2025 op zijn zeventiende wereldkampioen.',
    top: true,
  },
  {
    name: 'Phil Taylor',
    full: 'Phil “The Power” Taylor',
    line: 'Zestien keer wereldkampioen. De laatste trede.',
    top: true,
  },
];

export const MIN_LEVEL = 1;
export const MAX_LEVEL = BOT_LEVELS.length;

export function sigmaFor(level: number): number {
  return BOT_LEVELS[Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level)) - 1].sigma;
}

const clampLevel = (level: number) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));

export function persona(level: number): Persona {
  return PERSONAS[clampLevel(level) - 1];
}

/** Colour tier of a bot: the club players, the top players, the last step. */
export function tier(level: number): 'club' | 'top' | 'boss' {
  return clampLevel(level) >= MAX_LEVEL ? 'boss' : persona(level).top ? 'top' : 'club';
}

/** The name a bot plays under: the one the owner gave it, else its own. */
export function botName(level: number, custom?: Partial<Record<number, string>>): string {
  return custom?.[clampLevel(level)]?.trim() || persona(level).name;
}

/* ---------- X01 ---------- */

export interface BotVisit {
  hits: Hit[];
  /** Total entered for the visit (what counted before a bust). */
  score: number;
  darts: number;
  bust: boolean;
  finished: boolean;
  /** Darts thrown at a finishing double (not counted for single out). */
  dbl?: number;
}

function finishes(hit: Hit, rule: OutRule): boolean {
  if (rule === 'single') return hit.mult > 0;
  if (rule === 'master') return hit.mult >= 2;
  return hit.mult === 2;
}

/** Where to aim with `dartsLeft` darts in hand. */
export function x01Aim(remaining: number, dartsLeft: number, rule: OutRule, style: BotStyle = {}): string {
  // A favourite double wins over a shorter route, as long as the darts in hand reach it.
  const fav = style.double && rule !== 'single' ? checkoutRoute(remaining, rule, dartsLeft, style.double) : null;
  if (fav) return fav[0].label;
  const now = checkoutRoute(remaining, rule, dartsLeft);
  if (now) return now[0].label;
  // Not out this visit: set up the route a full visit would take.
  const later = checkoutRoute(remaining, rule, 3);
  if (later) return later[0].label;
  return style.score ?? 'T20';
}

export function botX01Visit(
  remaining: number,
  opened: boolean,
  rules: { inRule: InRule; outRule: OutRule },
  sigma: number,
  rng: Rng = Math.random,
  style: BotStyle = {},
): BotVisit {
  const hits: Hit[] = [];
  let rem = remaining;
  let score = 0;
  let open = opened;
  let dbl = 0;
  const done = (v: Omit<BotVisit, 'hits' | 'dbl'>): BotVisit => ({ hits, ...v, ...(rules.outRule === 'single' ? {} : { dbl }) });
  for (let d = 0; d < 3; d++) {
    if (!open) {
      const hit = throwAt('D20', sigma, rng);
      hits.push(hit);
      if (hit.mult !== 2) continue;
      open = true;
      // The opening double counts.
      rem -= hit.value;
      score += hit.value;
      continue;
    }
    const atDouble = rules.outRule !== 'single' && checkoutRoute(rem, rules.outRule, 1) !== null;
    if (atDouble) dbl++;
    const own = style.sigma ? (atDouble ? style.sigma.double : style.sigma.score) : sigma;
    const hit = throwAt(x01Aim(rem, 3 - d, rules.outRule, style), own, rng);
    hits.push(hit);
    const after = rem - hit.value;
    const bust = after < 0 || (after === 1 && rules.outRule !== 'single') || (after === 0 && !finishes(hit, rules.outRule));
    if (bust) return done({ score: score + hit.value, darts: 3, bust: true, finished: false });
    rem = after;
    score += hit.value;
    if (rem === 0) return done({ score, darts: d + 1, bust: false, finished: true });
  }
  return done({ score, darts: 3, bust: false, finished: false });
}

/* ---------- Cricket ---------- */

function aimLabel(t: Target): string {
  return t === 25 ? 'BULL' : `T${t}`;
}

/**
 * Close the highest number still open, but score first when behind on a
 * number that is closed for the bot and still open for someone else.
 */
export function cricketAim(state: CricketState, me: number, variant: CricketVariant, order: readonly Target[] = TARGETS): string {
  const mine = state.marks[me];
  const others = state.marks.map((_, i) => i).filter((i) => i !== me);
  const othersPts = others.map((i) => state.points[i]);
  const at = (t: Target) => TARGETS.indexOf(t);
  const scoreable = order.filter((t) => mine[at(t)] >= 3 && others.some((i) => state.marks[i][at(t)] < 3));

  const wantPoints =
    variant === 'standard' ? state.points[me] <= Math.max(...othersPts) : state.points[me] >= Math.min(...othersPts);
  // In standard cricket points only help when behind; close first otherwise.
  const open = order.filter((t) => mine[at(t)] < 3);
  if (scoreable.length && (wantPoints || open.length === 0)) return aimLabel(scoreable[0]);
  if (open.length) return aimLabel(open[0]);
  return aimLabel(order[0]);
}

export function hitToCricket(hit: Hit): CricketEvent {
  const t = hit.n as Target;
  if (hit.mult === 0 || !TARGETS.includes(t)) return { kind: 'dart', target: 0, mult: 1 };
  return { kind: 'dart', target: t, mult: hit.mult as 1 | 2 | 3 };
}

export function botCricketDart(
  state: CricketState,
  me: number,
  variant: CricketVariant,
  sigma: number,
  rng: Rng = Math.random,
  style: BotStyle = {},
): CricketEvent {
  return hitToCricket(throwAt(cricketAim(state, me, variant, style.cricket), sigma, rng));
}

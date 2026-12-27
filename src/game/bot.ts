import { rngFor, throwAt, type Hit, type Rng } from './board';
import { checkoutRoute, minDartsToFinish, type OutRule } from './checkout';
import { TARGETS, type CricketEvent, type CricketState, type CricketVariant, type Target } from './cricket';
import { PERSONAS, type BotStyle, type Moment, type Persona } from './roster';
import type { InRule, X01Config, X01State } from './x01';

export { PERSONAS, type BotStyle, type Moment, type Persona };

/**
 * Computer opponents. Each level has a throwing error in millimetres, set by simulation so that the average
 * on the result screen lands near the number shown: 501, first to three legs, against somebody as strong.
 * Cricket has its own, set on the marks per round (mpr).
 */
export const BOT_LEVELS = [
  { level: 1, average: 20, sigma: 49.17, cricketSigma: 37.2, mpr: 1.4 },
  { level: 2, average: 30, sigma: 32.33, cricketSigma: 25.9, mpr: 1.75 },
  { level: 3, average: 40, sigma: 22.99, cricketSigma: 19.9, mpr: 2.15 },
  { level: 4, average: 50, sigma: 18.01, cricketSigma: 16.0, mpr: 2.65 },
  { level: 5, average: 60, sigma: 14.61, cricketSigma: 13.15, mpr: 3.25 },
  { level: 6, average: 70, sigma: 12.24, cricketSigma: 10.85, mpr: 3.75 },
  { level: 7, average: 80, sigma: 10.22, cricketSigma: 9.35, mpr: 4.25 },
  { level: 8, average: 90, sigma: 8.48, cricketSigma: 7.75, mpr: 4.8 },
  { level: 9, average: 100, sigma: 7.1, cricketSigma: 6.4, mpr: 5.3 },
  { level: 10, average: 110, sigma: 5.97, cricketSigma: 5.35, mpr: 5.8 },
];

export const MIN_LEVEL = 1;
export const MAX_LEVEL = BOT_LEVELS.length;

const byId = new Map(PERSONAS.map((p) => [p.id, p]));

/** A bot by its id; an unknown one (from a newer back-up, say) plays as the first. */
export function persona(bot: number): Persona {
  return byId.get(bot) ?? PERSONAS[0];
}

export const isBotId = (bot: number): boolean => byId.has(bot);

/** The step of the ladder a bot stands on, 1 to 10. */
export function levelOf(bot: number): number {
  return persona(bot).level;
}

/** Everybody on a level, in the order of the list. */
export function rosterAt(level: number): Persona[] {
  return PERSONAS.filter((p) => p.level === level);
}

/** Draws an opponent on a level: somebody not in `avoid` when there is one. */
export function drawBot(level: number, avoid: number[] = [], rng: Rng = Math.random): number {
  const all = rosterAt(Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level)));
  const fresh = all.filter((p) => !avoid.includes(p.id));
  const from = fresh.length ? fresh : all;
  return from[Math.min(from.length - 1, Math.floor(rng() * from.length))].id;
}

/**
 * Opponents for the levels picked in the setup (null for a person): never the same one twice, and not the
 * ones played last when a level has others.
 */
export function drawFoes(levels: (number | null)[], recent: number[] = [], rng: Rng = Math.random): (number | null)[] {
  const taken: number[] = [];
  return levels.map((level) => {
    if (level === null) return null;
    const free = rosterAt(level).some((p) => !taken.includes(p.id) && !recent.includes(p.id));
    const bot = drawBot(level, free ? [...taken, ...recent] : [...taken, ...recent.slice(0, 1)], rng);
    taken.push(bot);
    return bot;
  });
}

/** Colour tier of a bot: the club players, the top players, the last step. */
export function tier(bot: number): 'club' | 'top' | 'boss' {
  return levelOf(bot) >= MAX_LEVEL ? 'boss' : persona(bot).top ? 'top' : 'club';
}

/** The name a bot plays under: the one the owner gave it, else its own. */
export function botName(bot: number, custom?: Partial<Record<number, string>>): string {
  return custom?.[bot]?.trim() || persona(bot).name;
}

export function sigmaFor(bot: number): number {
  return persona(bot).sigma ?? BOT_LEVELS[levelOf(bot) - 1].sigma;
}

/** For the one dart at the bull before the match: plain skill, without anybody's quirks. */
export function bullSigmaFor(bot: number): number {
  return BOT_LEVELS[levelOf(bot) - 1].cricketSigma;
}

function cricketSigmaFor(bot: number): number {
  return persona(bot).cricketSigma ?? BOT_LEVELS[levelOf(bot) - 1].cricketSigma;
}

/**
 * The form of the day: a factor on the throwing error for one bot in one match, usually within 10%. It
 * follows from the match, so it stays the same after undo and can be told afterwards.
 */
export function formOf(matchId: string, bot: number): number {
  if (persona(bot).style?.steady) return 1;
  const rng = rngFor(`${matchId}:form`, bot);
  // Three draws together make extremes rare.
  const spread = (rng() + rng() + rng()) / 1.5 - 1;
  return Math.exp(spread * 0.21);
}

/** How the day went, told after the match. */
export function formText(form: number): 'topdag' | 'gewone dag' | 'mindere dag' {
  return form < 0.93 ? 'topdag' : form > 1.075 ? 'mindere dag' : 'gewone dag';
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

/** The biggest single bed that does not bust: what somebody throws who never sets up a double. */
function greedyAim(remaining: number): string {
  const n = Math.min(20, Math.floor((remaining - 2) / 3));
  return n >= 1 ? `T${n}` : '1';
}

/** Where to aim with `dartsLeft` darts in hand. */
export function x01Aim(remaining: number, dartsLeft: number, rule: OutRule, style: BotStyle = {}, score = 'T20'): string {
  // A favourite double wins over a shorter route, as long as the darts in hand reach it.
  const fav = style.double && rule !== 'single' ? checkoutRoute(remaining, rule, dartsLeft, style.double) : null;
  if (fav) return fav[0].label;
  if (style.risky && remaining > 1 && remaining <= 60 && !checkoutRoute(remaining, rule, 1)) return greedyAim(remaining);
  const now = checkoutRoute(remaining, rule, dartsLeft);
  if (now) return now[0].label;
  if (style.risky && remaining > 1) return greedyAim(remaining);
  // Not out this visit: set up the route a full visit would take.
  const later = checkoutRoute(remaining, rule, 3);
  if (later) return later[0].label;
  return score;
}

export function botX01Visit(
  remaining: number,
  opened: boolean,
  rules: { inRule: InRule; outRule: OutRule },
  sigma: number,
  rng: Rng = Math.random,
  style: BotStyle = {},
  scoreAt = 'T20',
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
    const onRoute = !atDouble && checkoutRoute(rem, rules.outRule, 3 - d) !== null;
    const phase = atDouble ? style.atDouble : onRoute ? style.finish : undefined;
    const own = sigma * (style.darts?.[d] ?? 1) * (phase ?? 1);
    const hit = throwAt(x01Aim(rem, 3 - d, rules.outRule, style, scoreAt), own, rng);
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

/** What is going on in an X01 match when `me` steps up. */
export function x01Moment(config: X01Config, s: X01State, me: number): Moment {
  const others = s.remaining.map((_, i) => i).filter((i) => i !== me);
  const best = Math.min(...others.map((i) => s.remaining[i]));
  const here = s.history.filter((t) => t.leg === s.leg);
  const last = here[here.length - 1];
  const oneAway = (i: number) => s.legs[i] === config.legsToWin - 1 && s.sets[i] === config.setsToWin - 1;
  const lastWinner = s.legWinners[s.legWinners.length - 1];
  return {
    leg: s.leg,
    visit: here.filter((t) => t.player === me).length,
    danger: others.some((i) => s.opened[i] && minDartsToFinish(s.remaining[i], config.outRule) !== null),
    behind: s.remaining[me] > best,
    ahead: s.remaining[me] < best,
    foe: last && last.player !== me ? last.scored : null,
    lostLast: lastWinner !== undefined && lastWinner !== me,
    decider: s.leg > 0 && oneAway(me) && others.some(oneAway),
  };
}

const moodRng = (matchId: string, seat: number, m: Moment) => rngFor(`${matchId}:mood:${seat}:${m.leg}`, m.visit);

/** One visit of a bot in a match. The same match and moment always give the same darts. */
export function botX01Turn(matchId: string, bot: number, seat: number, config: X01Config, s: X01State, form = 1): BotVisit {
  const style = persona(bot).style ?? {};
  const m = x01Moment(config, s, seat);
  const mood = style.mood?.(m, moodRng(matchId, seat, m)) ?? 1;
  const scoreAt = typeof style.score === 'function' ? style.score(m) : style.score;
  return botX01Visit(
    s.remaining[seat],
    s.opened[seat],
    config,
    sigmaFor(bot) * form * mood,
    rngFor(matchId, s.history.length),
    style,
    scoreAt,
  );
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
  if (variant === 'race') return aimLabel(open[0] ?? order[0]);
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
  order?: readonly Target[],
): CricketEvent {
  return hitToCricket(throwAt(cricketAim(state, me, variant, order), sigma, rng));
}

/** What is going on in a Cricket match when `me` steps up. */
export function cricketMoment(legsToWin: number, s: CricketState, me: number): Moment {
  const others = s.marks.map((_, i) => i).filter((i) => i !== me);
  const total = (i: number) => s.marks[i].reduce((a, b) => a + b, 0);
  const best = Math.max(...others.map(total));
  const lastWinner = s.legWinners[s.legWinners.length - 1];
  return {
    leg: s.leg,
    visit: s.round - 1,
    danger: others.some((i) => s.marks[i].filter((n) => n < 3).length <= 2),
    behind: total(me) < best,
    ahead: total(me) > best,
    foe: null,
    lostLast: lastWinner !== undefined && lastWinner !== me,
    decider: s.leg > 0 && s.legs[me] === legsToWin - 1 && others.some((i) => s.legs[i] === legsToWin - 1),
  };
}

/** One dart of a bot in a match; `move` is the number of darts and visits entered so far. */
export function botCricketTurn(
  matchId: string,
  bot: number,
  seat: number,
  config: { variant: CricketVariant; legsToWin: number },
  s: CricketState,
  move: number,
  form = 1,
): CricketEvent {
  const style = persona(bot).style ?? {};
  const m = cricketMoment(config.legsToWin, s, seat);
  const mood = style.mood?.(m, moodRng(matchId, seat, m)) ?? 1;
  const sigma = cricketSigmaFor(bot) * form * mood * (style.darts?.[s.dartsThisTurn.length] ?? 1);
  const order = typeof style.cricket === 'function' ? style.cricket(m) : style.cricket;
  return botCricketDart(s, seat, config.variant, sigma, rngFor(matchId, move), order);
}

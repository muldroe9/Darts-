import { botX01Turn, drawBot, formOf, MAX_LEVEL, MIN_LEVEL, rosterAt, type BotVisit } from './bot';
import { seeded, type Rng } from './board';
import { replayX01, type X01Config, type X01Turn } from './x01';

/**
 * Tournaments: a knock-out for four or eight. Alone you play for one of eight cups against bots that get
 * stronger every round; with friends the bots only fill the empty places. Games between two bots are played
 * by the same throws as at the board.
 */

/** The cups you can win alone, from the bottom up: the levels met in the quarter-final, semi-final and final. */
export const CUPS = [
  'Kroegbeker',
  'Buurtbeker',
  'Clubbeker',
  'Stadsbeker',
  'Regiobeker',
  'Landsbeker',
  'Europabeker',
  'Wereldbeker',
].map((name, i) => ({ name, levels: [i + 1, i + 2, i + 3] as const }));

export const FRIENDS_CUP = 'Vriendenbeker';

/** A place in the tournament. A bot goes by its id, so it carries the name it has now. */
export interface Entrant {
  name: string;
  bot: number | null;
}

export interface CupGame {
  /** Legs won by the upper and the lower side. */
  score: [number, number];
}

export interface Cup {
  id: string;
  /** Index in CUPS, or null with friends. */
  cup: number | null;
  start: X01Config['start'];
  /** Legs to win, per round. */
  legs: number[];
  /** Two by two they meet in the first round. */
  entrants: Entrant[];
  /** All games, first round first, the final last; null until it is played. */
  games: (CupGame | null)[];
  startedAt: number;
}

export const cupName = (c: { cup: number | null }) => (c.cup === null ? FRIENDS_CUP : CUPS[c.cup].name);

/** The rounds as lists of game numbers: for eight 0 to 3, then 4 and 5, then 6. */
export function roundsOf(c: Cup): number[][] {
  const out: number[][] = [];
  let first = 0;
  for (let n = c.entrants.length / 2; n >= 1; n /= 2) {
    out.push(Array.from({ length: n }, (_, k) => first + k));
    first += n;
  }
  return out;
}

export const roundOf = (c: Cup, game: number) => roundsOf(c).findIndex((r) => r.includes(game));

export function roundName(c: Cup, round: number): string {
  return ['Finale', 'Halve finale', 'Kwartfinale'][roundsOf(c).length - 1 - round];
}

/** Who play a game, as places in `entrants`; null while that is still being played for. */
export function sidesOf(c: Cup, game: number): [number | null, number | null] {
  const rounds = roundsOf(c);
  const r = roundOf(c, game);
  const k = rounds[r].indexOf(game);
  if (r === 0) return [2 * k, 2 * k + 1];
  return [winnerOfGame(c, rounds[r - 1][2 * k]), winnerOfGame(c, rounds[r - 1][2 * k + 1])];
}

export function winnerOfGame(c: Cup, game: number): number | null {
  const g = c.games[game];
  if (!g) return null;
  return sidesOf(c, game)[g.score[0] > g.score[1] ? 0 : 1];
}

/** The place that won the tournament, or null while it is going on. */
export const cupWinner = (c: Cup) => winnerOfGame(c, c.games.length - 1);

const isPerson = (c: Cup, side: number | null) => side !== null && c.entrants[side].bot === null;

/** The games somebody can play at the board now, in order. */
export function openGames(c: Cup): number[] {
  return c.games.flatMap((g, i) => {
    if (g) return [];
    const [a, b] = sidesOf(c, i);
    return a !== null && b !== null && (isPerson(c, a) || isPerson(c, b)) ? [i] : [];
  });
}

export const cupConfig = (c: Cup, game: number): X01Config => ({
  start: c.start,
  inRule: 'straight',
  outRule: 'double',
  legsToWin: c.legs[roundOf(c, game)],
  setsToWin: 1,
});

/** A match between two bots, thrown dart by dart. The same tournament and game always end the same. */
export function playBots(c: Cup, game: number, a: number, b: number): [number, number] {
  const config = cupConfig(c, game);
  const key = `${c.id}-${game}`;
  const bots = [a, b];
  // Either side may throw first; that is no advantage for the upper one.
  const flip = seeded([...key].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7))() < 0.5;
  if (flip) bots.reverse();
  const turns: X01Turn[] = [];
  let s = replayX01(config, 2, turns);
  while (s.winner === null) {
    const p = s.current;
    const v: BotVisit = botX01Turn(key, bots[p], p, config, s, formOf(key, bots[p]));
    turns.push({ player: p, score: v.score, darts: v.darts, ...(v.bust ? { bust: true } : {}) });
    s = replayX01(config, 2, turns);
  }
  return flip ? [s.legs[1], s.legs[0]] : [s.legs[0], s.legs[1]];
}

/**
 * Play the games between bots that are due: those of a round once everybody at the board has played theirs,
 * so the other results come in after your own. With nobody left at the board it runs through to the final.
 */
export function settle(c: Cup): Cup {
  let now = c;
  for (const round of roundsOf(c)) {
    const people = round.some((g) => !now.games[g] && sidesOf(now, g).some((s) => isPerson(now, s)));
    if (people) return now;
    for (const g of round) {
      if (now.games[g]) continue;
      const [a, b] = sidesOf(now, g);
      const score = playBots(now, g, now.entrants[a!].bot!, now.entrants[b!].bot!);
      now = withGame(now, g, score);
    }
  }
  return now;
}

const withGame = (c: Cup, game: number, score: [number, number]): Cup => ({
  ...c,
  games: c.games.map((g, i) => (i === game ? { score } : g)),
});

/** The result of a game played at the board; a game that was already played stays as it was. */
export function finishGame(c: Cup, game: number, score: [number, number]): Cup {
  return openGames(c).includes(game) ? settle(withGame(c, game, score)) : c;
}

function shuffled<T>(list: T[], rng: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Different bots on these levels; a level that has run out (there is one Phil Taylor) takes the next one down. */
function drawBots(levels: number[], rng: Rng): number[] {
  const taken: number[] = [];
  for (const want of levels) {
    const free = (l: number) => rosterAt(l).some((p) => !taken.includes(p.id));
    let level = want;
    while (level > MIN_LEVEL && !free(level)) level--;
    while (level < MAX_LEVEL && !free(level)) level++;
    taken.push(drawBot(level, taken, rng));
  }
  return taken;
}

const bot = (id: number): Entrant => ({ name: '', bot: id });

function makeCup(id: string, cup: number | null, start: X01Config['start'], legs: number[], entrants: Entrant[]): Cup {
  return settle({ id, cup, start, legs, entrants, games: Array(entrants.length - 1).fill(null), startedAt: Date.now() });
}

/** Alone: your own quarter holds the weakest bot, your half the next two, and the other half the strongest. */
export function soloCup(id: string, cup: number, name: string, rng: Rng = Math.random): Cup {
  const [q, h, f] = CUPS[cup].levels;
  // One finalist first, then your own half; at the top the other three come from the levels that have some left.
  const bots = drawBots([f, h, h, q, f, f, f], rng);
  const far = shuffled([bots[0], ...bots.slice(4)], rng);
  return makeCup(id, cup, 501, [2, 3, 4], [{ name, bot: null }, ...[bots[3], bots[1], bots[2], ...far].map(bot)]);
}

/** Where people go in: as far apart as they can, so friends meet as late as possible. */
const PLACES: Record<number, number[]> = { 4: [0, 2, 1, 3], 8: [0, 4, 2, 6, 1, 5, 3, 7] };

export interface FriendsSetup {
  players: string[];
  size: 4 | 8;
  start: X01Config['start'];
  /** Legs to win; one more in the final. */
  legs: number;
  /** The level of the bots that fill the empty places. */
  level: number;
}

export function friendsCup(id: string, s: FriendsSetup, rng: Rng = Math.random): Cup {
  const people: Entrant[] = shuffled(s.players, rng).map((name) => ({ name, bot: null }));
  const bots = drawBots(Array(s.size - people.length).fill(s.level), rng).map(bot);
  const entrants: Entrant[] = Array(s.size);
  [...people, ...bots].forEach((e, i) => (entrants[PLACES[s.size][i]] = e));
  const rounds = Math.log2(s.size);
  const legs = Array.from({ length: rounds }, (_, r) => s.legs + (r === rounds - 1 ? 1 : 0));
  return makeCup(id, null, s.start, legs, entrants);
}

/** The cup whose final is on the owner's own level: hard enough, and about one in three to win. */
export function cupFor(average: number | null): number {
  if (average === null) return 0;
  return Math.min(CUPS.length - 1, Math.max(0, Math.round(average / 10) - 4));
}

/** Whether something read from storage is a tournament every screen can show. */
export function isCup(x: unknown): x is Cup {
  const c = x as Cup | null;
  if (!c || typeof c !== 'object' || typeof c.id !== 'string') return false;
  if (c.cup !== null && !CUPS[c.cup]) return false;
  if (!Array.isArray(c.entrants) || ![4, 8].includes(c.entrants.length) || !Array.isArray(c.legs)) return false;
  return Array.isArray(c.games) && c.games.length === c.entrants.length - 1 && c.legs.length === Math.log2(c.entrants.length);
}

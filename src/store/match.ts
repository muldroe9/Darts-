import { formOf } from '../game/bot';
import { marksPerRound, replayCricket, type CricketConfig } from '../game/cricket';
import {
  bobsRounds,
  clockLast,
  dealNumbers,
  replayBobs27,
  replayClock,
  replayKiller,
  replayShanghai,
  type Bobs27Config,
  type ClockConfig,
  type KillerConfig,
  type ShanghaiConfig,
} from '../game/party';
import { replayCheckout, replayScoring, scoringAverage, type CheckoutConfig, type ScoringConfig } from '../game/training';
import { fmt2, x01Stats } from '../game/stats';
import { OUT_LABEL, replayX01, type X01Config } from '../game/x01';
import {
  isGameMode,
  newId,
  type AnyConfig,
  type Bobs27Match,
  type CheckoutMatch,
  type ClockMatch,
  type CricketMatch,
  type KillerMatch,
  type Match,
  type Mode,
  type ScoringMatch,
  type ShanghaiMatch,
  type X01Match,
} from './storage';

export const MODE_NAME: Record<Mode, string> = {
  x01: 'X01',
  cricket: 'Cricket',
  clock: 'Rond de klok',
  bobs27: "Bob's 27",
  checkout: '121',
  scoring: 'Scoren',
  shanghai: 'Shanghai',
  killer: 'Killer',
};

export function createMatch(mode: Mode, players: string[], config: AnyConfig, bots?: (number | null)[]): Match {
  // Only X01 and Cricket have bots.
  const withBots = !isGameMode(mode);
  const seats = players.map((_, i) => (withBots ? (bots?.[i] ?? null) : null));
  const base = {
    id: newId(),
    players,
    bots: seats,
    ...(seats.some((b) => b !== null) ? { form: true as const } : {}),
    startedAt: Date.now(),
  };
  switch (mode) {
    case 'x01':
      return { ...base, mode, config: { ...(config as X01Config), altSets: true }, turns: [] };
    case 'cricket':
      return { ...base, mode, config: config as CricketConfig, events: [] };
    case 'clock':
      return { ...base, mode, config: config as ClockConfig, events: [] };
    case 'bobs27':
      return { ...base, mode, config: config as Bobs27Config, visits: [] };
    case 'checkout':
      return { ...base, mode, config: config as CheckoutConfig, visits: [] };
    case 'scoring':
      return { ...base, mode, config: config as ScoringConfig, visits: [] };
    case 'shanghai':
      return { ...base, mode, config: config as ShanghaiConfig, events: [] };
    case 'killer':
      // Fresh numbers every match, a rematch included.
      return {
        ...base,
        mode,
        config: { lives: (config as KillerConfig).lives, numbers: dealNumbers(players.length) },
        events: [],
      };
  }
}

/**
 * Replays are kept per match object. A match is never changed in place (every change makes a new object),
 * so a kept replay is always right, and statistics over thousands of matches replay each one only once.
 */
const replays = new WeakMap<Match, unknown>();

export function replay(m: X01Match): ReturnType<typeof replayX01>;
export function replay(m: CricketMatch): ReturnType<typeof replayCricket>;
export function replay(m: ClockMatch): ReturnType<typeof replayClock>;
export function replay(m: Bobs27Match): ReturnType<typeof replayBobs27>;
export function replay(m: CheckoutMatch): ReturnType<typeof replayCheckout>;
export function replay(m: ScoringMatch): ReturnType<typeof replayScoring>;
export function replay(m: ShanghaiMatch): ReturnType<typeof replayShanghai>;
export function replay(m: KillerMatch): ReturnType<typeof replayKiller>;
export function replay(m: Match) {
  if (replays.has(m)) return replays.get(m);
  const r = replayOnce(m);
  replays.set(m, r);
  return r;
}

function replayOnce(m: Match) {
  const n = m.players.length;
  switch (m.mode) {
    case 'x01':
      return replayX01(m.config, n, m.turns);
    case 'cricket':
      return replayCricket(m.config, n, m.events);
    case 'clock':
      return replayClock(m.config, n, m.events);
    case 'bobs27':
      return replayBobs27(m.config, n, m.visits);
    case 'checkout':
      return replayCheckout(m.config, n, m.visits);
    case 'scoring':
      return replayScoring(m.config, n, m.visits);
    case 'shanghai':
      return replayShanghai(m.config, n, m.events);
    case 'killer':
      return replayKiller(m.config, n, m.events);
  }
}

export function winnerOf(m: Match): number | null {
  switch (m.mode) {
    case 'x01':
      return replay(m).winner;
    case 'cricket':
      return replay(m).winner;
    case 'clock':
      return replay(m).winner;
    case 'bobs27':
      return replay(m).winner;
    case 'checkout':
      return replay(m).winner;
    case 'scoring':
      return replay(m).winner;
    case 'shanghai':
      return replay(m).winner;
    case 'killer':
      return replay(m).winner;
  }
}

/**
 * The number per player that decides the match: sets or legs in X01 and Cricket; for the other games
 * their own count (numbers done, points, lives).
 */
export function matchScore(m: Match): number[] {
  switch (m.mode) {
    case 'x01': {
      const s = replay(m);
      return m.config.setsToWin > 1 ? s.sets : s.legs;
    }
    case 'cricket':
      return replay(m).legs;
    case 'clock':
      return replay(m).target;
    case 'bobs27':
      return replay(m).score;
    case 'checkout':
      return replay(m).outs;
    case 'scoring':
      return replay(m).total;
    case 'shanghai':
      return replay(m).points;
    case 'killer':
      return replay(m).lives;
  }
}

/** The big line on the result card. The number comes first: the card sets it large and what follows small. */
export function headline(m: Match): string {
  const w = winnerOf(m);
  const score = matchScore(m);
  if (m.stopped) return isGameMode(m.mode) || m.players.length === 1 ? '' : score.join('–');
  if (!isGameMode(m.mode)) {
    if (m.players.length === 1) {
      const s = soloResult(m);
      return s ? `${s.value} ${m.mode === 'x01' ? '3-darts gem.' : 'marks'}` : '';
    }
    // The winner's score comes first, whoever threw first.
    if (m.players.length === 2) return (w === 1 ? [score[1], score[0]] : score).join('–');
    return w === null
      ? ''
      : `${score[w]} ${m.mode === 'x01' && m.config.setsToWin > 1 ? 'sets' : score[w] === 1 ? 'leg' : 'legs'}`;
  }
  if (w === null) return '–';
  switch (m.mode) {
    case 'clock': {
      const darts = replay(m as ClockMatch).darts[w];
      return `${darts} pijlen`;
    }
    case 'bobs27':
      return String(score[w]);
    case 'checkout': {
      const best = replay(m as CheckoutMatch).best[w];
      return best ? `${best} uit` : '0 uit';
    }
    case 'scoring':
      return `${fmt2(scoringAverage(replay(m as ScoringMatch), w))} 3-darts gem.`;
    case 'shanghai':
      return replay(m as ShanghaiMatch).shanghai === w ? 'Shanghai' : `${score[w]} punten`;
    case 'killer':
      return `${score[w]} ${score[w] === 1 ? 'leven' : 'levens'} over`;
    default:
      return '';
  }
}

/** What a game alone is about: one number and what it counts. */
export function soloResult(m: Match): { value: string; unit: string } | null {
  switch (m.mode) {
    case 'x01':
      return { value: fmt2(x01Stats(replay(m).history, 0, m.config.outRule).average), unit: '3-darts gemiddelde' };
    case 'cricket':
      return { value: fmt2(marksPerRound(replay(m), 0)), unit: 'marks per ronde' };
    case 'clock':
      return { value: String(replay(m).darts[0]), unit: 'pijlen' };
    case 'bobs27':
      return { value: String(replay(m).score[0]), unit: 'score' };
    case 'checkout':
      return { value: String(replay(m).best[0] || '–'), unit: 'hoogste finish' };
    case 'scoring':
      return { value: fmt2(scoringAverage(replay(m), 0)), unit: '3-darts gemiddelde' };
    case 'shanghai':
      return { value: String(replay(m).points[0]), unit: 'punten' };
    default:
      return null;
  }
}

export function firstTo(m: Match): string {
  if (m.mode === 'x01' && m.config.setsToWin > 1) return `tot ${m.config.setsToWin} sets`;
  if (m.mode === 'x01' || m.mode === 'cricket') {
    const n = m.config.legsToWin;
    return `tot ${n} ${n === 1 ? 'leg' : 'legs'}`;
  }
  return '';
}

export const CRICKET_TITLE = { standard: 'Cricket', race: 'Cricket Race', cutthroat: 'Cut-throat' };

export function modeTitle(m: Match): string {
  if (m.mode === 'x01') return String(m.config.start);
  if (m.mode === 'cricket') return CRICKET_TITLE[m.config.variant];
  return MODE_NAME[m.mode];
}

export function modeLine(m: Match): string {
  switch (m.mode) {
    case 'x01': {
      const parts = [OUT_LABEL[m.config.outRule]];
      if (m.config.inRule === 'double') parts.unshift('dubbel in');
      parts.push(firstTo(m));
      if (m.config.setsToWin > 1) parts.push(`${m.config.legsToWin} legs per set`);
      return parts.join(' · ');
    }
    case 'cricket':
      return firstTo(m);
    case 'clock': {
      const ring = { single: 'enkel', double: 'dubbels', triple: 'triples' }[m.config.hit];
      return [
        ring,
        m.config.jumps && m.config.hit === 'single' ? 'met sprongen' : '',
        clockLast(m.config) === 20 ? 'tot de bull' : 'tot 20',
      ]
        .filter(Boolean)
        .join(' · ');
    }
    case 'bobs27':
      return bobsRounds(m.config) === 21 ? 'D1 tot de bull' : 'D1 tot D20';
    case 'checkout':
      return `vanaf ${m.config.start} · ${m.config.attempts} pogingen`;
    case 'scoring':
      return `${m.config.visits} beurten`;
    case 'shanghai':
      return `${m.config.rounds} rondes`;
    case 'killer':
      return `${m.config.lives} levens`;
  }
}

/** Rotate the order so somebody else throws first. */
export function rematch(m: Match): Match {
  const rot = <T>(a: T[]) => [...a.slice(1), a[0]];
  return createMatch(m.mode, rot(m.players), m.config, m.bots && rot(m.bots));
}

/** The match as kept when it is stopped before the end. */
export function stopMatch(m: Match): Match {
  return { ...m, stopped: true, finishedAt: Date.now() };
}

/** A stopped match to play on, just as it was. */
export function resumeMatch(m: Match): Match {
  const { stopped: _stopped, finishedAt: _finishedAt, ...rest } = m;
  return rest as Match;
}

export function hasProgress(m: Match): boolean {
  if (m.mode === 'x01') return m.turns.length > 0;
  if (m.mode === 'bobs27' || m.mode === 'checkout' || m.mode === 'scoring') return m.visits.length > 0;
  return m.events.length > 0;
}

const dateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });
export function shortDate(t: number): string {
  return dateFmt.format(new Date(t));
}

/** The factor for the form of the day of a bot in this match, 1 when there is none. */
export function botForm(m: Match, player: number): number {
  const bot = botAt(m, player);
  return m.form && bot !== null ? formOf(m.id, bot) : 1;
}

/** Bot id of a player, or null for a person. */
export function botAt(m: Match, player: number): number | null {
  return m.bots?.[player] ?? null;
}

export function isBot(m: Match, player: number): boolean {
  return botAt(m, player) !== null;
}

import { cleanGoals, type Goals } from './progress';
import { isBotId } from '../game/bot';
import { isCup, type Cup, type FriendsSetup } from '../game/cup';
import type { CricketConfig, CricketEvent } from '../game/cricket';
import type { Bobs27Config, ClockConfig, GameEvent, KillerConfig, ShanghaiConfig } from '../game/party';
import type { CheckoutConfig, ScoringConfig } from '../game/training';
import type { X01Config, X01Turn } from '../game/x01';

export type Mode = 'x01' | 'cricket' | 'clock' | 'bobs27' | 'checkout' | 'scoring' | 'shanghai' | 'killer';

/** Games played without bots and without legs: one game is the whole match. */
export type GameMode = Exclude<Mode, 'x01' | 'cricket'>;
export const GAME_MODES: GameMode[] = ['clock', 'bobs27', 'checkout', 'scoring', 'shanghai', 'killer'];
/** Training games; the rest of the game modes are party games. */
export const TRAINING_MODES: GameMode[] = ['clock', 'bobs27', 'checkout', 'scoring'];
export const isGameMode = (m: Mode): m is GameMode => (GAME_MODES as Mode[]).includes(m);

interface MatchBase {
  id: string;
  players: string[];
  /** Bot id per player (see roster.ts), null for a person. Missing in matches from before bots. */
  bots?: (number | null)[];
  /** The bots had a form of the day. Missing in matches from before that. */
  form?: true;
  startedAt: number;
  finishedAt?: number;
  /** Stopped before the end and kept: the visits count, but nobody won. finishedAt is when it was stopped. */
  stopped?: true;
  /** The tournament game this match is, with the tournament's places of the players in their order here. */
  cup?: { id: string; game: number; seats: number[]; title: string };
}

export interface X01Match extends MatchBase {
  mode: 'x01';
  config: X01Config;
  turns: X01Turn[];
}

export interface CricketMatch extends MatchBase {
  mode: 'cricket';
  config: CricketConfig;
  events: CricketEvent[];
}

export interface ClockMatch extends MatchBase {
  mode: 'clock';
  config: ClockConfig;
  events: GameEvent[];
}

export interface Bobs27Match extends MatchBase {
  mode: 'bobs27';
  config: Bobs27Config;
  /** Hits per visit, in the order the visits were thrown. */
  visits: number[];
}

export interface CheckoutMatch extends MatchBase {
  mode: 'checkout';
  config: CheckoutConfig;
  /** Per attempt the visit of the finish (1 to 3), or 0 for not out. */
  visits: number[];
}

export interface ScoringMatch extends MatchBase {
  mode: 'scoring';
  config: ScoringConfig;
  /** The score of each visit. */
  visits: number[];
}

export interface ShanghaiMatch extends MatchBase {
  mode: 'shanghai';
  config: ShanghaiConfig;
  events: GameEvent[];
}

export interface KillerMatch extends MatchBase {
  mode: 'killer';
  config: KillerConfig;
  events: GameEvent[];
}

export type Match =
  | X01Match
  | CricketMatch
  | ClockMatch
  | Bobs27Match
  | CheckoutMatch
  | ScoringMatch
  | ShanghaiMatch
  | KillerMatch;

/** What each mode is set up with. Killer's numbers are dealt when the match starts. */
export interface Configs {
  x01: X01Config;
  cricket: CricketConfig;
  clock: ClockConfig;
  bobs27: Bobs27Config;
  checkout: CheckoutConfig;
  scoring: ScoringConfig;
  shanghai: ShanghaiConfig;
  killer: Omit<KillerConfig, 'numbers'>;
}
export type AnyConfig = Configs[Mode];

/** The two games played as a match, against people or bots. */
export type MatchMode = 'x01' | 'cricket';

export interface Prefs {
  /** The person who owns this phone; their numbers are the ones on Home and in Statistieken. */
  name: string;
  players: string[];
  bots: (number | null)[];
  x01: X01Config;
  cricket: CricketConfig;
  clock: ClockConfig;
  bobs27: Bobs27Config;
  checkout: CheckoutConfig;
  scoring: ScoringConfig;
  shanghai: ShanghaiConfig;
  killer: Omit<KillerConfig, 'numbers'>;
  settings: Settings;
  /** When the last back-up was made, to remind when it is long ago. */
  lastBackup: number | null;
  /** The tip to put the app on the Home Screen was closed. */
  hideInstallTip: boolean;
  /** Names the owner gave the bots, by bot id. */
  botNames: Partial<Record<number, string>>;
  /** Bullen for who starts an X01 or Cricket match, else the order as entered. */
  bullOff: boolean;
  /** The game a match was last set up for: the setup opens on it again. */
  lastMode: MatchMode;
  /** The people of the last match for two or more, kept through matches alone or against a bot. */
  mates: string[];
  /** Every tournament won by a person, newest first. */
  trophies: Trophy[];
  /** The last tournament with friends as it was set up. */
  friends: FriendsSetup | null;
  /** What the owner wants to reach, per game. */
  goals: Goals;
}

export interface Trophy {
  /** The id of the tournament. */
  id: string;
  /** Index in CUPS, or null with friends. */
  cup: number | null;
  name: string;
  at: number;
}

export type BotPace = 'calm' | 'quick';

export interface Settings {
  /** The four score keys on the X01 keypad. */
  quick: number[];
  botPace: BotPace;
  /** Read a spoken score back out loud. */
  aloud: boolean;
  /** A tick per key, and a sound for a 180, a game shot and a bust. */
  sound: boolean;
  /** Version of the defaults these settings were last brought up to. */
  v?: number;
}

export const DEFAULT_SETTINGS: Settings = { quick: [100, 60, 45, 26], botPace: 'quick', aloud: true, sound: true, v: 2 };
/** The first defaults: settings still on them are moved to the current ones. */
const FIRST_QUICK = [180, 100, 60, 45];

export const DEFAULT_PREFS: Prefs = {
  name: '',
  players: ['Speler 1', 'Speler 2'],
  bots: [null, null],
  x01: { start: 501, inRule: 'straight', outRule: 'double', legsToWin: 3, setsToWin: 1 },
  cricket: { variant: 'standard', legsToWin: 3 },
  clock: { hit: 'single', jumps: false, bull: true },
  bobs27: { bull: true },
  checkout: { start: 121, attempts: 10 },
  scoring: { visits: 10 },
  shanghai: { rounds: 7 },
  killer: { lives: 3 },
  settings: DEFAULT_SETTINGS,
  lastBackup: null,
  hideInstallTip: false,
  botNames: {},
  bullOff: true,
  lastMode: 'x01',
  mates: [],
  trophies: [],
  friends: null,
  goals: {},
};

const KEYS = { current: 'oche.current.v1', history: 'oche.history.v1', prefs: 'oche.prefs.v1', cup: 'oche.cup.v1' };
const HISTORY_LIMIT = 2000;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Storage full or unavailable: the app keeps working for this session.
    return false;
  }
}

/** Save as many matches as fit, newest first: when storage is full the oldest go, never the whole list. */
function writeHistory(h: Match[]) {
  let list = h.slice(0, HISTORY_LIMIT);
  while (!write(KEYS.history, list) && list.length > 1) list = list.slice(0, Math.floor(list.length * 0.9));
}

export const storage = {
  loadCurrent: () => read<Match | null>(KEYS.current, null),
  saveCurrent: (m: Match | null) => write(KEYS.current, m),
  loadCup: (): Cup | null => {
    const c = read<unknown>(KEYS.cup, null);
    return isCup(c) ? c : null;
  },
  saveCup: (c: Cup | null) => write(KEYS.cup, c),
  loadHistory: () => read<Match[]>(KEYS.history, []),
  saveHistory: writeHistory,
  loadPrefs: (): Prefs => normalizePrefs(read<Partial<Prefs>>(KEYS.prefs, {})),
  savePrefs: (p: Prefs) => write(KEYS.prefs, p),
};

/** Fill in what is missing or out of range, so prefs from an older version or a back-up are always whole. */
export function normalizePrefs(p: Partial<Prefs>): Prefs {
  const players = p.players?.length ? p.players : DEFAULT_PREFS.players;
  return {
    name: p.name ?? '',
    players,
    bots: players.map((_, i) => p.bots?.[i] ?? null),
    x01: { ...DEFAULT_PREFS.x01, ...p.x01 },
    cricket: { ...DEFAULT_PREFS.cricket, ...p.cricket },
    clock: { ...DEFAULT_PREFS.clock, ...p.clock },
    bobs27: { ...DEFAULT_PREFS.bobs27, ...p.bobs27 },
    checkout: {
      start: ([61, 81, 121] as const).find((x) => x === p.checkout?.start) ?? 121,
      attempts: p.checkout?.attempts === 20 ? 20 : 10,
    },
    scoring: { visits: p.scoring?.visits === 20 ? 20 : 10 },
    shanghai: { ...DEFAULT_PREFS.shanghai, ...p.shanghai },
    killer: { lives: p.killer?.lives === 5 ? 5 : 3 },
    settings: loadSettings(p.settings),
    lastBackup: typeof p.lastBackup === 'number' ? p.lastBackup : null,
    hideInstallTip: p.hideInstallTip === true,
    botNames: cleanBotNames(p.botNames),
    bullOff: p.bullOff !== false,
    lastMode: p.lastMode === 'cricket' ? 'cricket' : 'x01',
    mates: Array.isArray(p.mates) ? p.mates.filter((n) => typeof n === 'string') : [],
    trophies: Array.isArray(p.trophies) ? p.trophies.filter(isTrophy) : [],
    friends: cleanFriends(p.friends),
    goals: cleanGoals(p.goals),
  };
}

function isTrophy(t: unknown): t is Trophy {
  const x = t as Trophy | null;
  return (
    !!x &&
    typeof x.id === 'string' &&
    typeof x.name === 'string' &&
    typeof x.at === 'number' &&
    (x.cup === null || typeof x.cup === 'number')
  );
}

/** Both lists together, each tournament once, newest first. */
export function mergeTrophies(here: Trophy[], incoming: Trophy[]): Trophy[] {
  const ids = new Set(here.map((t) => t.id));
  return [...here, ...incoming.filter((t) => isTrophy(t) && !ids.has(t.id))].sort((a, b) => b.at - a.at);
}

function cleanFriends(f: FriendsSetup | null | undefined): FriendsSetup | null {
  if (!f || !Array.isArray(f.players) || !f.players.every((n) => typeof n === 'string')) return null;
  const players = f.players.slice(0, 8);
  return {
    players,
    size: f.size === 4 && players.length <= 4 ? 4 : 8,
    start: f.start === 301 ? 301 : 501,
    legs: Math.min(5, Math.max(1, Math.round(Number(f.legs)) || 2)),
    level: Math.min(10, Math.max(1, Math.round(Number(f.level)) || 3)),
  };
}

function cleanBotNames(x: unknown): Partial<Record<number, string>> {
  const out: Partial<Record<number, string>> = {};
  if (!x || typeof x !== 'object') return out;
  for (const [k, v] of Object.entries(x)) {
    const bot = Number(k);
    if (isBotId(bot) && typeof v === 'string' && v.trim()) out[bot] = v.trim().slice(0, 16);
  }
  return out;
}

function loadSettings(s: Partial<Settings> | undefined): Settings {
  const quick =
    Array.isArray(s?.quick) && s.quick.length === 4 && s.quick.every((n) => Number.isInteger(n))
      ? s.quick
      : DEFAULT_SETTINGS.quick;
  const aloud = s?.aloud !== false;
  const sound = s?.sound !== false;
  const pace: BotPace = s?.botPace === 'quick' ? 'quick' : 'calm';
  // Settings from before version 2 that were never changed get the new defaults: the score keys people
  // actually throw, and the bot at the quick pace. A choice made since then stays.
  if (s && s.v !== 2) {
    const untouched = quick.length === 4 && quick.every((n, i) => n === FIRST_QUICK[i]);
    return { quick: untouched ? DEFAULT_SETTINGS.quick : quick, botPace: pace === 'calm' ? 'quick' : pace, aloud, sound, v: 2 };
  }
  return { quick, botPace: s ? pace : DEFAULT_SETTINGS.botPace, aloud, sound, v: 2 };
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

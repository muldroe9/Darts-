import type { CricketConfig, CricketEvent } from '../game/cricket';
import type { X01Config, X01Turn } from '../game/x01';

export type Mode = 'x01' | 'cricket';

interface MatchBase {
  id: string;
  players: string[];
  /** Bot level per player, null for a person. Missing in matches from before bots. */
  bots?: (number | null)[];
  startedAt: number;
  finishedAt?: number;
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

export type Match = X01Match | CricketMatch;

export interface Prefs {
  /** The person who owns this phone; their numbers are the ones on Home and in Statistiek. */
  name: string;
  players: string[];
  bots: (number | null)[];
  x01: X01Config;
  cricket: CricketConfig;
  settings: Settings;
}

export type BotPace = 'calm' | 'quick';

export interface Settings {
  /** The four score keys on the X01 keypad. */
  quick: number[];
  /** Ask how many darts went at the double, for a true checkout percentage. */
  askDouble: boolean;
  botPace: BotPace;
}

export const DEFAULT_SETTINGS: Settings = { quick: [180, 100, 60, 45], askDouble: true, botPace: 'calm' };

export const DEFAULT_PREFS: Prefs = {
  name: '',
  players: ['Speler 1', 'Speler 2'],
  bots: [null, null],
  x01: { start: 501, inRule: 'straight', outRule: 'double', legsToWin: 3, setsToWin: 1 },
  cricket: { variant: 'standard', legsToWin: 3 },
  settings: DEFAULT_SETTINGS,
};

const KEYS = { current: 'oche.current.v1', history: 'oche.history.v1', prefs: 'oche.prefs.v1' };
const HISTORY_LIMIT = 200;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable: the app keeps working for this session.
  }
}

export const storage = {
  loadCurrent: () => read<Match | null>(KEYS.current, null),
  saveCurrent: (m: Match | null) => write(KEYS.current, m),
  loadHistory: () => read<Match[]>(KEYS.history, []),
  saveHistory: (h: Match[]) => write(KEYS.history, h.slice(0, HISTORY_LIMIT)),
  loadPrefs: (): Prefs => {
    const p = read<Partial<Prefs>>(KEYS.prefs, {});
    const players = p.players?.length ? p.players : DEFAULT_PREFS.players;
    return {
      name: p.name ?? '',
      players,
      bots: players.map((_, i) => p.bots?.[i] ?? null),
      x01: { ...DEFAULT_PREFS.x01, ...p.x01 },
      cricket: { ...DEFAULT_PREFS.cricket, ...p.cricket },
      settings: loadSettings(p.settings),
    };
  },
  savePrefs: (p: Prefs) => write(KEYS.prefs, p),
};

function loadSettings(s: Partial<Settings> | undefined): Settings {
  const quick =
    Array.isArray(s?.quick) && s.quick.length === 4 && s.quick.every((n) => Number.isInteger(n))
      ? s.quick
      : DEFAULT_SETTINGS.quick;
  return {
    quick,
    askDouble: typeof s?.askDouble === 'boolean' ? s.askDouble : DEFAULT_SETTINGS.askDouble,
    botPace: s?.botPace === 'quick' ? 'quick' : 'calm',
  };
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

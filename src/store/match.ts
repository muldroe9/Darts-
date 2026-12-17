import { replayCricket } from '../game/cricket';
import { OUT_LABEL, replayX01, type X01Config } from '../game/x01';
import type { CricketConfig } from '../game/cricket';
import { newId, type CricketMatch, type Match, type Mode, type X01Match } from './storage';

export function createMatch(mode: Mode, players: string[], config: X01Config | CricketConfig, bots?: (number | null)[]): Match {
  const base = { id: newId(), players, bots: players.map((_, i) => bots?.[i] ?? null), startedAt: Date.now() };
  return mode === 'x01'
    ? { ...base, mode, config: config as X01Config, turns: [] }
    : { ...base, mode, config: config as CricketConfig, events: [] };
}

export function replay(m: X01Match): ReturnType<typeof replayX01>;
export function replay(m: CricketMatch): ReturnType<typeof replayCricket>;
export function replay(m: Match) {
  return m.mode === 'x01' ? replayX01(m.config, m.players.length, m.turns) : replayCricket(m.config, m.players.length, m.events);
}

export function winnerOf(m: Match): number | null {
  return m.mode === 'x01' ? replay(m).winner : replay(m).winner;
}

/** The score that decides the match: sets when sets are played, else legs. */
export function matchScore(m: Match): number[] {
  if (m.mode === 'x01') {
    const s = replay(m);
    return m.config.setsToWin > 1 ? s.sets : s.legs;
  }
  return replay(m).legs;
}

export function firstTo(m: Match): string {
  if (m.mode === 'x01' && m.config.setsToWin > 1) return `first to ${m.config.setsToWin} sets`;
  const n = m.config.legsToWin;
  return `first to ${n} ${n === 1 ? 'leg' : 'legs'}`;
}

export function modeTitle(m: Match): string {
  if (m.mode === 'x01') return String(m.config.start);
  return m.config.variant === 'cutthroat' ? 'Cut-throat' : 'Cricket';
}

export function modeLine(m: Match): string {
  if (m.mode === 'x01') {
    const parts = [OUT_LABEL[m.config.outRule]];
    if (m.config.inRule === 'double') parts.unshift('dubbel in');
    parts.push(firstTo(m));
    if (m.config.setsToWin > 1) parts.push(`${m.config.legsToWin} legs per set`);
    return parts.join(' · ');
  }
  return firstTo(m);
}

/** Rotate the order so somebody else throws first. */
export function rematch(m: Match): Match {
  const rot = <T,>(a: T[]) => [...a.slice(1), a[0]];
  return createMatch(m.mode, rot(m.players), m.config, m.bots && rot(m.bots));
}

export function hasProgress(m: Match): boolean {
  return m.mode === 'x01' ? m.turns.length > 0 : m.events.length > 0;
}

const dateFmt = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });
export function shortDate(t: number): string {
  return dateFmt.format(new Date(t));
}

/** Bot level of a player, or null for a person. */
export function botLevel(m: Match, player: number): number | null {
  return m.bots?.[player] ?? null;
}

export function isBot(m: Match, player: number): boolean {
  return botLevel(m, player) !== null;
}

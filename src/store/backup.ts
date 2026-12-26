import { marksPerRound } from '../game/cricket';
import { x01Stats } from '../game/stats';
import { headline, isBot, matchScore, modeLine, modeTitle, MODE_NAME, replay, winnerOf } from './match';
import { ownerIndex } from './me';
import type { Match, Mode, Prefs } from './storage';

/** A back-up is everything on this phone in one JSON file. */
export interface Backup {
  app: 'oche';
  version: 1;
  exportedAt: number;
  prefs: Prefs;
  history: Match[];
  current: Match | null;
}

export function makeBackup(prefs: Prefs, history: Match[], current: Match | null): Backup {
  return { app: 'oche', version: 1, exportedAt: Date.now(), prefs, history, current };
}

const MODES: Mode[] = ['x01', 'cricket', 'clock', 'bobs27', 'checkout', 'scoring', 'shanghai', 'killer'];

/** Only a match with the fields every screen relies on gets in; anything else in the file is left out. */
export function isMatch(x: unknown): x is Match {
  if (!x || typeof x !== 'object') return false;
  const m = x as Record<string, unknown>;
  if (typeof m.id !== 'string' || typeof m.startedAt !== 'number') return false;
  if (!MODES.includes(m.mode as Mode)) return false;
  if (!Array.isArray(m.players) || !m.players.length || !m.players.every((p) => typeof p === 'string')) return false;
  if (!m.config || typeof m.config !== 'object') return false;
  const list =
    m.mode === 'x01' ? m.turns : m.mode === 'bobs27' || m.mode === 'checkout' || m.mode === 'scoring' ? m.visits : m.events;
  if (!Array.isArray(list)) return false;
  try {
    winnerOf(m as unknown as Match);
  } catch {
    return false;
  }
  return true;
}

export type Parsed = { ok: true; history: Match[]; prefs: Partial<Prefs> | null; skipped: number } | { ok: false; error: string };

export function parseBackup(text: string): Parsed {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'Dit bestand is geen back-up van OCHE.' };
  }
  const b = data as Partial<Backup> | null;
  if (!b || b.app !== 'oche' || !Array.isArray(b.history)) return { ok: false, error: 'Dit bestand is geen back-up van OCHE.' };
  if (typeof b.version !== 'number' || b.version > 1)
    return { ok: false, error: 'Deze back-up komt uit een nieuwere versie van OCHE. Werk de app eerst bij.' };
  const history = b.history.filter(isMatch);
  return {
    ok: true,
    history,
    prefs: b.prefs && typeof b.prefs === 'object' ? b.prefs : null,
    skipped: b.history.length - history.length,
  };
}

const when = (m: Match) => m.finishedAt ?? m.startedAt;

/** Both lists together, each match once (the copy already here wins), newest first. */
export function mergeHistory(here: Match[], incoming: Match[]): { history: Match[]; added: number } {
  const ids = new Set(here.map((m) => m.id));
  const fresh = incoming.filter((m) => !ids.has(m.id));
  return { history: [...here, ...fresh].sort((a, b) => when(b) - when(a)), added: fresh.length };
}

/* ---------- CSV ---------- */

const nl2 = (n: number) => n.toFixed(2).replace('.', ',');

function cell(v: string | number): string {
  const s = String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const COLUMNS = [
  'Datum',
  'Tijd',
  'Spel',
  'Variant',
  'Speler',
  'Jij',
  'Bot',
  'Uitslag',
  'Stand',
  '3-darts gemiddelde',
  'Eerste 9',
  'Uitgooi %',
  'Uitgooi raak',
  'Hoogste finish',
  'Beste leg',
  '180',
  '140+',
  '100+',
  'Marks per ronde',
  'Pijlen',
  'Resultaat',
] as const;

/**
 * One row per player per match, for a spreadsheet. Semicolons and decimal commas so Dutch Excel opens it
 * straight away; a byte order mark so it reads the accents right.
 */
export function toCsv(history: Match[], ownerName: string): string {
  const date = new Intl.DateTimeFormat('nl-NL', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const time = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });
  const rows: string[][] = [COLUMNS.slice()];
  for (const m of history) {
    const w = winnerOf(m);
    const me = ownerIndex(m, ownerName);
    const score = matchScore(m);
    const t = new Date(when(m));
    m.players.forEach((name, i) => {
      const r: Record<(typeof COLUMNS)[number], string> = {
        Datum: date.format(t),
        Tijd: time.format(t),
        Spel: MODE_NAME[m.mode],
        Variant: `${modeTitle(m) === MODE_NAME[m.mode] ? '' : `${modeTitle(m)} · `}${modeLine(m)}`,
        Speler: name,
        Jij: i === me ? 'ja' : '',
        Bot: isBot(m, i) ? 'ja' : '',
        Uitslag: m.stopped ? 'gestopt' : m.players.length === 1 ? '' : w === null ? '' : w === i ? 'gewonnen' : 'verloren',
        Stand: String(score[i]),
        '3-darts gemiddelde': '',
        'Eerste 9': '',
        'Uitgooi %': '',
        'Uitgooi raak': '',
        'Hoogste finish': '',
        'Beste leg': '',
        '180': '',
        '140+': '',
        '100+': '',
        'Marks per ronde': '',
        Pijlen: '',
        Resultaat: i === w ? headline(m) : '',
      };
      if (m.mode === 'x01') {
        const st = x01Stats(replay(m).history, i, m.config.outRule);
        Object.assign(r, {
          '3-darts gemiddelde': nl2(st.average),
          'Eerste 9': nl2(st.firstNine),
          'Uitgooi %': st.checkoutChances ? nl2((st.checkoutHits / st.checkoutChances) * 100) : '',
          'Uitgooi raak': `${st.checkoutHits}/${st.checkoutChances}`,
          'Hoogste finish': st.highestFinish ? String(st.highestFinish) : '',
          'Beste leg': st.bestLeg !== null ? String(st.bestLeg) : '',
          '180': String(st.s180),
          '140+': String(st.s140),
          '100+': String(st.s100),
          Pijlen: String(st.darts),
        });
      } else if (m.mode === 'cricket') {
        r['Marks per ronde'] = nl2(marksPerRound(replay(m), i));
      } else if (m.mode === 'clock') {
        r.Pijlen = String(replay(m).darts[i]);
      } else if (m.mode === 'shanghai') {
        r.Pijlen = String(replay(m).darts[i]);
      } else if (m.mode === 'killer') {
        r.Pijlen = String(replay(m).darts[i]);
      } else if (m.mode === 'bobs27') {
        r.Pijlen = String(replay(m).thrown[i]);
      } else if (m.mode === 'checkout') {
        r.Pijlen = String(replay(m).visits[i] * 3);
      } else if (m.mode === 'scoring') {
        r.Pijlen = String(replay(m).thrown[i] * 3);
      }
      rows.push(COLUMNS.map((c) => r[c]));
    });
  }
  return '\uFEFF' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

/* ---------- Saving a file ---------- */

/** Hand a file to the share sheet where the phone has one (so it can go to Files, mail or a drive), else download it. */
export async function saveFile(name: string, type: string, content: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = new Blob([content], { type });
  const file = new File([blob], name, { type });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: name });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
      // Some browsers refuse the type after all: fall back to a download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}

/** oche-2026-12-19 */
export function stamp(prefix: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${prefix}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

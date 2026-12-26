import { describe, expect, it } from 'vitest';
import { makeBackup, mergeHistory, parseBackup, toCsv } from './backup';
import { createMatch } from './match';
import { DEFAULT_PREFS, type Match, type Settings, type X01Match } from './storage';

function x01Played(): X01Match {
  const m = createMatch('x01', ['Noor', 'Sam'], { ...DEFAULT_PREFS.x01, start: 301, legsToWin: 1 }) as X01Match;
  // Noor: 100, 100, then 101 out in three darts; Sam scores 60 in between.
  const turns = [
    { player: 0, score: 100, darts: 3 },
    { player: 1, score: 60, darts: 3 },
    { player: 0, score: 100, darts: 3 },
    { player: 1, score: 60, darts: 3 },
    { player: 0, score: 101, darts: 3 },
  ];
  return { ...m, turns, finishedAt: m.startedAt + 1000 };
}

describe('backup', () => {
  it('round-trips through JSON', () => {
    const m = x01Played();
    const text = JSON.stringify(makeBackup(DEFAULT_PREFS, [m], null));
    const p = parseBackup(text);
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.history).toHaveLength(1);
      expect(p.history[0].id).toBe(m.id);
      expect(p.skipped).toBe(0);
    }
  });

  it('refuses files that are not a back-up', () => {
    expect(parseBackup('hallo').ok).toBe(false);
    expect(parseBackup('{"app":"iets"}').ok).toBe(false);
    expect(parseBackup('{"app":"oche","version":9,"history":[]}').ok).toBe(false);
  });

  it('skips matches it cannot read', () => {
    const good = x01Played();
    const text = JSON.stringify({ app: 'oche', version: 1, history: [good, { id: 'x', mode: 'golf' }, null] });
    const p = parseBackup(text);
    expect(p.ok && p.history.length).toBe(1);
    expect(p.ok && p.skipped).toBe(2);
  });

  it('merges by id, newest first, keeping the copy already here', () => {
    const a = { ...x01Played(), id: 'a', startedAt: 1, finishedAt: 1 } as Match;
    const b = { ...x01Played(), id: 'b', startedAt: 3, finishedAt: 3 } as Match;
    const aOther = { ...a, players: ['Ander', 'Sam'] } as Match;
    const { history, added } = mergeHistory([a], [aOther, b]);
    expect(added).toBe(1);
    expect(history.map((m) => m.id)).toEqual(['b', 'a']);
    expect(history[1].players[0]).toBe('Noor');
  });
});

describe('csv', () => {
  it('writes one row per player with Dutch separators', () => {
    const csv = toCsv([x01Played()], 'Noor');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(3);
    const head = lines[0].replace('\uFEFF', '').split(';');
    const noor = lines[1].split(';');
    const col = (name: string) => noor[head.indexOf(name)];
    expect(col('Speler')).toBe('Noor');
    expect(col('Jij')).toBe('ja');
    expect(col('Uitslag')).toBe('gewonnen');
    expect(col('3-darts gemiddelde')).toBe('100,33');
    expect(col('Uitgooi raak')).toBe('1/1');
    expect(col('Hoogste finish')).toBe('101');
    expect(lines[2].split(';')[head.indexOf('Uitslag')]).toBe('verloren');
  });

  it('quotes names with a semicolon', () => {
    const m = { ...x01Played(), players: ['Jan; de Vries', 'Sam'] } as Match;
    expect(toCsv([m], '')).toContain('"Jan; de Vries"');
  });
});

describe('settings defaults', () => {
  it('moves untouched old defaults to the new ones and keeps choices', async () => {
    const { normalizePrefs } = await import('./storage');
    const old = normalizePrefs({ settings: { quick: [180, 100, 60, 45], botPace: 'calm' } as Settings });
    expect(old.settings).toEqual({ quick: [100, 60, 45, 26], botPace: 'quick', aloud: true, sound: true, v: 2 });
    const chosen = normalizePrefs({ settings: { quick: [180, 100, 60, 26], botPace: 'calm', v: 2 } as Settings });
    expect(chosen.settings).toEqual({ quick: [180, 100, 60, 26], botPace: 'calm', aloud: true, sound: true, v: 2 });
    expect(normalizePrefs({ settings: { ...chosen.settings, aloud: false } }).settings.aloud).toBe(false);
    expect(normalizePrefs({ settings: { ...chosen.settings, sound: false } }).settings.sound).toBe(false);
    expect(normalizePrefs({}).settings).toEqual({ quick: [100, 60, 45, 26], botPace: 'quick', aloud: true, sound: true, v: 2 });
  });
});

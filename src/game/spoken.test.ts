import { describe, expect, it } from 'vitest';
import { numberWord, parseSpoken } from './spoken';

const score = (t: string) => {
  const h = parseSpoken(t);
  return h?.kind === 'score' ? h.score : null;
};

describe('parseSpoken', () => {
  it('knows every total from 0 to 180, joined and split', () => {
    for (let n = 0; n <= 180; n++) {
      const small = numberWord(n % 100);
      const joined = n < 100 ? small : `honderd${n > 100 ? small : ''}`;
      expect(score(joined), joined).toBe(n);
      if (n > 100) expect(score(`honderd ${small}`), small).toBe(n);
      if (n > 20 && n < 100 && n % 10)
        expect(score(joined.replace(/(e|ë)n(?=(twin|der|veer|vijf|zes|zeven|tach|negen)tig)/, ' en ')), joined).toBe(n);
    }
  });

  it('reads a total however it is split', () => {
    expect(score('vijf en veertig')).toBe(45);
    expect(score('honderd en één')).toBe(101);
    expect(score('een honderd veertig')).toBe(140);
    expect(score('honderd vijf en twintig')).toBe(125);
  });

  it('adds up darts said one by one', () => {
    expect(parseSpoken('triple twintig twintig vijf')).toEqual({ kind: 'score', score: 85, darts: 3 });
    expect(score('twintig een vijf')).toBe(26);
    expect(score('triple twintig triple twintig triple twintig')).toBe(180);
    expect(parseSpoken('dubbel zestien')).toEqual({ kind: 'score', score: 32, darts: 1 });
    expect(score('triple negentien mis dubbel twintig')).toBe(97);
    expect(score('bull bull vijfentwintig')).toBe(125);
    expect(score('dubbel bull')).toBe(50);
  });

  it('knows a visit without a score and the words for the scoreboard', () => {
    expect(score('mis')).toBe(0);
    expect(score('niks')).toBe(0);
    expect(parseSpoken('bust')).toEqual({ kind: 'bust' });
    expect(parseSpoken('herstel')).toEqual({ kind: 'undo' });
    expect(parseSpoken('oké')).toEqual({ kind: 'ok' });
  });

  it('asks after scores that sound like another', () => {
    expect(parseSpoken('honderd eenentwintig')).toEqual({ kind: 'score', score: 121, darts: null, twin: true });
    expect(parseSpoken('honderd veertig')).toEqual({ kind: 'score', score: 140, darts: null });
    expect(parseSpoken('eenentachtig')).toEqual({ kind: 'score', score: 81, darts: null });
  });

  it('takes nothing from what does not fit', () => {
    for (const t of [
      '',
      'hallo',
      'ik moet nog veertig',
      '[unk] twintig',
      'honderd negentig',
      'zestig zestig',
      'triple eenentwintig',
      'triple bull',
      'dubbel',
      'twintig twintig twintig twintig',
      'bust twintig',
      'twintig vier',
    ])
      expect(parseSpoken(t), t).toBeNull();
  });
});

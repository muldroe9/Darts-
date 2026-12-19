import { describe, expect, it } from 'vitest';
import { rngFor } from './board';
import { botX01Visit } from './bot';
import { doubleChances } from './checkout';
import { x01Stats } from './stats';
import { editTurn, replayX01, type X01Config, type X01Turn } from './x01';

const cfg: X01Config = { start: 501, inRule: 'straight', outRule: 'double', legsToWin: 2, setsToWin: 1 };
const t = (player: number, score: number, darts = 3, dbl?: number): X01Turn =>
  dbl === undefined ? { player, score, darts } : { player, score, darts, dbl };

describe('darts at the double', () => {
  it('knows how many darts could go at a finishing double', () => {
    expect(doubleChances(40)).toBe(3);
    expect(doubleChances(50)).toBe(3);
    expect(doubleChances(100)).toBe(2);
    expect(doubleChances(120)).toBe(1);
    expect(doubleChances(170)).toBe(1);
    expect(doubleChances(171)).toBe(0);
    expect(doubleChances(159)).toBe(0);
    expect(doubleChances(40, 'single')).toBe(0);
  });

  it('turns the checkout rate into hits per dart when the player told us', () => {
    // 501 = 180 + 180 + 101 (from 141, no dart at a double), then 3 darts at D20 missed, then out with the second dart.
    const turns = [t(0, 180), t(1, 0), t(0, 180), t(1, 0), t(0, 101, 3, 0), t(1, 0), t(0, 0, 3, 3), t(1, 0), t(0, 40, 2, 2)];
    const s = x01Stats(replayX01(cfg, 2, turns).history, 0, 'double');
    expect(s.checkoutHits).toBe(1);
    expect(s.checkoutChances).toBe(5);
  });

  it('falls back to one chance per visit on a finish when nobody said', () => {
    const turns = [t(0, 180), t(1, 0), t(0, 180), t(1, 0), t(0, 101), t(1, 0), t(0, 0), t(1, 0), t(0, 40, 2)];
    // Visits on 141, 40 and 40.
    expect(x01Stats(replayX01(cfg, 2, turns).history, 0, 'double').checkoutChances).toBe(3);
  });

  it('counts the bot darts at the double itself', () => {
    let darts = 0;
    for (let i = 0; i < 200; i++) {
      const v = botX01Visit(40, true, { inRule: 'straight', outRule: 'double' }, 12, rngFor('test', i));
      expect(v.dbl).toBeGreaterThanOrEqual(v.finished ? 1 : 0);
      expect(v.dbl).toBeLessThanOrEqual(v.hits.length);
      darts += v.dbl ?? 0;
    }
    expect(darts).toBeGreaterThan(200);
    expect(botX01Visit(40, true, { inRule: 'straight', outRule: 'single' }, 12).dbl).toBeUndefined();
  });

  it('gives the bot the same darts for the same match and move', () => {
    const a = botX01Visit(501, true, cfg, 10, rngFor('match-a', 7));
    const b = botX01Visit(501, true, cfg, 10, rngFor('match-a', 7));
    const c = botX01Visit(501, true, cfg, 10, rngFor('match-a', 8));
    expect(b.hits.map((h) => h.label)).toEqual(a.hits.map((h) => h.label));
    expect(c.hits.map((h) => h.label).join()).not.toBe(a.hits.map((h) => h.label).join());
  });
});

describe('editing a visit', () => {
  const turns = [t(0, 60), t(1, 45), t(0, 100), t(1, 26)];

  it('changes a score and everything after it follows', () => {
    const r = editTurn(cfg, 2, turns, 0, 85);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = replayX01(cfg, 2, r.turns);
    expect(s.remaining).toEqual([501 - 85 - 100, 501 - 45 - 26]);
  });

  it('trims double counts of later visits that no longer started on a finish', () => {
    const later = [t(0, 180), t(1, 0), t(0, 180), t(1, 0), t(0, 101, 3, 0), t(1, 0), t(0, 0, 3, 3)];
    const r = editTurn(cfg, 2, later, 0, 140);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.turns[6].dbl).toBe(doubleChances(80));
  });

  it('refuses impossible scores', () => {
    const r = editTurn(cfg, 2, turns, 1, 179);
    expect(r.ok).toBe(false);
  });

  it('refuses a change that would end a leg somewhere else', () => {
    // Player 0 left on 40 then checks out; making the earlier visit smaller turns that finish into a plain score.
    const out = [t(0, 180), t(1, 0), t(0, 180), t(1, 0), t(0, 101), t(1, 0), t(0, 40, 1)];
    expect(editTurn(cfg, 2, out, 4, 100).ok).toBe(false);
    // And a change that would finish a leg early is refused too.
    const open = [t(0, 180), t(1, 0), t(0, 180), t(1, 0), t(0, 100), t(1, 0)];
    expect(editTurn(cfg, 2, open, 4, 141).ok).toBe(false);
  });

  it('keeps a finish valid and trims what no longer fits', () => {
    const out = [t(0, 180), t(1, 0), t(0, 180), t(1, 0), t(0, 81), t(1, 0), t(0, 60, 2, 1)];
    // 81 → 101 leaves 40 instead of 60: the finish of 40 still ends the leg, darts and double count stay valid.
    const r = editTurn(cfg, 2, out, 4, 101);
    expect(r.ok).toBe(false);
    const r2 = editTurn(cfg, 2, out, 6, 60);
    expect(r2.ok).toBe(true);
  });
});

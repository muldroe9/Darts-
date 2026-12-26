import { describe, expect, it } from 'vitest';
import { covered, Leveler, talksOn } from './level';

const RATE = 16000;
/** Quiet, with a voice (or a bang) of a given loudness in parts of it. */
function tape(seconds: number, parts: [from: number, to: number, loud: number][]): Float32Array {
  const x = new Float32Array(seconds * RATE);
  for (let i = 0; i < x.length; i++) {
    const t = i / RATE;
    const loud = Math.max(0.0004, ...parts.filter(([a, b]) => t >= a && t < b).map((p) => p[2]));
    x[i] = loud * Math.sin(2 * Math.PI * 220 * t);
  }
  return x;
}
function run(l: Leveler, x: Float32Array, block = 4096): Float32Array {
  const out: number[] = [];
  for (let i = 0; i < x.length; i += block) out.push(...l.push(x.slice(i, i + block)));
  return Float32Array.from(out);
}
const peak = (x: Float32Array, a: number, b: number) => x.slice(a * RATE, b * RATE).reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('the volume of the microphone', () => {
  it('makes a soft voice as loud as a near one', () => {
    for (const loud of [0.025, 0.06, 0.25, 0.9]) {
      const y = run(new Leveler(RATE), tape(4, [[2, 3, loud]]));
      expect(peak(y, 2.1, 2.9)).toBeGreaterThan(0.15);
      expect(peak(y, 2.1, 2.9)).toBeLessThan(0.35);
    }
  });

  it('is there again soon after a bang', () => {
    const y = run(
      new Leveler(RATE),
      tape(4, [
        [1, 1.3, 1],
        [2, 3, 0.025],
      ]),
    );
    expect(peak(y, 2.05, 2.3)).toBeGreaterThan(0.1);
  });

  it('leaves a quiet room quiet', () => {
    expect(peak(run(new Leveler(RATE), tape(4, [])), 1, 3.7)).toBeLessThan(0.02);
  });

  it('gives all sound in order, whatever the size of the blocks', () => {
    const x = tape(3, [[1, 2, 0.1]]);
    const a = run(new Leveler(RATE), x);
    const b = run(new Leveler(RATE), x, 700);
    const n = Math.min(a.length, b.length);
    expect(n).toBeGreaterThan(2.7 * RATE);
    expect(a.slice(0, n)).toEqual(b.slice(0, n));
  });

  it('knows a word that began under a bang, also after not listening', () => {
    const l = new Leveler(RATE);
    run(
      l,
      tape(4, [
        [1, 1.95, 1],
        [2, 2.6, 0.06],
      ]),
    );
    expect(covered(l.around(2, 2.6).before, 1)).toBe(true);
    l.drop();
    // 3.76 of the 4 seconds were passed on: from there the clock goes on.
    run(l, tape(4, [[2, 2.6, 0.06]]));
    expect(l.around(5.76, 6.36).before).toBeLessThan(0.1);
    expect(covered(0.1, 0.5)).toBe(false);
  });

  it('knows that there was more to it, before or after', () => {
    const l = new Leveler(RATE);
    run(l, tape(4, [[2, 3, 0.06]]));
    expect(covered(l.around(2.5, 3).before, 1)).toBe(true);
    expect(covered(l.around(2, 3).before, 0.5)).toBe(false);
    expect(talksOn(l.around(2, 2.5).after)).toBe(true);
    expect(talksOn(l.around(2, 3).after)).toBe(false);
  });
});

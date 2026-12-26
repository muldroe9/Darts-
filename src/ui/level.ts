/**
 * The volume of the microphone, kept steady for the recognizer. That hears far less in a soft voice than in a
 * loud one, and a phone turns its microphone down for seconds after a bang such as a door. Here a voice sets its
 * own volume the moment it starts, whatever came before it.
 */

/** Frames of 10 ms. */
const PER_SECOND = 100;
/** Looked ahead, so the first syllable has its volume already. What goes out is this much later. */
const AHEAD = 24;
const BEHIND = 5;
/** The noise of the room is taken over this long. */
const ROOM = 200;
/** Peaks are kept for as long as anything said can take. */
const KEPT = 6000;

/** How loud a voice is made, as a part of full scale, and how soft the room is left. */
const VOICE = 0.25;
const HUSH = 0.008;
/** No more than this, or people talking further away come in as loud as the player. */
const MOST = 12;
const LEAST = 0.05;

function percentile(x: number[], p: number): number {
  const s = [...x].sort((a, b) => a - b);
  const i = ((s.length - 1) * p) / 100;
  const k = Math.floor(i);
  return s[k] + (s[Math.min(k + 1, s.length - 1)] - s[k]) * (i - k);
}

export class Leveler {
  private readonly size: number;
  /** Came in and not yet passed on. */
  private wait: Float32Array[] = [];
  private rest = new Float32Array(0);
  /** The peak of each frame as it came in, from frame `first` on. */
  private peaks: number[] = [];
  private first = 0;
  private gain = 1;

  constructor(rate: number) {
    this.size = Math.round(rate / PER_SECOND);
  }

  /** Takes sound of any length, and gives what is ready of it. */
  push(sound: Float32Array): Float32Array {
    const all = new Float32Array(this.rest.length + sound.length);
    all.set(this.rest);
    all.set(sound, this.rest.length);
    let at = 0;
    for (; at + this.size <= all.length; at += this.size) {
      const frame = all.slice(at, at + this.size);
      this.wait.push(frame);
      this.peaks.push(frame.reduce((m, v) => Math.max(m, Math.abs(v)), 0));
    }
    this.rest = all.slice(at);

    const ready = Math.max(0, this.wait.length - AHEAD);
    const out = new Float32Array(ready * this.size);
    for (let f = 0; f < ready; f++) {
      const from = this.gain;
      this.gain = this.next(this.peaks.length - this.wait.length + f);
      const frame = this.wait[f];
      for (let i = 0; i < frame.length; i++) {
        const g = from + ((this.gain - from) * (i + 1)) / frame.length;
        out[f * this.size + i] = Math.max(-1, Math.min(1, frame[i] * g));
      }
    }
    this.wait.splice(0, ready);
    const old = this.peaks.length - KEPT;
    if (old > 0) {
      this.peaks.splice(0, old);
      this.first += old;
    }
    return out;
  }

  private next(i: number): number {
    const room = Math.max(percentile(this.peaks.slice(Math.max(0, i - ROOM), i + 1), 20), 2e-5);
    const loud = percentile(this.peaks.slice(Math.max(0, i - BEHIND), i + AHEAD + 1), 95);
    let g: number;
    if (loud > 4 * room) g = Math.min(VOICE / loud, this.gain * 1.03, MOST);
    else g = Math.min(MOST, HUSH / room, this.gain * 1.3);
    return Math.max(g, LEAST);
  }

  /** Forgets what was not passed on yet: the microphone is not listened to for a while. */
  drop() {
    this.peaks.length -= this.wait.length;
    this.wait = [];
    this.rest = new Float32Array(0);
  }

  /**
   * How loud it was right before and right after something said, against the voice itself: about 1 when there was
   * more to it than was heard, far over 1 for a bang. Times in seconds of the sound passed on.
   */
  around(start: number, end: number): { before: number; after: number } {
    const part = (a: number, b: number) =>
      this.peaks.slice(
        Math.max(0, Math.round(a * PER_SECOND) - this.first),
        Math.max(0, Math.round(b * PER_SECOND) - this.first),
      );
    const voice = part(start, end);
    const against = (x: number[]) => (x.length && voice.length ? percentile(x, 70) / Math.max(1e-5, percentile(voice, 70)) : 0);
    return { before: against(part(start - 0.3, start - 0.03)), after: against(part(end + 0.05, end + 0.35)) };
  }
}

/**
 * The first word heard may not be the first word said: "honderd veertig" is then taken for "veertig". Something as
 * loud as the voice itself right before it is a word that was missed. Far louder is a bang, and the rest of the
 * words may still be right.
 */
export const covered = (before: number, conf: number) =>
  (before >= 0.6 && before < 2) || (before >= 2 && conf < 0.9) || before >= 5;

/** Someone who talks on after a number is not calling a score. */
export const talksOn = (after: number) => after >= 0.5 && after < 2;

/**
 * The sounds of the scoreboard, made here and not recorded: a tick per key, and a sound of its own for every
 * big moment, so a player at the board hears that the score is in. They follow the mute switch of an iPhone and
 * leave music that is playing alone.
 */
import { quiet } from './voice';

export type Sound = 'tick' | 'enter' | 'back' | 'bust' | '180' | 'leg' | 'match' | 'record' | 'lost' | 'beaten' | 'cup';

/** When the darts land and when the words come up, in ms. The pictures of a moment keep to the same times. */
export const BEAT = { hits: [120, 340, 560], up: 640, shot: 120, shotUp: 220 };

/** Not to be heard as a score by the microphone, in ms. */
const LONG: Partial<Record<Sound, number>> = {
  bust: 500,
  '180': 1900,
  leg: 1100,
  match: 1700,
  record: 1900,
  lost: 1000,
  beaten: 1900,
  cup: 2600,
};

const NOTE = { E4: 329.6, F4: 349.2, G4: 392, A4: 440, C5: 523.3, E5: 659.3, G5: 784, C6: 1046.5, E6: 1318.5, G6: 1568 };

let hiss: AudioBuffer | null = null;
function noise(c: BaseAudioContext): AudioBuffer {
  if (hiss?.sampleRate === c.sampleRate) return hiss;
  hiss = c.createBuffer(1, c.sampleRate / 4, c.sampleRate);
  const d = hiss.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return hiss;
}

/** Straight up, then dying away. */
function swell(c: BaseAudioContext, out: AudioNode, t: number, gain: number, attack: number, decay: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(
  c: BaseAudioContext,
  out: AudioNode,
  t: number,
  o: { hz: number; to?: number; type?: OscillatorType; gain: number; attack?: number; decay: number },
) {
  const osc = c.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.hz, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.decay);
  const attack = o.attack ?? 0.002;
  osc.connect(swell(c, out, t, o.gain, attack, o.decay));
  osc.start(t);
  osc.stop(t + attack + o.decay + 0.02);
}

function puff(c: BaseAudioContext, out: AudioNode, t: number, o: { hz: number; q: number; gain: number; decay: number }) {
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = o.hz;
  f.Q.value = o.q;
  src.connect(f);
  f.connect(swell(c, out, t, o.gain, 0.001, o.decay));
  src.start(t);
  src.stop(t + o.decay + 0.02);
}

/** A dart going into sisal: a dull knock with a bit of point in it. */
function thud(c: BaseAudioContext, out: AudioNode, t: number, gain = 1) {
  tone(c, out, t, { hz: 260, to: 95, gain: 0.55 * gain, decay: 0.11 });
  puff(c, out, t, { hz: 620, q: 0.8, gain: 0.7 * gain, decay: 0.06 });
  puff(c, out, t, { hz: 2600, q: 1.2, gain: 0.16 * gain, decay: 0.02 });
}

/** A struck bar: the note, and a brighter one on top that is gone sooner. */
function bell(c: BaseAudioContext, out: AudioNode, t: number, hz: number, gain: number, decay = 0.9) {
  tone(c, out, t, { hz, type: 'triangle', gain: gain * 1.3, attack: 0.004, decay });
  tone(c, out, t, { hz: hz * 2, gain: gain * 0.35, attack: 0.003, decay: decay * 0.5 });
  tone(c, out, t, { hz: hz * 3.01, gain: gain * 0.12, attack: 0.002, decay: decay * 0.22 });
}

/** A soft low note that sinks a little, with its octave so the speaker of a phone has something to play. */
function sigh(c: BaseAudioContext, out: AudioNode, t: number, hz: number, decay: number) {
  [1, 2].forEach((k) =>
    tone(c, out, t, { hz: hz * k, to: hz * k * 0.97, type: 'triangle', gain: 0.4 / k, attack: 0.015, decay }),
  );
}

/** Puts a sound on the clock of an audio context, from `t` on. */
export function compose(name: Sound, c: BaseAudioContext, out: AudioNode, t: number) {
  const at = (ms: number) => t + ms / 1000;
  switch (name) {
    case 'tick':
      puff(c, out, t, { hz: 2300, q: 0.9, gain: 0.8, decay: 0.022 });
      tone(c, out, t, { hz: 1150, to: 780, gain: 0.16, decay: 0.03 });
      return;
    case 'back':
      puff(c, out, t, { hz: 1300, q: 0.9, gain: 0.8, decay: 0.026 });
      tone(c, out, t, { hz: 620, to: 430, gain: 0.16, decay: 0.04 });
      return;
    case 'enter':
      puff(c, out, t, { hz: 1900, q: 0.9, gain: 0.7, decay: 0.022 });
      tone(c, out, t, { hz: NOTE.C5, type: 'triangle', gain: 0.22, decay: 0.09 });
      tone(c, out, at(65), { hz: NOTE.G5, type: 'triangle', gain: 0.24, decay: 0.16 });
      return;
    case 'bust':
      // Not lower: the speaker of a phone has nothing under 300 Hz.
      [1, 2].forEach((k) => {
        tone(c, out, t, { hz: 466 * k, to: 440 * k, type: 'triangle', gain: 0.32 / k, attack: 0.006, decay: 0.2 });
        tone(c, out, at(170), { hz: 349 * k, to: 311 * k, type: 'triangle', gain: 0.36 / k, attack: 0.006, decay: 0.42 });
      });
      return;
    case '180':
      BEAT.hits.forEach((ms, i) => thud(c, out, at(ms), 0.8 + i * 0.1));
      [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((hz, i) => bell(c, out, at(BEAT.up + i * 75), hz, 0.17 + i * 0.015, 1));
      return;
    case 'leg':
    case 'match':
      thud(c, out, at(BEAT.shot));
      [NOTE.G5, NOTE.C6].forEach((hz, i) => bell(c, out, at(BEAT.shotUp + i * 120), hz, 0.19, 0.75));
      if (name === 'match') {
        [NOTE.C5, NOTE.E5, NOTE.G5].forEach((hz) => bell(c, out, at(BEAT.shotUp + 330), hz, 0.12, 1.2));
        bell(c, out, at(BEAT.shotUp + 330), NOTE.E6, 0.12, 1.1);
      }
      return;
    case 'record':
      thud(c, out, at(BEAT.shot));
      [NOTE.C5, NOTE.G5, NOTE.C6, NOTE.E6, NOTE.G6].forEach((hz, i) =>
        bell(c, out, at(BEAT.shotUp + i * 95), hz, 0.17 - i * 0.012, 1.1),
      );
      return;
    case 'lost':
      thud(c, out, at(BEAT.shot), 0.8);
      sigh(c, out, at(BEAT.shotUp), NOTE.G4, 0.26);
      sigh(c, out, at(BEAT.shotUp + 200), NOTE.E4, 0.6);
      return;
    case 'beaten':
      // The bot is pleased with itself, and then it goes down three steps for you.
      thud(c, out, at(BEAT.shot));
      [NOTE.G5, NOTE.C6, NOTE.G5, NOTE.E6].forEach((hz, i) =>
        tone(c, out, at(BEAT.shotUp + i * 75), { hz, type: 'square', gain: 0.12, attack: 0.004, decay: 0.075 }),
      );
      sigh(c, out, at(BEAT.shotUp + 420), NOTE.C5, 0.3);
      sigh(c, out, at(BEAT.shotUp + 660), NOTE.A4, 0.3);
      sigh(c, out, at(BEAT.shotUp + 900), NOTE.F4, 0.95);
      return;
    case 'cup': {
      // Three short, then up: the fanfare of a prize-giving.
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2400;
      f.connect(out);
      const horn = (ms: number, hz: number, decay: number) =>
        [0.5, 1, 1.004].forEach((k) =>
          tone(c, f, at(ms), { hz: hz * k, type: 'sawtooth', gain: k === 0.5 ? 0.05 : 0.07, attack: 0.02, decay }),
        );
      [0, 140, 280].forEach((ms) => horn(ms, NOTE.G4, 0.16));
      horn(430, NOTE.C5, 0.4);
      horn(700, NOTE.E5, 0.4);
      [NOTE.C5, NOTE.E5, NOTE.G5].forEach((hz) => horn(980, hz, 1.5));
      [NOTE.C6, NOTE.E6, NOTE.G6].forEach((hz, i) => bell(c, out, at(1000 + i * 90), hz, 0.09, 1.4));
      return;
    }
  }
}

let on = true;
let ctx: AudioContext | null = null;
let master: AudioNode | null = null;

/** An iPhone plays nothing before a tap, and forgets it was allowed after a call or a while in the back. */
function wake() {
  if (!on || !('AudioContext' in window)) return;
  if (!ctx) {
    mix();
    ctx = new AudioContext();
    // Sounds on top of each other never crackle.
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.ratio.value = 12;
    limit.attack.value = 0.002;
    limit.release.value = 0.12;
    limit.connect(ctx.destination);
    master = limit;
  }
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}

/** Beside the music of another app, except while the microphone is on: then the phone has to choose for itself. */
export function mix(mic = false) {
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  try {
    if (session) session.type = mic ? 'auto' : 'ambient';
  } catch {
    // An older iPhone: the sounds play as they are.
  }
}

export function setSound(value: boolean) {
  on = value;
  if (!on) void ctx?.suspend().catch(() => {});
}

export function play(name: Sound) {
  if (!on || !ctx || !master) return;
  const c = ctx;
  const out = master;
  const start = () => {
    const long = LONG[name];
    if (long) quiet(long);
    compose(name, c, out, c.currentTime + 0.005);
  };
  if (c.state === 'running') return start();
  // While the bot throws nobody taps, and the phone may have put the sound to sleep. Too late is worse than silent.
  const asked = Date.now();
  c.resume().then(
    () => on && c.state === 'running' && Date.now() - asked < 400 && start(),
    () => {},
  );
}

/** Every key ticks, wherever it is; the keys that put a whole score in have a sound that says so. */
export function wireSounds(): () => void {
  const down = (e: PointerEvent) => {
    const key = e.target instanceof Element ? e.target.closest('.key, .visit .btn') : null;
    if (!key || key.matches(':disabled') || key.closest('[inert]')) return;
    play(key.matches('.keys:not(.keys--game) > .key--ok, .key--quick') ? 'enter' : key.matches('.key--plain') ? 'back' : 'tick');
  };
  const taps = ['pointerup', 'touchend', 'click', 'keydown'] as const;
  document.addEventListener('pointerdown', down, { passive: true });
  taps.forEach((t) => document.addEventListener(t, wake, { capture: true, passive: true }));
  return () => {
    document.removeEventListener('pointerdown', down);
    taps.forEach((t) => document.removeEventListener(t, wake, { capture: true }));
  };
}

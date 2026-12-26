/**
 * Reads back what went in, with the voice of the phone itself, so nobody has to walk to the board to check.
 * While it talks the microphone must not listen: the app would take its own "zestig" for the next score.
 */

/** Listening again starts this long after the last word, for the echo in the room. */
const TAIL = 400;

let until = 0;
let turn = 0;

export const isTalking = () => performance.now() < until;

/** Something else is making noise: not to be listened to either. */
export function quiet(ms: number) {
  until = Math.max(until, performance.now() + ms);
}

/** To be called in a tap: an iPhone only lets a voice speak that was first used in one. */
export function unlockVoice() {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  window.speechSynthesis.speak(u);
}

export function talk(text: string) {
  if (!('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  // A phrase that never ended (it happens on iPhones) would keep every next one waiting.
  if (synth.speaking || synth.pending) synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'nl-NL';
  const voices = synth.getVoices().filter((v) => /^nl([-_]|$)/i.test(v.lang));
  const voice = voices.find((v) => /nl[-_]nl/i.test(v.lang) && v.localService) ?? voices.find((v) => v.localService) ?? voices[0];
  if (voice) u.voice = voice;
  const mine = ++turn;
  // The end is not always reported either: never deaf for longer than the words can take.
  const hold = () => {
    if (mine === turn) until = performance.now() + 1600 + text.length * 90;
  };
  hold();
  u.onstart = hold;
  const done = () => {
    if (mine === turn) until = Math.min(until, performance.now() + TAIL);
  };
  u.onend = done;
  u.onerror = done;
  synth.speak(u);
}

export function hush() {
  turn++;
  until = 0;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

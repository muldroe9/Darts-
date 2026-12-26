import type { VoskClient } from '@lichess-org/vosk-browser';
import wasmUrl from '@lichess-org/vosk-browser/dist/vosk.wasm?url';
import workerUrl from '@lichess-org/vosk-browser/dist/vosk.worker.js?url';
import { useCallback, useEffect, useRef, useState } from 'react';
import { spokenPhrases } from '../game/spoken';
import { covered, Leveler, talksOn } from './level';
import { mix } from './sound';
import { hush, isTalking, unlockVoice } from './voice';

/**
 * Saying the score. Speech is recognized on the device itself, with a Dutch model that is fetched once: the
 * recognition built into iPhones does not work in an app on the Home Screen, and nothing said leaves the phone.
 */

export type SpeechState = 'off' | 'loading' | 'on';

const MODEL_URL = new URL('speech/nl.tar.gz', document.baseURI).href;
/** The model is fetched into this cache with progress, and taken from it by the worker (see vite.config.ts). */
const CACHE = 'oche-speech';
const READY = 'oche.speech.v1';

export const speechSupported = () =>
  typeof WebAssembly !== 'undefined' && 'AudioWorkletNode' in window && !!navigator.mediaDevices?.getUserMedia;

/** The model was fetched before: the first-time explanation can be skipped. */
export const speechReady = () => {
  try {
    return localStorage.getItem(READY) === '1';
  } catch {
    return false;
  }
};

let client: Promise<VoskClient> | null = null;

async function fetchModel(onProgress: (part: number) => void) {
  // Without a service worker in charge the cache is not read by the worker: let that fetch it itself.
  if (speechReady() || !navigator.serviceWorker?.controller || !('caches' in window)) return;
  const cache = await caches.open(CACHE);
  if (await cache.match(MODEL_URL)) return;
  const res = await fetch(MODEL_URL);
  if (!res.ok || !res.body) throw new Error(`model ${res.status}`);
  const total = Number(res.headers.get('Content-Length')) || 0;
  const parts: BlobPart[] = [];
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value as BlobPart);
    got += value.length;
    if (total) onProgress(Math.min(1, got / total));
  }
  await cache.put(MODEL_URL, new Response(new Blob(parts), { headers: { 'Content-Length': String(got) } }));
}

function load(onProgress: (part: number) => void): Promise<VoskClient> {
  client ??= (async () => {
    await fetchModel(onProgress);
    const { VoskClient } = await import('@lichess-org/vosk-browser');
    const c = new VoskClient({ modelUrl: MODEL_URL, wasmUrl, workerUrl, logLevel: -1 });
    await new Promise<void>((resolve, reject) => {
      c.on('load', (m) => (m.event === 'load' && m.result ? resolve() : reject(new Error('load'))));
      c.on('error', (m) => reject(new Error(m.event === 'error' ? m.error : 'load')));
    });
    try {
      localStorage.setItem(READY, '1');
      // The worker keeps the unpacked model itself; the archive has done its job.
      if ('caches' in window) await (await caches.open(CACHE)).delete(MODEL_URL);
    } catch {
      // Only space: the speech itself works.
    }
    return c;
  })();
  // A failed attempt may be made again.
  client.catch(() => (client = null));
  return client;
}

/** Sends the microphone on in blocks of a tenth of a second or so. */
const WORKLET = `registerProcessor('oche-mic', class extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(4096); this.n = 0; }
  process(inputs) {
    const c = inputs[0][0];
    if (c) for (let i = 0; i < c.length; i++) {
      this.b[this.n++] = c[i];
      if (this.n === this.b.length) { this.port.postMessage(this.b, [this.b.buffer]); this.b = new Float32Array(4096); this.n = 0; }
    }
    return true;
  }
});`;

type Word = { conf: number; word: string; start: number; end: number };

async function listen(
  c: VoskClient,
  ctx: AudioContext,
  stream: MediaStream,
  on: { said: (text: string, conf: number) => void; busy: (text: string) => void; deaf: () => boolean },
) {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' }));
  await ctx.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
  const rec = new c.KaldiRecognizer(ctx.sampleRate, JSON.stringify(spokenPhrases()));
  rec.setWords(true);
  const level = new Leveler(ctx.sampleRate);
  let wasDeaf = false;
  let skip = false;
  rec.on('result', (m) => {
    if (m.event !== 'result') return;
    on.busy('');
    if (skip) {
      skip = false;
      return;
    }
    const words: Word[] = m.result.result ?? [];
    if (!m.result.text) return;
    const conf = Math.min(1, ...words.map((w) => w.conf));
    const { before, after } = words.length ? level.around(words[0].start, words[words.length - 1].end) : { before: 0, after: 0 };
    if (talksOn(after)) return;
    on.said(m.result.text, covered(before, conf) ? 0 : conf);
  });
  rec.on('partialresult', (m) => {
    if (m.event === 'partialresult' && !skip) on.busy(m.result.partial ?? '');
  });
  const source = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'oche-mic', { numberOfOutputs: 1 });
  node.port.onmessage = (e: MessageEvent<Float32Array>) => {
    const deaf = on.deaf();
    if (deaf && !wasDeaf) {
      // What was being said is not for whoever comes next.
      skip = true;
      on.busy('');
      rec.retrieveFinalResult();
      level.drop();
    }
    wasDeaf = deaf;
    if (deaf) return;
    const sound = level.push(e.data);
    if (sound.length) rec.acceptWaveformFloat(sound, ctx.sampleRate);
  };
  source.connect(node);
  // Safari only runs what leads to the speakers; the node itself is silent.
  node.connect(ctx.destination);
  return () => {
    node.port.onmessage = null;
    source.disconnect();
    node.disconnect();
    rec.remove();
  };
}

const problem = (e: unknown): string => {
  const name = (e as Error)?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'De microfoon mag niet aan. Sta hem toe bij de instellingen van je telefoon.';
  if (name === 'NotFoundError') return 'Geen microfoon gevonden.';
  if (!navigator.onLine) return 'Voor de eerste keer heb je internet nodig.';
  return 'Spraak werkt nu niet. Probeer het nog eens.';
};

/**
 * The microphone of a scoreboard. It stays on until it is turned off, the app goes to the back or the screen
 * closes. `deaf` keeps it from listening for a while, such as when the bot throws.
 */
export function useSpeech(opts: {
  deaf: boolean;
  /** `conf` is how sure the recognizer is of the least certain word, 0 to 1. Nought when part of it was missed. */
  onHeard: (text: string, conf: number) => void;
  onProblem: (text: string) => void;
}) {
  const [state, setState] = useState<SpeechState>('off');
  const [progress, setProgress] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const latest = useRef(opts);
  latest.current = opts;
  const close = useRef<(() => void) | null>(null);
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current++;
    close.current?.();
    close.current = null;
    setState('off');
    setProgress(null);
    setBusy('');
  }, []);

  const start = useCallback(async () => {
    const id = ++run.current;
    setState('loading');
    // Made in the tap itself: an iPhone keeps a sound context made later silent.
    mix(true);
    const ctx = new AudioContext();
    const undo: (() => void)[] = [() => mix(), () => void ctx.close().catch(() => {}), hush];
    close.current = () =>
      undo
        .splice(0)
        .reverse()
        .forEach((f) => f());
    const wake = () => {
      if (run.current === id && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => {});
    };
    wake();
    // On an iPhone the voice, or a message coming in, can put the microphone on hold.
    ctx.onstatechange = wake;
    unlockVoice();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // As it is: what a phone does to a voice for a call takes the first syllable off a word after a silence, and
        // turns everything down after a bang. The app does not listen while it talks, so there is no echo to take out.
        audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      const end = () => stream.getTracks().forEach((t) => t.stop());
      if (run.current !== id) return end();
      undo.push(end);
      const c = await load((part) => run.current === id && setProgress(part));
      if (run.current !== id) return;
      const off = await listen(c, ctx, stream, {
        said: (text, conf) => run.current === id && latest.current.onHeard(text, conf),
        busy: (t) => run.current === id && setBusy(t),
        deaf: () => latest.current.deaf || isTalking(),
      });
      if (run.current !== id) return off();
      undo.push(off);
      // A call or another app can take the microphone away.
      stream.getAudioTracks()[0]?.addEventListener('ended', () => run.current === id && stop());
      setState('on');
    } catch (e) {
      if (run.current !== id) return;
      stop();
      latest.current.onProblem(problem(e));
    }
  }, [stop]);

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && close.current && stop();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      run.current++;
      close.current?.();
      close.current = null;
    };
  }, [stop]);

  return { state, progress, busy, start, stop };
}

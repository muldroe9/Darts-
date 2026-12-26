import { useEffect, useRef, useState, type CSSProperties } from 'react';
import hit1 from '../../art/hit1.webp';
import hit2 from '../../art/hit2.webp';
import hit3 from '../../art/hit3.webp';
import shot from '../../art/shot.webp';
import { BEAT, play, type Sound } from '../sound';
import { Arrow, Undo } from './Icons';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** A number that counts to its new value, like a broadcast scoreboard. */
export function Count({ value, ms = 420 }: { value: number; ms?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || reduced()) {
      from.current = value;
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      const v = Math.round(start + (value - start) * eased);
      from.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{shown}</>;
}

/** A figure that runs up from nothing when it comes on the screen, and on to its new value after that. */
export function RunUp({ value, format, ms = 700 }: { value: number; format: (n: number) => string; ms?: number }) {
  const [shown, setShown] = useState(() => (reduced() ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = reduced() ? 1 : Math.min(1, Math.max(0, t - t0) / ms);
      // At the end the value itself, not a sum that is a hair off.
      from.current = k < 1 ? start + (value - start) * (1 - Math.pow(1 - k, 3)) : value;
      setShown(from.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** Legs won toward the target, as filled dots. Falls back to a number for long matches. */
export function LegDots({ won, of, label }: { won: number; of: number; label: string }) {
  if (of > 7)
    return (
      <span className="dots num" aria-label={`${label} ${won} van ${of}`}>
        {won}/{of}
      </span>
    );
  return (
    <span className="dots" role="img" aria-label={`${label} ${won} van ${of}`}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={`dot${i < won ? ' dot--on' : ''}`} />
      ))}
    </span>
  );
}

export type MomentKind = '180' | 'gameshot' | 'record' | 'bust';
export interface MomentData {
  id: number;
  kind: MomentKind;
  big: string;
  sub?: string;
  /** The whole match, not only a leg. */
  match?: boolean;
  /** Not for the people at the board to cheer about: a bot that wins, a score below zero. */
  lost?: boolean;
}

const SCENE: Record<MomentKind, string[]> = { '180': [hit1, hit2, hit3], gameshot: [shot], record: [shot], bust: [shot] };
const LASTS: Record<MomentKind, number> = { '180': 2600, gameshot: 2200, record: 3000, bust: 1500 };

/** How long a moment keeps the screen: the bot does not throw behind it. */
export const momentTime = (m: MomentData | null) => (m ? LASTS[m.kind] : 0);

const soundOf = (m: MomentData): Sound =>
  m.kind === '180' || m.kind === 'bust'
    ? m.kind
    : m.lost
      ? m.match
        ? 'beaten'
        : 'lost'
      : m.kind === 'record'
        ? 'record'
        : m.match
          ? 'match'
          : 'leg';

/** The big moments get the whole screen for a beat, then step aside: the darts go in, then the words come up. */
export function Moment({ m, onDone }: { m: MomentData | null; onDone: () => void }) {
  // At hand before they are needed: a dart that lands late is no dart.
  useEffect(() => {
    for (const src of [hit1, hit2, hit3, shot]) new Image().src = src;
  }, []);
  useEffect(() => {
    if (!m) return;
    play(soundOf(m));
    const t = window.setTimeout(onDone, LASTS[m.kind]);
    return () => window.clearTimeout(t);
  }, [m, onDone]);
  if (!m) return null;
  const hits = m.kind === '180';
  const figure = !hits && /^[−\d,/-]+$/.test(m.big);
  return (
    <div
      className={`moment moment--${m.kind}${m.lost ? ' moment--lost' : ''}${figure ? ' moment--figure' : ''}`}
      style={{ '--ms': `${LASTS[m.kind]}ms`, '--up': `${hits ? BEAT.up : BEAT.shotUp}ms` } as CSSProperties}
      key={m.id}
      onClick={onDone}
      aria-hidden
    >
      <div className="moment__scene">
        {SCENE[m.kind].map((src, i) => (
          <img
            key={src}
            className="moment__shot"
            style={{ animationDelay: `${hits ? BEAT.hits[i] : BEAT.shot}ms` }}
            src={src}
            alt=""
            draggable={false}
          />
        ))}
      </div>
      <div className="moment__inner">
        <span className="moment__big x num">{m.big}</span>
        {m.sub && <span className="moment__sub">{m.sub}</span>}
      </div>
    </div>
  );
}

/** Takes the place of the keys once a game is over: on to the result, or take the last throw back. */
export function OverPad(props: { label?: string; onLeave: () => void; onUndo?: () => void }) {
  return (
    <section className="pad overpad" aria-label="Klaar">
      <button type="button" className="cta press" onClick={props.onLeave}>
        {props.label ?? 'Uitslag'}
        <span className="cta__arrow">
          <Arrow />
        </span>
      </button>
      {props.onUndo && (
        <button type="button" className="btn btn--staal press" onClick={props.onUndo}>
          <Undo size={16} /> Laatste invoer herstellen
        </button>
      )}
    </section>
  );
}

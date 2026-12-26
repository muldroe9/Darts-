import { useEffect, useRef, useState, type CSSProperties } from 'react';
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
}

/** A long single word ("Shanghai") gets a size that fits the screen width; it cannot wrap. */
function fit(m: MomentData): CSSProperties | undefined {
  if (m.kind === '180') return undefined;
  const longest = Math.max(...m.big.split(/\s+/).map((w) => w.length));
  return longest > 6 ? { fontSize: `min(${(100 / longest).toFixed(1)}vw, 72px)` } : undefined;
}

/** The big moments get the whole screen for a beat, then step aside. */
export function Moment({ m, onDone }: { m: MomentData | null; onDone: () => void }) {
  useEffect(() => {
    if (!m) return;
    const t = window.setTimeout(onDone, m.kind === 'bust' ? 1100 : m.kind === 'record' ? 2800 : 1900);
    return () => window.clearTimeout(t);
  }, [m, onDone]);
  if (!m) return null;
  return (
    <div className={`moment moment--${m.kind}`} key={m.id} onClick={onDone} aria-hidden>
      <div className="moment__inner">
        <span className="moment__big x num" style={fit(m)}>
          {m.big}
        </span>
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

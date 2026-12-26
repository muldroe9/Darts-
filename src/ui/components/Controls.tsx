import { createPortal } from 'react-dom';
import { useEffect, useRef, type ReactNode } from 'react';
import { useBackCloses } from '../back';
import { Minus, Plus } from './Icons';

export function Segmented<T extends string | number>(props: {
  label: string;
  value: T;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (v: T) => void;
  display?: boolean;
  /** The main choice of a screen. */
  large?: boolean;
  /** Which page you are on, rather than a setting of it. */
  tabs?: boolean;
}) {
  return (
    <div
      className={`seg${props.large ? ' seg--large' : ''}${props.tabs ? ' seg--tabs' : ''}`}
      role="radiogroup"
      aria-label={props.label}
    >
      {props.options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === props.value}
          disabled={o.disabled}
          className={`seg__opt press${props.display ? ' seg__opt--x' : ''}`}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper(props: {
  title: string;
  sub?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  /** How the number reads, when it is not the count itself. */
  format?: (n: number) => string;
}) {
  const { value, min, max, onChange } = props;
  return (
    <div className="stepper">
      <span className="stepper__text">
        <span className="stepper__title">{props.title}</span>
        {props.sub && <span className="stepper__sub">{props.sub}</span>}
      </span>
      <button
        type="button"
        className="stepper__btn press"
        aria-label={`${props.title}: minder`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </button>
      <span className="stepper__value x num" aria-live="polite">
        {props.format ? props.format(value) : value}
      </span>
      <button
        type="button"
        className="stepper__btn press"
        aria-label={`${props.title}: meer`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}

/** A bottom dialog. Escape or a tap on the scrim closes it when onClose is given. */
/** A tap meant for the key that opened a dialog must not answer it. */
const SETTLE = 350;

export function Sheet(props: { title: string; text?: string; onClose?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { onClose } = props;
  const opened = useRef(performance.now());
  useBackCloses(onClose);
  useEffect(() => {
    const first = ref.current?.querySelector<HTMLElement>('input, button');
    first?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // Outside the page: a screen with a glow is a layer of its own, and the tab bar would lie over the sheet.
  return createPortal(
    <div
      className="scrim"
      onClick={onClose}
      onClickCapture={(e) => {
        if (performance.now() - opened.current >= SETTLE) return;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <div
        ref={ref}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="sheet__title x">{props.title}</h2>
        {props.text && <p className="sheet__text">{props.text}</p>}
        {props.children}
      </div>
    </div>,
    document.body,
  );
}

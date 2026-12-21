import { memo, useId, useRef, useState, type PointerEvent } from 'react';
import { ORDER, R } from '../../game/board';

/** A point on the board in millimetres from the centre, y up, as the game logic counts it. */
export type Point = { x: number; y: number };

export interface BoardDart extends Point {
  /** 'now' is the dart being placed (volt), 'done' a dart already in the board. */
  tone: 'now' | 'done';
  /** A letter next to the dart, to tell whose it is. */
  tag?: string;
}

/**
 * Zoomed in, a square close-up of 2 × NEAR mm around the bull: the treble ring is whole and the beds run
 * off the edges, so it reads as a close-up of a real board and not as a small board. FULL is the whole board.
 */
export const NEAR = 120;
export const FULL = R.doubleOut;

const LOUPE_ZOOM = 3;

function sector(r1: number, r2: number, a1: number, a2: number) {
  const p = (r: number, a: number) => {
    const t = (a * Math.PI) / 180;
    return `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`;
  };
  return `M ${p(r2, a1)} A ${r2} ${r2} 0 0 1 ${p(r2, a2)} L ${p(r1, a2)} A ${r1} ${r1} 0 0 0 ${p(r1, a1)} Z`;
}

/** The beds and wires, in real millimetres. Drawn once and reused by the loupe. */
const Beds = memo(function Beds() {
  const beds: { r1: number; r2: number; ring: boolean }[] = [
    { r1: R.outerBull, r2: R.trebleIn, ring: false },
    { r1: R.trebleIn, r2: R.trebleOut, ring: true },
    { r1: R.trebleOut, r2: R.doubleIn, ring: false },
    { r1: R.doubleIn, r2: R.doubleOut, ring: true },
  ];
  return (
    <g>
      <circle r={R.doubleOut + 0.6} fill="#0b0b0c" />
      {ORDER.map((n, i) =>
        beds.map((b) => (
          <path
            key={`${n}-${b.r1}`}
            d={sector(b.r1, b.r2, i * 18 - 9, i * 18 + 9)}
            className={`db__bed db__bed--${b.ring ? 'ring' : 'single'}${i % 2 ? '-b' : '-a'}`}
          />
        )),
      )}
      <circle r={R.outerBull} className="db__25" />
      <circle r={R.bull} className="db__bull" />
      <g className="db__wire">
        {[R.bull, R.outerBull, R.trebleIn, R.trebleOut, R.doubleIn, R.doubleOut].map((r) => (
          <circle key={r} r={r} fill="none" />
        ))}
        {ORDER.map((_, i) => {
          const t = ((i * 18 - 9) * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={Math.sin(t) * R.outerBull}
              y1={-Math.cos(t) * R.outerBull}
              x2={Math.sin(t) * R.doubleOut}
              y2={-Math.cos(t) * R.doubleOut}
            />
          );
        })}
      </g>
    </g>
  );
});

/**
 * A dartboard to show where darts landed. With `onMark`, a tap or a drag places the dart; while the finger
 * is down a loupe above it shows the spot three times larger, so a dart near a wire can be put on the right side.
 */
export function Dartboard(props: { radius: number; darts: BoardDart[]; onMark?: (p: Point) => void; label: string }) {
  const { radius, darts, onMark } = props;
  const full = radius >= FULL;
  // Room around the whole board for the numbers; the close-up shows just its square.
  const half = full ? 200 : radius;
  const numSize = full ? 15 : radius * 0.1;
  /** Where a number goes: in the ring round the whole board, or at the edge of the close-up on its own bed. */
  const numAt = (t: number) => {
    const dx = Math.sin(t);
    const dy = -Math.cos(t);
    const r = full ? 186 : (half - numSize * 0.85) / Math.max(Math.abs(dx), Math.abs(dy));
    return { x: dx * r, y: dy * r };
  };
  const dot = half * 0.028;
  const clip = useId();
  const loupeClip = useId();
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Point | null>(null);

  const toBoard = (e: PointerEvent<SVGSVGElement>): Point => {
    const box = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - box.left) / box.width) * 2 * half - half;
    const sy = ((e.clientY - box.top) / box.height) * 2 * half - half;
    return { x: sx, y: -sy };
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const p = toBoard(e);
    setDrag(p);
    onMark?.(p);
  };

  // The loupe sits above the finger, or below it near the top edge.
  const loupeR = half * 0.22;
  const loupe = drag && {
    x: drag.x,
    y: -drag.y - half * 0.4 - loupeR < -half ? -drag.y + half * 0.4 : -drag.y - half * 0.4,
  };

  const marks = (scale = 1) =>
    darts.map((d, i) => (
      <g key={i} className={`db__dart db__dart--${d.tone}`} transform={`translate(${d.x} ${-d.y})`}>
        <circle r={dot / scale} strokeWidth={(dot * 0.4) / scale} />
        {d.tag && (
          <text x={(dot * 1.5) / scale} y={(-dot * 1.3) / scale} fontSize={(dot * 2.4) / scale}>
            {d.tag}
          </text>
        )}
      </g>
    ));

  return (
    <svg
      ref={svg}
      className={`db${onMark ? ' db--live' : ''}`}
      viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`}
      role="img"
      aria-label={props.label}
      onPointerDown={
        onMark &&
        ((e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        })
      }
      onPointerMove={onMark && ((e) => drag && move(e))}
      onPointerUp={onMark && (() => setDrag(null))}
      onPointerCancel={onMark && (() => setDrag(null))}
    >
      <defs>
        <clipPath id={clip}>
          {full ? (
            <circle r={R.doubleOut + 0.6} />
          ) : (
            <rect x={-half} y={-half} width={2 * half} height={2 * half} rx={half * 0.12} />
          )}
        </clipPath>
        {loupe && (
          <clipPath id={loupeClip}>
            <circle cx={loupe.x} cy={loupe.y} r={loupeR} />
          </clipPath>
        )}
      </defs>
      {full ? (
        <circle r={half * 0.995} className="db__surround" />
      ) : (
        <rect x={-half} y={-half} width={2 * half} height={2 * half} rx={half * 0.12} className="db__surround" />
      )}
      <g clipPath={`url(#${clip})`}>
        <Beds />
      </g>
      <g className={`db__num${full ? '' : ' db__num--near'}`} fontSize={numSize}>
        {ORDER.map((n, i) => {
          const at = numAt((i * 18 * Math.PI) / 180);
          return (
            <text key={n} x={at.x} y={at.y} dominantBaseline="central" textAnchor="middle">
              {n}
            </text>
          );
        })}
      </g>
      {marks()}
      {loupe && drag && (
        <g className="db__loupe" pointerEvents="none">
          <circle cx={loupe.x} cy={loupe.y} r={loupeR} fill="#0b0b0c" />
          <g clipPath={`url(#${loupeClip})`}>
            <g transform={`translate(${loupe.x} ${loupe.y}) scale(${LOUPE_ZOOM}) translate(${-drag.x} ${drag.y})`}>
              <Beds />
              {marks(LOUPE_ZOOM).filter((_, i) => darts[i].tone !== 'now')}
            </g>
          </g>
          <circle cx={loupe.x} cy={loupe.y} r={loupeR} className="db__loupe-rim" />
          <g className="db__cross">
            <line x1={loupe.x - loupeR * 0.3} y1={loupe.y} x2={loupe.x - loupeR * 0.08} y2={loupe.y} />
            <line x1={loupe.x + loupeR * 0.08} y1={loupe.y} x2={loupe.x + loupeR * 0.3} y2={loupe.y} />
            <line x1={loupe.x} y1={loupe.y - loupeR * 0.3} x2={loupe.x} y2={loupe.y - loupeR * 0.08} />
            <line x1={loupe.x} y1={loupe.y + loupeR * 0.08} x2={loupe.x} y2={loupe.y + loupeR * 0.3} />
            <circle cx={loupe.x} cy={loupe.y} r={dot * 0.5} className="db__cross-dot" />
          </g>
        </g>
      )}
    </svg>
  );
}

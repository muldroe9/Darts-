import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmt2 } from '../../game/stats';

export interface Point {
  id: string;
  value: number;
  label: string;
}

const H = 168;
const PAD = { top: 18, right: 58, bottom: 22, left: 34 };

/** Nice round ticks: about four steps over at least `minSpan`. */
function ticks(min: number, max: number, minSpan: number): number[] {
  // Too little spread: widen around the middle so a flat line sits mid-chart, not on an edge.
  if (max - min < minSpan) {
    const mid = (min + max) / 2;
    min = Math.max(0, mid - minSpan / 2);
    max = min + minSpan;
  }
  const span = max - min;
  const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50].find((s) => s >= span / 4) ?? 50;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 1000; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

const tickText = (v: number) =>
  Number.isInteger(v)
    ? String(v)
    : v.toFixed(v * 4 === Math.round(v * 4) && v * 2 !== Math.round(v * 2) ? 2 : 1).replace('.', ',');

/** One series per match, oldest left: your three-dart average, or marks per round in Cricket. */
export function AvgChart({ points, name = 'Gemiddelde', minSpan = 10 }: { points: Point[]; name?: string; minSpan?: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = points.map((p) => p.value);
  const t = ticks(Math.min(...values), Math.max(...values), minSpan);
  const yMin = t[0];
  const yMax = t[t.length - 1];
  const plotW = w - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${PAD.top + plotH} L${x(0).toFixed(1)} ${PAD.top + plotH} Z`;
  const lastI = points.length - 1;

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setActive(best);
  };

  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowLeft') setActive((a) => Math.max(0, (a ?? lastI) - 1));
    else if (e.key === 'ArrowRight') setActive((a) => Math.min(lastI, (a ?? lastI - 1) + 1));
    else if (e.key === 'Escape') setActive(null);
    else return;
    e.preventDefault();
  };

  const a = active !== null ? points[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(x(active), 60), w - 60) : 0;

  return (
    <div className="chart" ref={wrap}>
      <svg
        width={w}
        height={H}
        role="img"
        aria-label={`${name} per wedstrijd, ${points.length} wedstrijden, laatste ${fmt2(points[lastI].value)}`}
        tabIndex={0}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <defs>
          <linearGradient id="avgfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CCFF33" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#CCFF33" stopOpacity="0" />
          </linearGradient>
        </defs>
        {t.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={w - PAD.right + 8} y1={y(v)} y2={y(v)} stroke="#2E2E33" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" className="chart__tick">
              {tickText(v)}
            </text>
          </g>
        ))}
        {points.length > 1 && <path d={area} fill="url(#avgfill)" />}
        {points.length > 1 && (
          <path d={line} fill="none" stroke="#CCFF33" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        )}
        <circle cx={x(lastI)} cy={y(points[lastI].value)} r="5" fill="#CCFF33" stroke="#17171A" strokeWidth="2" />
        {active !== lastI && (
          <text x={x(lastI) + 9} y={y(points[lastI].value) + 4} className="chart__direct">
            {fmt2(points[lastI].value)}
          </text>
        )}
        {a && active !== null && (
          <g pointerEvents="none">
            <line x1={x(active)} x2={x(active)} y1={PAD.top - 6} y2={PAD.top + plotH} stroke="#9C9CA3" strokeWidth="1" />
            <circle cx={x(active)} cy={y(a.value)} r="5" fill="#CCFF33" stroke="#17171A" strokeWidth="2" />
          </g>
        )}
        <text x={PAD.left} y={H - 4} className="chart__tick">
          {points[0].label}
        </text>
        {points.length > 1 && (
          <text x={w - PAD.right} y={H - 4} textAnchor="end" className="chart__tick">
            {points[lastI].label}
          </text>
        )}
      </svg>
      {a && (
        <div className="chart__tip" style={{ left: tipLeft }} role="status">
          <span className="chart__tip-value x num">{fmt2(a.value)}</span>
          <span className="chart__tip-label">{a.label}</span>
        </div>
      )}
    </div>
  );
}

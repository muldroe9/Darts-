import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmt2 } from '../../game/stats';

export interface Point {
  id: string;
  value: number;
  label: string;
  /** Place on the axis; a gap in time is a gap in the line. */
  pos: number;
  /** Under the number when touched, instead of the label. */
  note?: string;
}

const PAD = { top: 18, right: 58, bottom: 22, left: 34 };

/** Nice round ticks: about four steps over at least `minSpan`. */
function ticks(min: number, max: number, minSpan: number): number[] {
  // Too little spread: widen around the middle so a flat line sits mid-chart, not on an edge.
  if (max - min < minSpan) {
    const mid = (min + max) / 2;
    // Below nothing only where the numbers go there themselves, as in Bob's 27.
    min = min < 0 ? mid - minSpan / 2 : Math.max(0, mid - minSpan / 2);
    max = min + minSpan;
  }
  const span = max - min;
  const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500].find((s) => s >= span / 4) ?? 500;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 1000; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

const decimals = (v: number) => (Number.isInteger(v) ? 0 : Number.isInteger(v * 2) ? 1 : 2);
const tickText = (v: number, digits = decimals(v)) => v.toFixed(digits).replace('.', ',');

/**
 * A smooth path through the points that never goes past them: a curve must not show a high that was not thrown.
 * Monotone cubic, after Fritsch and Carlson.
 */
export function smooth(xy: number[][]): string {
  const n = xy.length;
  const f = (v: number) => v.toFixed(1);
  const slope = (i: number) => (xy[i + 1][1] - xy[i][1]) / (xy[i + 1][0] - xy[i][0] || 1);
  const tangent = xy.map((_, i) => {
    if (i === 0) return n > 1 ? slope(0) : 0;
    if (i === n - 1) return slope(n - 2);
    const [a, b] = [slope(i - 1), slope(i)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return xy
    .map(([x, y], i) => {
      if (i === 0) return `M${f(x)} ${f(y)}`;
      const [px, py] = xy[i - 1];
      const d = (x - px) / 3;
      return `C${f(px + d)} ${f(py + tangent[i - 1] * d)} ${f(x - d)} ${f(y - tangent[i] * d)} ${f(x)} ${f(y)}`;
    })
    .join('');
}

/** One series, oldest left: your three-dart average, or marks per round in Cricket. */
export function AvgChart(props: {
  points: Point[];
  name: string;
  /** What one point stands for. */
  per: string;
  minSpan: number;
  /** A line to reach. */
  goal?: number;
  /** All matches together, as a line to see each of them against. */
  mean?: number;
  format?: (n: number) => string;
}) {
  const { points, name, minSpan, goal, mean, format = fmt2 } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(320);
  const [active, setActive] = useState<number | null>(null);
  // Wider asks for higher, or the line goes flat.
  const H = w > 520 ? 216 : 168;

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(220, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const values = points.map((p) => p.value);
  const range = [...values, ...[goal, mean].filter((v) => v !== undefined)];
  const t = ticks(Math.min(...range), Math.max(...range), minSpan);
  // One scale, one number of decimals.
  const digits = Math.max(...t.map(decimals));
  const yMin = t[0];
  const yMax = t[t.length - 1];
  const plotW = w - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const span = points[points.length - 1].pos - points[0].pos;
  const x = (i: number) => PAD.left + (span ? (points[i].pos - points[0].pos) / span : 0.5) * plotW;
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

  const line = smooth(points.map((p, i) => [x(i), y(p.value)]));
  const area = `${line} L${x(points.length - 1).toFixed(1)} ${PAD.top + plotH} L${x(0).toFixed(1)} ${PAD.top + plotH} Z`;
  const lastI = points.length - 1;
  // The goal is named at the end of its line; next to the last number it steps aside.
  const lastY = y(points[lastI].value);
  const goalY = goal === undefined ? 0 : y(goal);
  const goalTextY = Math.abs(goalY - lastY) < 15 ? lastY + (goalY <= lastY ? -15 : 15) : goalY;

  // Two lines of text at the end of the mean, clear of the last number and inside the chart.
  const meanY = mean === undefined ? 0 : y(mean);
  const clear = Math.abs(meanY - lastY) < 24;
  const above = meanY <= lastY ? lastY - 24 >= 14 : lastY + 24 > PAD.top + plotH + 8;
  const meanTextY = clear ? lastY + (above ? -24 : 24) : meanY;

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
  const tipLeft = active !== null ? Math.min(Math.max(x(active), a?.note ? 96 : 60), w - (a?.note ? 96 : 60)) : 0;

  return (
    <div className="chart" ref={wrap}>
      <svg
        width={w}
        height={H}
        role="img"
        aria-label={`${name} per ${props.per}${goal === undefined ? '' : `, doel ${tickText(goal)}`}${mean === undefined ? '' : `, gemiddeld ${format(mean)}`}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(', ')}`}
        tabIndex={0}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setActive(null)}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
      >
        <defs>
          <linearGradient id="avgfill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#CCFF33" stopOpacity="0.36" />
            <stop offset="100%" stopColor="#CCFF33" stopOpacity="0" />
          </linearGradient>
        </defs>
        {t.map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={w - PAD.right + 8} y1={y(v)} y2={y(v)} stroke="#2E2E33" strokeWidth="1" />
            <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" className="chart__tick">
              {tickText(v, digits)}
            </text>
          </g>
        ))}
        {goal !== undefined && (
          <>
            <line
              x1={PAD.left}
              x2={w - PAD.right + 4}
              y1={goalY}
              y2={goalY}
              stroke="#9C9CA3"
              strokeWidth="1.5"
              strokeDasharray="6 4"
            />
            <text x={w - PAD.right + 9} y={goalTextY + 4} className="chart__goal">
              Doel {tickText(goal)}
            </text>
          </>
        )}
        {mean !== undefined && (
          <text x={w - PAD.right + 9} y={meanTextY - 3} className="chart__goal">
            gem.
            <tspan x={w - PAD.right + 9} dy="13">
              {format(mean)}
            </tspan>
          </text>
        )}
        {points.length > 1 && <path d={area} fill="url(#avgfill)" className="chart__area" />}
        {points.length > 1 && (
          <path
            d={line}
            pathLength={1}
            className="chart__line"
            fill="none"
            stroke="#CCFF33"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {mean !== undefined && (
          <line
            x1={PAD.left}
            x2={w - PAD.right + 4}
            y1={meanY}
            y2={meanY}
            stroke="#C9C9CF"
            strokeWidth="1.5"
            strokeDasharray="6 4"
            className="chart__mean"
          />
        )}
        {points.length <= 12 &&
          points.slice(0, -1).map((p, i) => <circle key={p.id} cx={x(i)} cy={y(p.value)} r="3.5" className="chart__dot" />)}
        <circle cx={x(lastI)} cy={y(points[lastI].value)} r="5" fill="#CCFF33" stroke="#17171A" strokeWidth="2" />
        {active !== lastI && (
          <text x={x(lastI) + 9} y={y(points[lastI].value) + 4} className="chart__direct">
            {format(points[lastI].value)}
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
          <span className="chart__tip-value x num">{format(a.value)}</span>
          <span className="chart__tip-label">{a.note ?? a.label}</span>
        </div>
      )}
    </div>
  );
}

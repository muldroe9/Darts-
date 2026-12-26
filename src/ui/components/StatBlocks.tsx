import { useState, type ReactNode } from 'react';
import { fmtPct } from '../../game/stats';
import type { By, Trend } from '../course';
import { AvgChart, type Point } from './AvgChart';
import { Chevron } from './Icons';

const PER: Record<By, string> = { match: 'wedstrijd', week: 'week', month: 'maand' };

/** One number with its course: a row that opens to the whole line. */
export interface Stat {
  id: string;
  label: string;
  /** Null when there is nothing to count yet. */
  value: number | null;
  points: Point[];
  by: By;
  trend: Trend | null;
  /** Fewer is better. */
  less?: boolean;
  minSpan: number;
  format: (n: number) => string;
}

export function StatRows({ stats }: { stats: Stat[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="card srows" aria-label="Kerncijfers">
      {stats.map((s) => {
        const line = s.points.length > 1;
        const on = line && open === s.id;
        const head = (
          <>
            <span className="srow__main">
              <span className="srow__label">{s.label}</span>
              <span className="srow__value x num">{s.value === null ? '–' : s.format(s.value)}</span>
            </span>
            {line && !on && <Spark points={s.points} />}
            {s.trend && !on && <span className={`delta num${s.trend.up ? ' delta--up' : ''}`}>{s.trend.text}</span>}
          </>
        );
        return (
          <div key={s.id} className="srow">
            {line ? (
              <button type="button" className="srow__head press" aria-expanded={on} onClick={() => setOpen(on ? null : s.id)}>
                {head}
                <Chevron size={16} />
              </button>
            ) : (
              <div className="srow__head">{head}</div>
            )}
            {on && <Opened stat={s} />}
          </div>
        );
      })}
    </section>
  );
}

function Opened({ stat: s }: { stat: Stat }) {
  const sorted = [...s.points].sort((a, b) => (s.less ? a.value - b.value : b.value - a.value));
  const ends: [string, Point][] = [
    ['Beste', sorted[0]],
    ['Slechtste', sorted[sorted.length - 1]],
  ];
  return (
    <div className="srow__open">
      <AvgChart points={s.points} name={s.label} per={PER[s.by]} minSpan={s.minSpan} format={s.format} />
      <dl className="ends">
        {ends.map(([name, p]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className="num">
              <span className="x">{s.format(p.value)}</span> {p.label}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const W = 96;
const H = 32;

/** The course at a glance, without numbers; the row opens for those. */
function Spark({ points }: { points: Point[] }) {
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo;
  const first = points[0].pos;
  const wide = points[points.length - 1].pos - first || 1;
  const xy = points.map((p) => [
    5 + ((p.pos - first) / wide) * (W - 10),
    // A flat line runs through the middle.
    span ? 5 + (1 - (p.value - lo) / span) * (H - 10) : H / 2,
  ]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const [ex, ey] = xy[xy.length - 1];
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <path d={`${d}L${ex} ${H}L5 ${H}Z`} className="spark__area" />
      <path d={d} className="spark__line" />
      <circle cx={ex} cy={ey} r="4" className="spark__end" />
    </svg>
  );
}

const R = 46;
const ROUND = 2 * Math.PI * R;
/** Between won and lost, so the two never run into each other. */
const GAP = 5;

/** Won and lost, and how the last ones went. */
export function WinCard({ wins, matches, last }: { wins: number; matches: number; last: boolean[] }) {
  const lost = matches - wins;
  const won = (wins / matches) * ROUND;
  const gap = wins && lost ? GAP : 0;
  return (
    <section className="card wins" aria-label="Gewonnen en verloren">
      <svg className="ring" viewBox="-54 -54 108 108" aria-hidden>
        <g transform="rotate(-90)" fill="none" strokeWidth="13">
          {lost > 0 && (
            <circle
              r={R}
              className="ring__lost"
              strokeDasharray={`${Math.max(1, ROUND - won - gap)} ${ROUND}`}
              strokeDashoffset={-(won + gap / 2)}
            />
          )}
          {wins > 0 && (
            <circle
              r={R}
              className="ring__won"
              strokeDasharray={`${Math.max(1, won - gap)} ${ROUND}`}
              strokeDashoffset={-gap / 2}
            />
          )}
        </g>
        <text y="1" textAnchor="middle" dominantBaseline="central" className={`ring__text${lost ? '' : ' ring__text--full'}`}>
          {fmtPct(wins, matches)}
        </text>
      </svg>
      <div className="wins__side">
        <dl className="wins__counts">
          <div>
            <dd className="x num">{wins}</dd>
            <dt>gewonnen</dt>
          </div>
          <div>
            <dd className="x num wins__lost">{lost}</dd>
            <dt>verloren</dt>
          </div>
        </dl>
        {last.length > 1 && (
          <ol className="form" aria-label={`Laatste ${last.length}, oudste eerst`}>
            {last.map((w, i) => (
              <li key={i} className={`x${w ? ' form--won' : ''}`} aria-label={w ? 'Gewonnen' : 'Verloren'}>
                {w ? 'W' : 'V'}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

export interface Cell {
  label: string;
  value: string;
  sub?: ReactNode;
  /** To the match behind the number. */
  onOpen?: () => void;
}

/** Numbers beside each other, with hairlines between them. */
export function Cells({ cells }: { cells: Cell[] }) {
  return (
    <div className={`cells cells--${cells.length}`}>
      {cells.map((c) => {
        const inside = (
          <>
            <span className="cell__label">{c.label}</span>
            <span className={`cell__value x num${c.value.length > 5 ? ' cell__value--long' : ''}`}>{c.value}</span>
            {c.sub && <span className="cell__sub num">{c.sub}</span>}
          </>
        );
        return c.onOpen ? (
          <button key={c.label} type="button" className="cell press" onClick={c.onOpen}>
            {inside}
          </button>
        ) : (
          <div key={c.label} className="cell">
            {inside}
          </div>
        );
      })}
    </div>
  );
}

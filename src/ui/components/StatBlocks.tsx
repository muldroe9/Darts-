import { useState, type ReactNode } from 'react';
import { fmtPct } from '../../game/stats';
import type { By, Trend } from '../course';
import { useSeen } from '../useSeen';
import { AvgChart, smooth, type Point } from './AvgChart';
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

/** The key figures side by side, each over its own course; a tap opens the whole line below them. */
export function StatTiles({ stats }: { stats: Stat[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const opened = stats.find((s) => s.id === open && s.points.length > 1);
  return (
    <section className="tiles" aria-label="Kerncijfers">
      <div className="tiles__row">
        {stats.map((s) => {
          const on = opened === s;
          const inside = (
            <>
              <span className="tile__label">{s.label}</span>
              <span className="tile__value x num">{s.value === null ? '–' : s.format(s.value)}</span>
              {s.trend && <Delta trend={s.trend} />}
              {s.points.length > 1 && <Spark points={s.points} id={s.id} />}
            </>
          );
          return s.points.length > 1 ? (
            <button
              key={s.id}
              type="button"
              className={`tile press${way(s)}${on ? ' tile--on' : ''}`}
              aria-expanded={on}
              onClick={() => setOpen(on ? null : s.id)}
            >
              {inside}
            </button>
          ) : (
            <div key={s.id} className="tile tile--plain">
              {inside}
            </div>
          );
        })}
      </div>
      {opened && <Opened key={opened.id} stat={opened} />}
    </section>
  );
}

/** The direction gives a line its colour; the arrow and the sign say the same without it. */
const way = ({ trend }: Stat) => (!trend || !/[1-9]/.test(trend.text) ? '' : trend.up ? ' way--up' : ' way--down');

/** Better or worse, and by how much. */
export function Delta({ trend }: { trend: Trend }) {
  const same = !/[1-9]/.test(trend.text);
  // An arrow shows better or worse, not higher or lower: fewer darts per leg is better.
  return (
    <span className={`delta num${same ? '' : trend.up ? ' delta--up' : ' delta--down'}`}>
      {!same && (
        <svg width="9" height="8" viewBox="0 0 9 8" aria-hidden>
          <path d={trend.up ? 'M4.5 0.5L8.8 7.5H0.2Z' : 'M4.5 7.5L0.2 0.5H8.8Z'} fill="currentColor" />
        </svg>
      )}
      {trend.text}
    </span>
  );
}

function Opened({ stat }: { stat: Stat }) {
  return (
    <div className="card tiles__open">
      <h3 className="card__title x">{stat.label}</h3>
      <Course stat={stat} mean={stat.value ?? undefined} />
    </div>
  );
}

/** The whole line, with its best and its worst point. */
function Course({ stat: s, mean }: { stat: Stat; mean?: number }) {
  const sorted = [...s.points].sort((a, b) => (s.less ? a.value - b.value : b.value - a.value));
  const ends: [string, Point][] = [
    ['Beste', sorted[0]],
    ['Slechtste', sorted[sorted.length - 1]],
  ];
  return (
    <>
      <AvgChart points={s.points} name={s.label} per={PER[s.by]} minSpan={s.minSpan} mean={mean} format={s.format} />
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
    </>
  );
}

/** The course of a card at its foot; a tap opens the whole line. */
export function CardCourse({ stat }: { stat: Stat }) {
  const [open, setOpen] = useState(false);
  if (stat.points.length < 2) return null;
  return (
    <>
      {open && <Course stat={stat} />}
      <button
        type="button"
        className={`course press${way(stat)}${open ? ' course--open' : ''}`}
        aria-expanded={open}
        aria-label={`Verloop van ${stat.label}`}
        onClick={() => setOpen(!open)}
      >
        {!open && stat.trend && <Delta trend={stat.trend} />}
        <Chevron size={16} />
        {!open && <Spark points={stat.points} id={stat.id} />}
      </button>
    </>
  );
}

const W = 100;
const H = 40;

/** The course at a glance, along the foot of its tile; the tile opens for the numbers. */
function Spark({ points, id }: { points: Point[]; id: string }) {
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const span = Math.max(...values) - lo;
  const first = points[0].pos;
  const wide = points[points.length - 1].pos - first || 1;
  const d = smooth(
    points.map((p) => [
      ((p.pos - first) / wide) * W,
      // A flat line runs through the middle.
      span ? 3 + (1 - (p.value - lo) / span) * (H - 14) : H / 2,
    ]),
  );
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.38" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d}L${W} ${H}L0 ${H}Z`} fill={`url(#spark-${id})`} />
      <path d={d} className="spark__line" />
    </svg>
  );
}

const R = 50;
const ROUND = 2 * Math.PI * R;

/** Won and lost as the ring of a dartboard, twenty beds round, and how the last ones went. */
export function WinCard({ wins, matches, last }: { wins: number; matches: number; last: boolean[] }) {
  const lost = matches - wins;
  const seen = useSeen<HTMLElement>();
  // Whole beds, as on a board; the number in the middle is exact. Neither side disappears while it has one.
  const beds = lost && wins ? Math.min(19, Math.max(1, Math.round((wins / matches) * 20))) : wins ? 20 : 0;
  return (
    <section ref={seen.ref} className={`card wins${seen.className}`} aria-label="Gewonnen en verloren">
      <svg className="ring" viewBox="-66 -66 132 132" aria-hidden>
        <g transform="rotate(-90)" fill="none" strokeWidth="26">
          {lost > 0 && <circle r={R} className="ring__lost" />}
          {wins > 0 && <circle r={R} className="ring__won" strokeDasharray={`${(beds / 20) * ROUND} ${ROUND}`} />}
        </g>
        <g className="ring__wires">
          {Array.from({ length: 20 }, (_, i) => (
            <line key={i} y1={-R - 14} y2={-R + 14} transform={`rotate(${i * 18})`} />
          ))}
          <circle r={R - 5} fill="none" />
        </g>
        <text textAnchor="middle" dominantBaseline="central" className={`ring__text${lost ? '' : ' ring__text--full'}`}>
          {fmtPct(wins, matches)}
        </text>
      </svg>
      <div className="wins__side">
        <dl className="wins__counts">
          <div>
            <dd className="x num">{wins}</dd>
            <dt>gewonnen</dt>
          </div>
          <div className="wins__lost">
            <dd className="x num">{lost}</dd>
            <dt>verloren</dt>
          </div>
        </dl>
        {last.length > 1 && (
          <ol className="form" aria-label={`Laatste ${last.length}, oudste eerst`}>
            {last.map((w, i) => (
              <li key={i} className={`x wl--${w ? 'won' : 'lost'}`} aria-label={w ? 'Gewonnen' : 'Verloren'}>
                {w ? 'W' : 'V'}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

/** Won against lost on one line. */
export function Split({ won, lost }: { won: number; lost: number }) {
  return (
    <span className="split" aria-hidden>
      {won > 0 && <span className="split__won" style={{ flexGrow: won }} />}
      {lost > 0 && <span className="split__lost" style={{ flexGrow: lost }} />}
    </span>
  );
}

/** Counts as columns, the last one in gold. */
export function Columns({ items }: { items: { label: string; value: number; sub: string }[] }) {
  const seen = useSeen<HTMLDListElement>();
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <dl ref={seen.ref} className={`cols${seen.className}`}>
      {items.map((i, n) => (
        <div key={i.label} className={`cols__one${n === items.length - 1 ? ' cols__one--top' : ''}`}>
          <dt>{i.label}</dt>
          <dd className="cols__bar" aria-hidden>
            {i.value > 0 && <span style={{ height: `${(i.value / max) * 100}%` }} />}
          </dd>
          <dd className="cols__value x num">{i.value}</dd>
          <dd className="cols__sub num">{i.sub}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface Cell {
  label: string;
  value: string;
  sub?: ReactNode;
  icon?: ReactNode;
  /** A record. */
  best?: boolean;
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
            {c.icon && <span className="cell__icon">{c.icon}</span>}
            <span className="cell__label">{c.label}</span>
            <span
              className={`cell__value x num${c.value.length > 5 ? ' cell__value--long' : ''}${c.best ? ' cell__value--best' : ''}`}
            >
              {c.value}
            </span>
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

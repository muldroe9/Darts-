import { useState } from 'react';
import { ORDER } from '../../game/board';
import { bestAndWorst, ENOUGH, pctOf, type DoubleStat } from '../../store/doubles';

/** Steps of the colour, by hits per hundred darts: the same double keeps its colour whatever the others do. */
const STEPS = [0, 10, 20, 30, 40];
const stepOf = (d: DoubleStat) => (d.darts ? STEPS.filter((s) => pctOf(d) >= s).length : 0);

/** The board's proportions, with a double ring wide enough to read and tap. */
const OUT = 168;
const IN = 122;
const BULL = 30;
/** Where a tap still counts for a bed: past the numbers. */
const EDGE = 200;

function bed(r1: number, r2: number, i: number) {
  const p = (r: number, deg: number) => {
    const t = (deg * Math.PI) / 180;
    return `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`;
  };
  const a = i * 18 - 9;
  const b = i * 18 + 9;
  return `M ${p(r2, a)} A ${r2} ${r2} 0 0 1 ${p(r2, b)} L ${p(r1, b)} A ${r1} ${r1} 0 0 0 ${p(r1, a)} Z`;
}

export function DoublesCard({ doubles }: { doubles: DoubleStat[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const darts = doubles.reduce((n, d) => n + d.darts, 0);
  const hits = doubles.reduce((n, d) => n + d.hits, 0);
  const { best, worst } = bestAndWorst(doubles);
  const now = picked !== null ? doubles[picked] : { label: 'Alle dubbels', darts, hits };
  const pick = (i: number) => setPicked((p) => (p === i ? null : i));

  if (!darts)
    return (
      <section className="card" aria-labelledby="dbl-h">
        <h2 className="card__title x" id="dbl-h">
          Je dubbels
        </h2>
        <p className="hint" style={{ margin: 0 }}>
          Speel Bob's 27 of Rond de klok op dubbels, dan zie je hier welke goed gaan.
        </p>
      </section>
    );

  return (
    <section className="card" aria-labelledby="dbl-h">
      <h2 className="card__title x" id="dbl-h">
        Je dubbels
      </h2>

      <div className="dmap__now" aria-live="polite">
        <span className="dmap__name x">{now.label}</span>
        <span className="dmap__count num">{now.darts ? `${now.hits} van ${now.darts} raak` : 'nog niet gegooid'}</span>
        <span className="dmap__pct x num">{now.darts ? `${pctOf(now)}%` : '–'}</span>
      </div>

      <svg className="dmap" viewBox="-200 -200 400 400" aria-hidden>
        {ORDER.map((n, i) => {
          const d = doubles[n - 1];
          const on = picked === d.index;
          const t = (i * 18 * Math.PI) / 180;
          return (
            <g key={n} className={`dmap__bed${on ? ' dmap__bed--on' : ''}`} onClick={() => pick(d.index)}>
              <path d={bed(BULL, IN - 6, i)} className={`dmap__field${i % 2 ? ' dmap__field--b' : ''}`} />
              <path d={bed(IN, OUT, i)} className={`dmap__ring dmap__step--${stepOf(d)}`} />
              <text x={Math.sin(t) * 185} y={-Math.cos(t) * 185} dominantBaseline="central" textAnchor="middle">
                {n}
              </text>
              {/* The whole wedge takes the tap, numbers included. */}
              <path d={bed(BULL, EDGE, i)} fill="transparent" />
            </g>
          );
        })}
        <g className={`dmap__bed${picked === 20 ? ' dmap__bed--on' : ''}`} onClick={() => pick(20)}>
          <circle r={BULL} className="dmap__gap" />
          <circle r={BULL - 6} className={`dmap__ring dmap__step--${stepOf(doubles[20])}`} />
        </g>
      </svg>

      <ul className="dmap__legend num" aria-hidden>
        {STEPS.map((s, i) => (
          <li key={s}>
            <span className={`dmap__key dmap__step--${i + 1}`} />
            {i === STEPS.length - 1 ? `${s}%+` : `${s}–${STEPS[i + 1] - 1}%`}
          </li>
        ))}
      </ul>

      {best.length > 0 && worst.length > 0 ? (
        <div className="dmap__lists">
          <Top title="Gaat goed" list={best} />
          <Top title="Oefenen" list={worst} />
        </div>
      ) : doubles.some((d) => d.darts >= ENOUGH) ? null : (
        <p className="hint" style={{ margin: 0 }}>
          Vanaf {ENOUGH} pijlen per dubbel zie je hier je sterkste en zwakste.
        </p>
      )}

      <table className="sr-only">
        <caption>Raak per dubbel</caption>
        <tbody>
          {doubles.map((d) => (
            <tr key={d.index}>
              <th scope="row">{d.label}</th>
              <td>{d.darts ? `${pctOf(d)}%, ${d.hits} van ${d.darts}` : 'nog niet gegooid'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Top({ title, list }: { title: string; list: DoubleStat[] }) {
  return (
    <div>
      <span className="label">{title}</span>
      <ol className="dmap__top">
        {list.map((d) => (
          <li key={d.index}>
            <span className="x">{d.label}</span>
            <span className="num">{pctOf(d)}%</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

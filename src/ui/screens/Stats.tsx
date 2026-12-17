import { useMemo } from 'react';
import { fmt2, fmtPct } from '../../game/stats';
import { matchScore, modeTitle, shortDate } from '../../store/match';
import { myIndex, myX01, totals } from '../../store/me';
import type { Match, Prefs } from '../../store/storage';
import { AvgChart } from '../components/AvgChart';
import { Arrow } from '../components/Icons';

export function Stats(props: { prefs: Prefs; history: Match[]; onOpen: (id: string) => void }) {
  const { prefs, history } = props;
  const t = useMemo(() => totals(history, prefs.name), [history, prefs.name]);
  const x = useMemo(() => myX01(history, prefs.name), [history, prefs.name]);
  const points = x
    .filter((r) => r.stats.darts > 0)
    .slice(0, 20)
    .reverse()
    .map((r) => ({ id: r.match.id, value: r.stats.average, label: shortDate(r.match.finishedAt ?? r.match.startedAt) }));
  const avgById = new Map(x.map((r) => [r.match.id, r.stats.average]));

  return (
    <main className="screen screen--tabs">
      <header className="page-head">
        <span className="hello__kicker">Op dit toestel</span>
        <h1 className="page-head__title x">Statistiek</h1>
      </header>

      {history.length === 0 ? (
        <p className="empty" style={{ marginTop: 22 }}>
          Nog geen wedstrijden. Na je eerste wedstrijd zie je hier je gemiddelde, je finishes en hoe je je ontwikkelt.
        </p>
      ) : (
        <div className="stats-page">
          <div className="tiles tiles--stats">
            <Tile value={t.average !== null ? fmt2(t.average) : '–'} label="Gemiddelde" big />
            <Tile value={t.bestAverage !== null ? fmt2(t.bestAverage) : '–'} label="Beste gem." />
            <Tile value={`${t.wins}/${t.matches}`} label="Gewonnen" />
            <Tile value={t.highestFinish ? String(t.highestFinish) : '–'} label="Hoogste finish" />
            <Tile value={fmtPct(t.checkoutHits, t.checkoutChances)} label="Uitgooi" />
            <Tile value={String(t.s180)} label="180’s" />
          </div>

          {points.length > 0 && (
            <section className="card" aria-labelledby="chart-h">
              <div className="card__head">
                <h2 className="card__title" id="chart-h">
                  Gemiddelde per wedstrijd
                </h2>
                <span className="muted" style={{ fontSize: 13 }}>
                  X01 · laatste {points.length}
                </span>
              </div>
              <AvgChart points={points} />
            </section>
          )}

          <section className="section" aria-labelledby="matches-h">
            <h2 className="section__title x" id="matches-h" style={{ margin: '0 2px' }}>
              Wedstrijden
            </h2>
            <div className="recent">
              {history.map((m) => {
                const me = myIndex(m, prefs.name);
                const score = matchScore(m);
                const avg = avgById.get(m.id);
                return (
                  <button key={m.id} type="button" className="recent__row press" onClick={() => props.onOpen(m.id)}>
                    <span className="recent__main">
                      <span className="recent__who">{m.players.join(' – ')}</span>
                      <span className="recent__meta num">
                        {modeTitle(m)} · {shortDate(m.finishedAt ?? m.startedAt)}
                        {avg !== undefined && me !== null && ` · gem. ${fmt2(avg)}`}
                      </span>
                    </span>
                    <span className="recent__score x num">{score.join('–')}</span>
                    <Arrow size={16} />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function Tile({ value, label, big }: { value: string; label: string; big?: boolean }) {
  return (
    <div className={`tile${big ? ' tile--big' : ''}`}>
      <span className="tile__value x num">{value}</span>
      <span className="tile__label">{label}</span>
    </div>
  );
}

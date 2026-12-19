import { marksPerRound } from '../../game/cricket';
import { fmt2, fmtPct, x01Stats } from '../../game/stats';
import { matchScore, modeLine, modeTitle, replay, shortDate } from '../../store/match';
import { ownerIndex } from '../../store/me';
import type { Match } from '../../store/storage';
import { Back } from '../components/Icons';

type Row = { label: string; values: string[] };

export function Result(props: { match: Match; name: string; onHome: () => void; onRematch: () => void }) {
  const { match: m } = props;
  const score = matchScore(m);
  const winner = m.mode === 'x01' ? replay(m).winner : replay(m).winner;
  // Told from the owner's side when we know who they are; otherwise a neutral "Winnaar".
  const me = ownerIndex(m, props.name);
  const outcome = me === null || winner === null ? null : winner === me ? 'won' : 'lost';
  const unit = m.mode === 'x01' && m.config.setsToWin > 1 ? 'sets' : 'legs';

  let rows: Row[];
  let legs: { who: string; detail: string }[];

  if (m.mode === 'x01') {
    const s = replay(m);
    const st = m.players.map((_, i) => x01Stats(s.history, i, m.config.outRule));
    const col = (f: (x: (typeof st)[number]) => string) => st.map(f);
    rows = [
      { label: 'Gemiddelde', values: col((x) => fmt2(x.average)) },
      { label: 'Eerste 9', values: col((x) => fmt2(x.firstNine)) },
      { label: 'Uitgooi', values: col((x) => fmtPct(x.checkoutHits, x.checkoutChances)) },
      { label: 'Uitgooi raak', values: col((x) => `${x.checkoutHits}/${x.checkoutChances}`) },
      { label: 'Hoogste finish', values: col((x) => (x.highestFinish ? String(x.highestFinish) : '–')) },
      { label: 'Beste leg (pijlen)', values: col((x) => (x.bestLeg ? String(x.bestLeg) : '–')) },
      { label: 'Hoogste score', values: col((x) => String(x.highestScore)) },
      { label: '180', values: col((x) => String(x.s180)) },
      { label: '140+', values: col((x) => String(x.s140)) },
      { label: '100+', values: col((x) => String(x.s100)) },
      { label: 'Pijlen', values: col((x) => String(x.darts)) },
    ];
    legs = s.legWinners.map((w, leg) => {
      const darts = s.history.filter((t) => t.leg === leg && t.player === w).reduce((n, t) => n + t.darts, 0);
      return { who: m.players[w], detail: `${darts}` };
    });
  } else {
    const s = replay(m);
    rows = [
      { label: 'Marks per ronde', values: m.players.map((_, i) => fmt2(marksPerRound(s, i))) },
      { label: 'Marks', values: s.totalMarks.map(String) },
      { label: 'Legs', values: s.legs.map(String) },
    ];
    legs = s.legWinners.map((w) => ({ who: m.players[w], detail: '' }));
  }

  const scoreText = m.players.length === 2 ? `${score[0]}–${score[1]}` : String(winner !== null ? score[winner] : '');

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onHome}>
          <Back />
        </button>
        <span className="topbar__title x">Uitslag</span>
        <span />
      </header>

      <div className="result">
        <section className={`winner${outcome === 'lost' ? ' winner--lost' : ''}`} aria-label="Uitslag">
          <span className="winner__kicker">{outcome === 'won' ? 'Gewonnen' : outcome === 'lost' ? 'Verloren' : 'Winnaar'}</span>
          <span className="winner__name x">
            {winner === null ? '–' : outcome ? `${m.players[winner]} wint` : m.players[winner]}
          </span>
          <span className="winner__score x num" aria-label={`${scoreText} in ${unit}`}>
            {scoreText}
          </span>
          <span className="winner__meta">
            {modeTitle(m)} · {modeLine(m)} · {shortDate(m.finishedAt ?? m.startedAt)}
          </span>
        </section>

        <section className="section" aria-labelledby="stats-h">
          <h2 className="section__title x" id="stats-h" style={{ margin: '0 2px' }}>
            Cijfers
          </h2>
          <div className="stats-wrap">
            <table className="stats-table">
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Cijfer</span>
                  </th>
                  {m.players.map((p, i) => (
                    <th scope="col" key={i} className={i === me ? 'stats-table__me' : undefined}>
                      {p}
                      {i === me && <span className="stats-table__you">jij</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    {r.values.map((v, i) => (
                      <td key={i} className="num">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {legs.length > 0 && (
          <section className="section" aria-labelledby="legs-h">
            <h2 className="section__title x" id="legs-h" style={{ margin: '0 2px' }}>
              Legs
            </h2>
            <ol className="legs" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {legs.map((l, i) => (
                <li key={i} className="legchip">
                  <span className="legchip__top">Leg {i + 1}</span>
                  <span className="legchip__row">
                    <span>{l.who}</span>
                    {l.detail && (
                      <span className="x num" aria-label={`${l.detail} pijlen`}>
                        {l.detail}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="dock">
        <div className="dock__pair">
          <button type="button" className="btn press" onClick={props.onHome}>
            Naar start
          </button>
          <button type="button" className="btn btn--volt press" onClick={props.onRematch}>
            Revanche
          </button>
        </div>
      </div>
    </main>
  );
}

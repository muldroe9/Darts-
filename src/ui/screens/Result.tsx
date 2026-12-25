import { formText } from '../../game/bot';
import { marksPerRound } from '../../game/cricket';
import { fmt2, fmtPct, x01Stats } from '../../game/stats';
import { scoringAverage } from '../../game/training';
import { botForm, headline, isBot, matchScore, modeLine, modeTitle, replay, shortDate, winnerOf } from '../../store/match';
import { ownerIndex } from '../../store/me';
import { newRecords, type PersonalRecord } from '../../store/records';
import type { Match } from '../../store/storage';
import { Arrow, Back } from '../components/Icons';

const RECORD_LABEL: Record<PersonalRecord['kind'], string> = {
  finish: 'Hoogste finish',
  leg: 'Beste leg (pijlen)',
  average: 'Gemiddelde',
};

type Row = { label: string; values: string[] };

export function Result(props: {
  match: Match;
  history: Match[];
  name: string;
  /** Play on with a match that was stopped. */
  onResume: () => void;
  onHome: () => void;
  onRematch: () => void;
  /** Set when the owner just beat a bot that is not the last step: play the next one. */
  next?: { average: number; onPlay: () => void };
  /** Set right after a tournament game: back to the bracket, where the next game waits. */
  onCup?: () => void;
}) {
  const { match: m } = props;
  const winner = winnerOf(m);
  const solo = m.players.length === 1;
  // Told from the owner's side; a friend who wins gets the winner's card, it is their phone tonight too.
  const me = ownerIndex(m, props.name);
  const outcome = solo || me === null || winner === null ? null : winner === me ? 'won' : isBot(m, winner) ? 'lost' : null;
  const unit = m.mode === 'x01' && m.config.setsToWin > 1 ? 'sets' : m.mode === 'x01' || m.mode === 'cricket' ? 'legs' : '';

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
  } else if (m.mode === 'cricket') {
    const s = replay(m);
    rows = [
      { label: 'Marks per ronde', values: m.players.map((_, i) => fmt2(marksPerRound(s, i))) },
      { label: 'Marks', values: s.totalMarks.map(String) },
      { label: 'Legs', values: s.legs.map(String) },
    ];
    legs = s.legWinners.map((w) => ({ who: m.players[w], detail: '' }));
  } else if (m.mode === 'clock') {
    const s = replay(m);
    rows = [
      { label: 'Pijlen', values: s.darts.map(String) },
      { label: 'Raak', values: s.hits.map((h, i) => fmtPct(h, s.darts[i])) },
      { label: 'Nummers rond', values: s.target.map(String) },
    ];
    legs = [];
  } else if (m.mode === 'bobs27') {
    const s = replay(m);
    rows = [
      { label: 'Score', values: s.score.map(String) },
      { label: 'Dubbels raak', values: s.hits.map((h, i) => `${h}/${s.thrown[i]}`) },
      { label: 'Raak', values: s.hits.map((h, i) => fmtPct(h, s.thrown[i])) },
      { label: 'Uitgespeeld', values: s.out.map((o) => (o ? 'nee, eruit' : 'ja')) },
    ];
    legs = [];
  } else if (m.mode === 'checkout') {
    const s = replay(m);
    rows = [
      { label: 'Uitgegooid', values: s.outs.map((o, i) => `${o}/${s.attempts[i]}`) },
      { label: 'Hoogste finish', values: s.best.map((b) => (b ? String(b) : '–')) },
      { label: 'Eindigde op', values: s.target.map(String) },
      { label: 'Pijlen', values: s.visits.map((v) => String(v * 3)) },
    ];
    legs = [];
  } else if (m.mode === 'scoring') {
    const s = replay(m);
    rows = [
      { label: 'Gemiddelde', values: m.players.map((_, i) => fmt2(scoringAverage(s, i))) },
      { label: 'Totaal', values: s.total.map(String) },
      { label: 'Hoogste beurt', values: s.top.map(String) },
      { label: '180', values: s.s180.map(String) },
      { label: '140+', values: s.s140.map(String) },
      { label: '100+', values: s.s100.map(String) },
      { label: '60+', values: s.s60.map(String) },
    ];
    legs = [];
  } else if (m.mode === 'shanghai') {
    const s = replay(m);
    rows = [
      { label: 'Punten', values: s.points.map(String) },
      { label: 'Raak', values: s.hits.map((h, i) => fmtPct(h, s.darts[i])) },
      { label: 'Pijlen', values: s.darts.map(String) },
    ];
    legs = [];
  } else {
    const s = replay(m);
    rows = [
      { label: 'Levens over', values: s.lives.map((l) => String(Math.max(0, l))) },
      { label: 'Levens gepakt', values: s.taken.map(String) },
      { label: 'Nummer', values: m.config.numbers.map(String) },
      { label: 'Pijlen', values: s.darts.map(String) },
    ];
    legs = [];
  }

  // How good a day a bot had stays a secret until the match is over.
  if (m.form && !m.stopped)
    rows.push({ label: 'Vorm van de dag', values: m.players.map((_, i) => (isBot(m, i) ? formText(botForm(m, i)) : '–')) });

  const scoreText = headline(m);
  // With more than two the table reads as the final order: the winner first, then by score.
  const place = m.players.map((_, i) => i);
  if (m.players.length > 2 && winner !== null) {
    const score = matchScore(m);
    place.sort((a, b) => Number(b === winner) - Number(a === winner) || score[b] - score[a]);
  }
  const records = newRecords(props.history, m, props.name);

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onHome}>
          <Back />
        </button>
        <span className="topbar__title x">Uitslag</span>
        <span />
      </header>

      <div className={`result${props.next ? ' result--tall-dock' : ''}`}>
        <section className={`winner${outcome === 'lost' || m.stopped ? ' winner--lost' : ''}`} aria-label="Uitslag">
          <span className="winner__kicker">
            {m.stopped
              ? 'Gestopt'
              : solo
                ? 'Training'
                : outcome === 'won'
                  ? 'Gewonnen'
                  : outcome === 'lost'
                    ? 'Verloren'
                    : 'Winnaar'}
          </span>
          <span className="winner__name x">
            {m.stopped
              ? solo
                ? m.players[0]
                : 'Niet uitgespeeld'
              : winner === null
                ? '–'
                : outcome && !solo
                  ? `${m.players[winner]} wint`
                  : m.players[winner]}
          </span>
          {scoreText && (
            <span
              className={`winner__score x num${/[a-z]{5}/i.test(scoreText.replace(/^[\d,]+ \S+$/, '')) ? ' winner__score--word' : ''}`}
              aria-label={unit && m.players.length === 2 ? `${scoreText} in ${unit}` : scoreText}
            >
              {/* A number with its unit: the number is what counts. */}
              {/^[\d,]+ \S+$/.test(scoreText) ? (
                <>
                  {scoreText.split(' ')[0]} <small>{scoreText.split(' ')[1]}</small>
                </>
              ) : (
                // A little air, or the dash runs into the digits.
                scoreText.replace('–', '\u200a–\u200a')
              )}
            </span>
          )}
          <span className="winner__meta">
            {m.cup && `${m.cup.title} · `}
            {modeTitle(m)} · {modeLine(m)} · {shortDate(m.finishedAt ?? m.startedAt)}
          </span>
        </section>

        {records.length > 0 && (
          <section className="records" aria-labelledby="rec-h">
            <h2 className="records__title x" id="rec-h">
              {records.length === 1 ? 'Persoonlijk record' : 'Persoonlijke records'}
            </h2>
            <dl className="records__list">
              {records.map((r) => {
                const text = (n: number) => (r.kind === 'average' ? fmt2(n) : String(n));
                return (
                  <div key={r.kind} className="records__row">
                    <dt>{RECORD_LABEL[r.kind]}</dt>
                    <dd className="records__was num">was {text(r.was)}</dd>
                    <dd className="records__value x num">{text(r.value)}</dd>
                  </div>
                );
              })}
            </dl>
          </section>
        )}

        <section className="section" aria-labelledby="stats-h">
          <h2 className="section__title x" id="stats-h" style={{ margin: '0 2px' }}>
            Cijfers
          </h2>
          <div className="stats-wrap">
            <table className={`stats-table${m.players.length > 3 ? ' stats-table--many' : ''}`}>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Cijfer</span>
                  </th>
                  {place.map((i) => (
                    <th scope="col" key={i} className={i === me ? 'stats-table__me' : undefined}>
                      {m.players[i]}
                      {i === me && <span className="stats-table__you">jij</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    {place.map((i) => (
                      <td key={i} className="num">
                        {r.values[i]}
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
        <div className="dock__stack">
          {props.next && (
            <button type="button" className="cta press" onClick={props.next.onPlay}>
              Volgende: gemiddelde {props.next.average}
              <span className="cta__arrow">
                <Arrow />
              </span>
            </button>
          )}
          {props.onCup ? (
            <button type="button" className="cta press" onClick={props.onCup}>
              Naar het schema
              <span className="cta__arrow">
                <Arrow />
              </span>
            </button>
          ) : (
            <div className="dock__pair">
              <button type="button" className="btn press" onClick={props.onHome}>
                Naar start
              </button>
              <button type="button" className="btn btn--volt press" onClick={m.stopped ? props.onResume : props.onRematch}>
                {m.stopped ? 'Verder spelen' : solo ? 'Opnieuw' : 'Revanche'}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

import type { ReactNode } from 'react';
import { fmt2 } from '../../game/stats';
import { headline, isBot, matchScore, modeLine, modeTitle, shortDate, winnerOf } from '../../store/match';
import { initials, ownerIndex } from '../../store/me';
import { newRecords, type PersonalRecord } from '../../store/records';
import {
  againstSelf,
  better,
  figures,
  legsOf,
  ranking,
  type Figure,
  type Figures,
  type LegWon,
  type Self,
} from '../../store/result';
import type { Match } from '../../store/storage';
import { Arrow, Back, CrownIcon } from '../components/Icons';
import { Photo } from '../components/Photo';
import { Cells } from '../components/StatBlocks';
import { useSeen } from '../useSeen';

const RECORD: Record<PersonalRecord['kind'], { label: string; unit: string }> = {
  finish: { label: 'Hoogste finish ooit', unit: '' },
  leg: { label: 'Snelste leg ooit', unit: ' pijlen' },
  average: { label: 'Beste 3-darts gem.', unit: '' },
};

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
  const duel = m.players.length === 2;
  const me = ownerIndex(m, props.name);
  // Lost is for the owner in a duel, or when a bot takes it. In a group a friend who wins gets the winner's colours.
  const lost = !solo && me !== null && winner !== null && winner !== me && (duel || isBot(m, winner));
  const self = solo ? againstSelf(props.history, m, props.name) : null;
  // Alone the average is the headline, and "Nieuw record" stands right under it.
  const records = newRecords(props.history, m, props.name).filter((r) => !(self && r.kind === 'average'));
  const all = figures(m);
  // The owner on the left, else the winner.
  const left = me ?? winner ?? 0;

  return (
    <main className={`screen screen--result${m.stopped ? ' screen--stopped' : lost ? ' screen--lost' : ''}`}>
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onHome}>
          <Back />
        </button>
        <span className="topbar__title x">Uitslag</span>
        <span />
      </header>

      <div className={`result${props.next ? ' result--tall-dock' : ''}`}>
        <Verdict match={m} winner={winner} left={left} mine={me !== null} />
        {records.length > 0 && <Records records={records} />}
        {self && <Compare self={self} />}
        {solo && <Facts rows={m.stopped ? all.rows : all.rows.filter((r) => r.label !== all.lead)} />}
        {duel && <Duel match={m} rows={all.rows} left={left} me={me} />}
        {!solo && !duel && <Ranking match={m} all={all} me={me} />}
      </div>

      <div className="dock">
        <div className="dock__stack">
          {props.next && (
            <button type="button" className="cta press" onClick={props.next.onPlay}>
              Volgende: 3-darts gem. {props.next.average}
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

/** Who won and by how much, in front of the board. */
function Verdict({ match: m, winner, left, mine }: { match: Match; winner: number | null; left: number; mine: boolean }) {
  const solo = m.players.length === 1;
  const duel = m.players.length === 2;
  const legsGame = m.mode === 'x01' || m.mode === 'cricket';
  const unit = m.mode === 'x01' && m.config.setsToWin > 1 ? 'sets' : 'legs';
  const legs = legsOf(m);

  // A duel over legs reads like the names below it, the left one first.
  let score: ReactNode;
  let size = '';
  let spoken: string | undefined;
  if (duel && legsGame) {
    const s = matchScore(m);
    score = `${s[left]}\u2009–\u2009${s[1 - left]}`;
    spoken = `${s[left]}–${s[1 - left]} in ${unit}`;
  } else {
    const text = headline(m) || 'Gestopt';
    const [, n, word] = /^([\d,-]+)(?: (.+))?$/.exec(text) ?? [];
    score = n ? (
      <>
        {n}
        {word && <small className={word.length > 8 ? 'verdict__under' : undefined}>{word}</small>}
      </>
    ) : (
      text
    );
    size = !n ? ' verdict__score--word' : n.length > 5 ? ' verdict__score--longer' : n.length > 3 ? ' verdict__score--long' : '';
  }

  const party = m.players.length > 2 || m.mode === 'shanghai' || m.mode === 'killer';
  const photo = party ? 'party' : m.mode === 'x01' || m.mode === 'cricket' ? m.mode : 'training';
  const named = winner !== null && !solo && !m.stopped;
  const about = [modeLine(m), shortDate(m.finishedAt ?? m.startedAt)];
  // The name of the game leads where nobody won, and is not said twice.
  const title = named || (duel && legsGame);
  // Alone, a won Shanghai has the same word as the game.
  const quiet = headline(m) === modeTitle(m) ? 'Gewonnen met een' : modeTitle(m);
  return (
    <section className="card verdict" aria-label="Uitslag">
      <Photo of={photo} />
      <h1 className={`verdict__who x${named ? '' : ' verdict__who--quiet'}`}>
        {named ? `${m.players[winner]} wint` : title ? 'Gestopt' : quiet}
      </h1>
      <p className={`verdict__score x num${size}`} aria-label={spoken}>
        {score}
      </p>
      <p className="verdict__meta">{[m.cup?.title, title && modeTitle(m), ...about].filter(Boolean).join(' · ')}</p>
      {legs.length > 0 && <Legs match={m} legs={legs} mine={mine && duel ? left : null} />}
    </section>
  );
}

/** Each leg: who took it and what it took. Won or lost where the owner plays one opponent, else the winner's initials. */
function Legs({ match: m, legs, mine }: { match: Match; legs: LegWon[]; mine: number | null }) {
  const unit = m.mode === 'cricket' ? ['ronde', 'rondes'] : ['pijl', 'pijlen'];
  const solo = m.players.length === 1;
  const short = legs.length > 3;
  return (
    <div className="legs">
      {short && <span className="legs__unit">{m.mode === 'cricket' ? 'Rondes' : 'Pijlen'} per leg</span>}
      <ol className={`legs__list${short ? ' legs__list--short' : ''}`} aria-label="Legs">
        {legs.map((l, i) => (
          <li key={i} className="legs__one">
            <span className={`legs__who x${mine === null ? '' : l.player === mine ? ' wl--won' : ' wl--lost'}`} aria-hidden>
              {solo ? i + 1 : mine === null ? initials(m.players[l.player]) : l.player === mine ? 'W' : 'V'}
            </span>
            {!solo && <span className="sr-only">{m.players[l.player]}, </span>}
            <span className="num">
              {l.took} <span className={short ? 'sr-only' : undefined}>{unit[l.took === 1 ? 0 : 1]}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Records({ records }: { records: PersonalRecord[] }) {
  return (
    <section className="card gold best" aria-label={records.length === 1 ? 'Persoonlijk record' : 'Persoonlijke records'}>
      {records.map((r) => {
        const text = (n: number) => (r.kind === 'average' ? fmt2(n) : String(n));
        return (
          <p key={r.kind} className="best__row">
            <CrownIcon size={22} />
            <span className="best__text">
              <span className="best__label">{RECORD[r.kind].label}</span>
              <span className="best__was num">
                was {text(r.was)}
                {RECORD[r.kind].unit}
              </span>
            </span>
            <span className="best__value x num">{text(r.value)}</span>
          </p>
        );
      })}
    </section>
  );
}

/** Alone the opponent is you: this one against your usual and your best. */
function Compare({ self: s }: { self: Self }) {
  const seen = useSeen<HTMLElement>();
  const text = (n: number) => (s.decimals ? fmt2(n) : String(Math.round(n)));
  const max = Math.max(s.now, s.average, s.best, 1);
  const rows = [
    { label: 'Deze keer', value: s.now, look: s.record ? 'gold' : 'mine' },
    { label: 'Gemiddeld', value: s.average, look: '' },
    { label: s.record ? 'Vorige beste' : 'Beste', value: s.best, look: s.record ? '' : 'gold' },
  ];
  return (
    <section ref={seen.ref} className={`card${seen.className}`} aria-labelledby="self-h">
      <h2 className={`self__title x${s.record ? ' self__title--record' : ''}`} id="self-h">
        {s.record && <CrownIcon size={22} />}
        {s.record ? 'Nieuw record' : 'Vergeleken met jezelf'}
      </h2>
      <dl className="self">
        {rows.map((r) => (
          <div key={r.label} className={`self__row${r.look ? ` self__row--${r.look}` : ''}`}>
            <dt>{r.label}</dt>
            <dd className="self__bar" aria-hidden>
              <span className="bar" style={{ width: `${(Math.max(0, r.value) / max) * 100}%` }} />
            </dd>
            <dd className="self__value x num">{text(r.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Facts({ rows }: { rows: Figure[] }) {
  const wide = rows.length === 2 || rows.length === 4 ? 2 : 3;
  const lines = Array.from({ length: Math.ceil(rows.length / wide) }, (_, i) => rows.slice(i * wide, (i + 1) * wide));
  return (
    <section className={`card facts facts--${wide}`} aria-label="Cijfers">
      {lines.map((l) => (
        <Cells key={l[0].label} cells={l.map((r) => ({ label: r.label, value: r.values[0], sub: r.sub?.[0] }))} />
      ))}
    </section>
  );
}

/** Two players, figure by figure: the bars meet in the middle and the longer one did better. */
function Duel({ match: m, rows, left, me }: { match: Match; rows: Figure[]; left: number; me: number | null }) {
  const seen = useSeen<HTMLTableElement>();
  const right = 1 - left;
  const line = (f: Figure, bars: boolean) => {
    const win = better(f, left, right);
    const of = (i: number) => Math.max(0, f.n?.[i] ?? 0);
    const max = Math.max(of(left), of(right)) || 1;
    const side = (i: number, at: 0 | 1) => (
      <td className={`duel__value x num${win === at ? ' duel__value--won' : ''}`}>
        {f.values[i]}
        {f.sub?.[i] && <small> {f.sub[i]}</small>}
      </td>
    );
    const bar = (i: number, at: 0 | 1) => (
      <span>
        <span className={`bar${win === at ? ' bar--won' : ''}`} style={{ width: `${(of(i) / max) * 100}%` }} />
      </span>
    );
    return (
      <tr key={f.label} className={bars ? 'duel__row duel__row--main' : 'duel__row'}>
        {side(left, 0)}
        <th scope="row">{f.label}</th>
        {side(right, 1)}
        {bars && (
          <td className="duel__bars" aria-hidden>
            {bar(left, 0)}
            {bar(right, 1)}
          </td>
        )}
      </tr>
    );
  };
  const main = rows.filter((f) => f.main);
  const rest = rows.filter((f) => !f.main);
  return (
    <section className="card" aria-label="Cijfers">
      <table ref={seen.ref} className={`duel${seen.className}`}>
        <thead>
          <tr className="duel__names">
            <th scope="col">
              <span className="duel__dot" aria-hidden />
              <span className="duel__name">{m.players[left]}</span>
              {left === me && <span className="you">jij</span>}
            </th>
            <td />
            <th scope="col">
              <span className="duel__name">{m.players[right]}</span>
              <span className="duel__dot duel__dot--right" aria-hidden />
            </th>
          </tr>
        </thead>
        <tbody className="duel__main">{main.map((f) => line(f, true))}</tbody>
        {rest.length > 0 && <tbody className="duel__rest">{rest.map((f) => line(f, false))}</tbody>}
      </table>
    </section>
  );
}

/** Three or more: the final order, and the other figures beside each other below it. */
function Ranking({ match: m, all, me }: { match: Match; all: Figures; me: number | null }) {
  const order = ranking(m);
  const winner = winnerOf(m);
  const rows = all.rows.filter((r) => !all.told.includes(r.label));
  return (
    <>
      <section className="card" aria-label="Eindstand">
        <ol className="rank">
          {order.map((p) => (
            <li key={p.player} className="rank__row">
              <span className={`rank__place x num${p.player === winner ? ' rank__place--first' : ''}`}>
                {p.player === winner ? (
                  <>
                    <CrownIcon size={22} />
                    <span className="sr-only">1</span>
                  </>
                ) : (
                  p.place
                )}
              </span>
              <span className="rank__face" aria-hidden>
                {initials(m.players[p.player])}
              </span>
              <span className="rank__who">
                <span className="rank__name">
                  <span>{m.players[p.player]}</span>
                  {p.player === me && <span className="you">jij</span>}
                </span>
                <span className="rank__line num">{all.line[p.player]}</span>
              </span>
              <span className="rank__score x num">
                {p.score}
                {all.unit && <small> {all.unit}</small>}
              </span>
            </li>
          ))}
        </ol>
      </section>
      {rows.length > 0 && (
        <section className="card card--flat" aria-label="Cijfers">
          <div className="stats-wrap" data-scroll>
            <table className={`stats-table${m.players.length > 3 ? ' stats-table--many' : ''}`}>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Cijfer</span>
                  </th>
                  {order.map(({ player: i }) => (
                    <th scope="col" key={i} className={i === me ? 'stats-table__me' : undefined}>
                      {m.players[i]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    {order.map(({ player: i }) => (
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
      )}
    </>
  );
}

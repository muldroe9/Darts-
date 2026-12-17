import { useEffect, useState } from 'react';
import { TARGETS, marksPerRound, replayCricket, targetLabel, type CricketEvent, type Target } from '../../game/cricket';
import { fmt2 } from '../../game/stats';
import type { CricketMatch } from '../../store/storage';
import { Segmented } from '../components/Controls';
import { Close, Marks, Undo } from '../components/Icons';
import { buzz, useWakeLock } from '../device';

type Mult = 1 | 2 | 3;
const KEYS: (Target | 0)[] = [20, 19, 18, 17, 16, 15, 25, 0];

export function CricketScreen(props: { match: CricketMatch; onChange: (m: CricketMatch) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const state = replayCricket(config, n, match.events);
  const over = state.winner !== null;
  const p = state.current;

  const [mult, setMult] = useState<Mult>(1);
  const [msg, setMsg] = useState<string | null>(null);

  useWakeLock(!over);

  useEffect(() => {
    if (!msg || over) return;
    const t = window.setTimeout(() => setMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [msg, over]);

  const push = (e: CricketEvent) => {
    if (over) return;
    const events = [...match.events, e];
    const next = replayCricket(config, n, events);
    if (next.winner !== null) {
      setMsg(`Game shot, en de wedstrijd voor ${players[next.winner]}.`);
      buzz([20, 40, 60]);
    } else if (next.leg > state.leg) {
      setMsg(`Game shot, en de leg voor ${players[next.legWinners[next.legWinners.length - 1]]}.`);
      buzz([20, 40, 60]);
    } else {
      setMsg(null);
      buzz();
    }
    setMult(1);
    props.onChange({ ...match, events });
  };

  const undo = () => {
    if (!match.events.length) return;
    setMsg(null);
    setMult(1);
    buzz();
    props.onChange({ ...match, events: match.events.slice(0, -1) });
  };

  const closedByAll = (ti: number) => state.marks.every((m) => m[ti] >= 3);
  const two = n === 2;
  const cols = two ? 'minmax(0, 1fr) 88px minmax(0, 1fr)' : `64px repeat(${n}, minmax(0, 1fr))`;

  const markCell = (pi: number, ti: number) => (
    <span key={pi} className={`board__marks${pi === p && !over ? ' board__marks--on' : ''}`}>
      <Marks n={state.marks[pi][ti]} />
    </span>
  );

  return (
    <main className="screen screen--fixed">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onLeave}>
          <Close />
        </button>
        <span className="topbar__title x num">
          {config.variant === 'cutthroat' ? 'Cut-throat' : 'Cricket'} · Leg {state.leg + 1} · ronde {state.round}
        </span>
        <button type="button" className="round-btn press" aria-label="Laatste pijl terugdraaien" disabled={!match.events.length} onClick={undo}>
          <Undo />
        </button>
      </header>

      <section
        aria-label="Punten"
        className={`cpoints${n > 2 ? ' cpoints--many' : ''}`}
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      >
        {players.map((name, i) => (
          <div
            key={i}
            className={`cpoint${i === p && !over ? ' cpoint--on' : ''}${two && i === 1 ? ' cpoint--right' : ''}`}
            aria-current={i === p && !over ? 'true' : undefined}
          >
            <span className="cpoint__name">
              {name}
              <span className="sr-only">
                , legs {state.legs[i]}, {fmt2(marksPerRound(state, i))} marks per ronde
              </span>
            </span>
            <span className="cpoint__pts x num">{state.points[i]}</span>
          </div>
        ))}
      </section>

      <section aria-label="Bord" className="board">
        {!two && (
          <div className="board__row board__row--head" style={{ gridTemplateColumns: cols }} aria-hidden>
            <span />
            {players.map((_, i) => (
              <span key={i} className="label" style={{ textAlign: 'center', letterSpacing: 0 }}>
                {i + 1}
              </span>
            ))}
          </div>
        )}
        {TARGETS.map((t, ti) => {
          const closed = closedByAll(ti);
          const num = (
            <span key="n" className={`board__num x${closed ? ' board__num--closed' : ''}`}>
              {t === 25 ? 'B' : t}
            </span>
          );
          return (
            <div className="board__row" key={t} style={{ gridTemplateColumns: cols }}>
              {two ? [markCell(0, ti), num, markCell(1, ti)] : [num, ...players.map((_, pi) => markCell(pi, ti))]}
            </div>
          );
        })}
      </section>

      <section className="msg" aria-live="polite" style={{ minHeight: 44, marginTop: 8 }}>
        {msg || over ? (
          <div className="msg__row">
            <span className="msg__text x msg__text--volt" style={{ fontSize: 17 }}>
              {msg ?? `${players[state.winner!]} wint de wedstrijd.`}
            </span>
            {over && (
              <button type="button" className="btn btn--volt press" style={{ height: 44, flex: 'none' }} onClick={props.onLeave}>
                Uitslag
              </button>
            )}
          </div>
        ) : (
          <span className="msg__text msg__text--plain">
            {players[p]} · legs {state.legs.join('–')} · {fmt2(marksPerRound(state, p))} marks per ronde
          </span>
        )}
      </section>

      <section className="pad" aria-label="Pijlen invoeren">
        <div className="visit">
          {[0, 1, 2].map((i) => {
            const d = state.dartsThisTurn[i];
            return (
              <span key={i} className={`slot x${d ? '' : ' slot--empty'}`}>
                {d ? targetLabel(d.target, d.mult) : ''}
              </span>
            );
          })}
          <button
            type="button"
            className="btn btn--staal press"
            style={{ height: 48, borderRadius: 16 }}
            disabled={over}
            onClick={() => push({ kind: 'end' })}
          >
            Klaar
          </button>
        </div>
        <Segmented<Mult>
          label="Vermenigvuldiger"
          value={mult}
          options={[
            { value: 1, label: 'Enkel' },
            { value: 2, label: 'Dubbel' },
            { value: 3, label: 'Triple' },
          ]}
          onChange={setMult}
        />
        <div className="keys">
          {KEYS.map((t) => {
            const label = t === 0 ? 'Mis' : t === 25 ? (mult === 2 ? 'BULL' : '25') : mult === 1 ? String(t) : `${mult === 2 ? 'D' : 'T'}${t}`;
            const disabled = over || (t === 25 && mult === 3);
            return (
              <button
                key={t}
                type="button"
                className={`key key--target press${t === 0 ? ' key--plain' : ''}`}
                aria-label={t === 0 ? 'Mis' : `${label} gooien`}
                disabled={disabled}
                onClick={() => push({ kind: 'dart', target: t, mult: t === 0 ? 1 : mult })}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}

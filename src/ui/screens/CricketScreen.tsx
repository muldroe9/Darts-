import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TARGETS,
  closedCount,
  isDone,
  marksPerRound,
  replayCricket,
  shortOf,
  targetLabel,
  type CricketEvent,
  type Target,
} from '../../game/cricket';
import { botCricketTurn, persona } from '../../game/bot';
import { fmt2 } from '../../game/stats';
import { botAt, botForm, CRICKET_TITLE, isBot } from '../../store/match';
import type { CricketMatch, Settings } from '../../store/storage';
import { Segmented } from '../components/Controls';
import { Close, Marks, Undo } from '../components/Icons';
import { Count, LegDots, Moment, OverPad, type MomentData, momentTime } from '../components/Live';
import { buzz, useCalm, useWakeLock } from '../device';

type Mult = 1 | 2 | 3;
const KEYS: (Target | 0)[] = [20, 19, 18, 17, 16, 15, 25, 0];

export function CricketScreen(props: {
  match: CricketMatch;
  settings: Settings;
  onChange: (m: CricketMatch) => void;
  onLeave: () => void;
}) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const state = replayCricket(config, n, match.events);
  const over = state.winner !== null;
  const p = state.current;

  const [mult, setMult] = useState<Mult>(1);
  const [msg, setMsg] = useState<{ text: string; plain?: boolean; undo?: boolean } | null>(null);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);
  const calm = useCalm(match.events.length - state.dartsThisTurn.length);

  const bot = botAt(match, p);
  const botTurn = !over && bot !== null;

  useWakeLock(!over);

  useEffect(() => {
    if (!msg || over) return;
    const t = window.setTimeout(() => setMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [msg, over]);

  // All closed and yet no win: without the reason that looks like a mistake.
  const race = config.variant === 'race';
  const short = shortOf(config, state, p);
  const shortText = (k: number, name?: string) => {
    const points = `${k} ${k === 1 ? 'punt' : 'punten'}`;
    const [stand, have] = name ? ['staat', 'heeft'] : ['je staat', 'je hebt'];
    const gap = config.variant === 'standard' ? `${stand} ${points} achter` : `${have} ${points} te veel`;
    return `${name ? `${name} heeft alles` : 'Alles'} dicht, maar ${gap}.`;
  };

  const push = (e: CricketEvent, byBot = false) => {
    if (over || (botTurn && !byBot)) return;
    // The second tap of a double one is not the first dart of the next visit.
    if (!byBot && !state.dartsThisTurn.length && !calm(350)) return;
    const events = [...match.events, e];
    const next = replayCricket(config, n, events);
    if (next.winner !== null) {
      setMsg({ text: `Game shot, en de wedstrijd voor ${players[next.winner]}.` });
      setMoment({
        id: Date.now(),
        kind: 'gameshot',
        big: 'Game shot',
        sub: `de wedstrijd voor ${players[next.winner]}${
          botAt(match, next.winner) !== null && persona(botAt(match, next.winner)!).onWin
            ? ` · “${persona(botAt(match, next.winner)!).onWin}”`
            : ''
        }`,
        match: true,
        lost: isBot(match, next.winner),
      });
      buzz([20, 40, 60]);
    } else if (next.leg > state.leg) {
      const w = players[next.legWinners[next.legWinners.length - 1]];
      setMsg({ text: `Game shot, en de leg voor ${w}.` });
      setMoment({
        id: Date.now(),
        kind: 'gameshot',
        big: 'Game shot',
        sub: `de leg voor ${w}`,
        lost: isBot(match, next.legWinners[next.legWinners.length - 1]),
      });
      buzz([20, 40, 60]);
    } else if (shortOf(config, next, p) && closedCount(state, p) < TARGETS.length) {
      setMsg({ text: shortText(shortOf(config, next, p), byBot ? players[p] : undefined), plain: true, undo: !byBot });
      if (!byBot) buzz();
    } else if (e.kind === 'end' || state.dartsThisTurn.length === 2) {
      // A visit stays readable after its darts leave the slots; a person can take it back from there.
      const darts = [...state.dartsThisTurn, ...(e.kind === 'dart' ? [e] : [])];
      const said = darts.map((d) => (d.target === 0 ? 'mis' : targetLabel(d.target, d.mult))).join(' · ');
      setMsg({ text: `${players[p]}: ${said || 'alles mis'}`, plain: true, undo: !byBot });
      if (!byBot) buzz();
    } else {
      setMsg(null);
      if (!byBot) buzz();
    }
    setMult(1);
    props.onChange({ ...match, events });
  };

  // The bot throws one dart at a time; a pause first so a new leg or visit is easy to follow.
  useEffect(() => {
    if (!botTurn || bot === null) return;
    const fast = props.settings.botPace === 'quick';
    const tempo = persona(bot).style?.tempo ?? 1;
    const pause = state.dartsThisTurn.length
      ? (fast ? 320 : 700) * tempo
      : msg && !msg.undo
        ? fast
          ? 1000
          : 1800
        : fast
          ? 450
          : 1000;
    const t = window.setTimeout(
      () => push(botCricketTurn(match.id, bot, p, config, state, match.events.length, botForm(match, p)), true),
      Math.max(pause, momentTime(moment)),
    );
    return () => window.clearTimeout(t);
    // Re-run only when the board moves on.
  }, [match.events.length, botTurn]);

  /** Who threw each event, found by replaying up to it. */
  const owners = useMemo(
    () => match.events.map((_, i) => replayCricket(config, n, match.events.slice(0, i)).current),
    [match.events, config, n],
  );
  const canUndo = owners.some((o) => !isBot(match, o));

  // Undo goes back to the last dart a person threw: bot darts after it go too.
  const undo = () => {
    if (!canUndo) return;
    let k = match.events.length;
    while (k > 0) {
      k--;
      if (!isBot(match, owners[k])) break;
    }
    setMsg(null);
    setMult(1);
    buzz();
    props.onChange({ ...match, events: match.events.slice(0, k) });
  };

  const closedByAll = (ti: number) => state.marks.every((m) => m[ti] >= 3);
  const two = n === 2;
  const cols = two ? 'minmax(0, 1fr) 88px minmax(0, 1fr)' : `64px repeat(${n}, minmax(0, 1fr))`;

  const markCell = (pi: number, ti: number) => (
    <span key={pi} className={`board__marks${pi === p && !over ? ' board__marks--on' : ''}`}>
      <span className="mark" key={state.marks[pi][ti]}>
        <Marks n={state.marks[pi][ti]} />
      </span>
    </span>
  );

  return (
    <main className="screen screen--fixed">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onLeave}>
          <Close />
        </button>
        <span className="topbar__title x num">
          {race ? 'Race' : CRICKET_TITLE[config.variant]} · leg {state.leg + 1} · ronde {state.round}
        </span>
        <button
          type="button"
          className="round-btn press"
          aria-label="Laatste pijl terugdraaien"
          disabled={!canUndo}
          onClick={undo}
        >
          <Undo />
        </button>
      </header>

      <section
        aria-label={race ? 'Dichte nummers' : 'Punten'}
        className={`cpoints${n > 2 ? ' cpoints--many' : ''}`}
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      >
        {players.map((name, i) => (
          <div
            key={i}
            className={`cpoint${i === p && !over ? ' cpoint--on' : ''}${over && state.winner === i ? ' cpoint--won' : ''}${two && i === 1 ? ' cpoint--right' : ''}`}
            aria-current={i === p && !over ? 'true' : undefined}
          >
            <span className="cpoint__name">
              {name}
              <span className="sr-only">
                , legs {state.legs[i]}, {fmt2(marksPerRound(state, i))} marks per ronde
              </span>
            </span>
            <span className="cpoint__foot">
              <span className="cpoint__pts x num">
                {race ? (
                  <>
                    <Count value={closedCount(state, i)} />
                    <small>/{TARGETS.length}</small>
                  </>
                ) : (
                  <Count value={state.points[i]} />
                )}
              </span>
              <LegDots won={state.legs[i]} of={config.legsToWin} label="Legs" />
            </span>
          </div>
        ))}
      </section>

      <section aria-label="Bord" className="board">
        {!two && (
          <div className="board__row board__row--head" style={{ gridTemplateColumns: cols }} aria-hidden>
            <span />
            {players.map((name, i) => (
              <span key={i} className={`board__who${i === p && !over ? ' board__who--on' : ''}`}>
                {name}
              </span>
            ))}
          </div>
        )}
        {TARGETS.map((t, ti) => {
          const closed = closedByAll(ti);
          const num = (
            <span key="n" className={`board__num x${closed ? ' board__num--closed' : ''}`}>
              {t === 25 ? 'Bull' : t}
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
            <span
              className={`msg__text ${msg?.plain ? 'msg__text--plain' : 'x msg__text--volt'}`}
              style={msg?.plain ? undefined : { fontSize: 17 }}
            >
              {msg?.text ?? `${players[state.winner!]} wint de wedstrijd.`}
            </span>
            {!over && msg?.undo && (
              <button type="button" className="msg__undo press" onClick={undo}>
                <Undo size={16} /> Herstel
              </button>
            )}
          </div>
        ) : (
          <span className="msg__text msg__text--plain">
            <span className="sr-only">{players[p]} aan de beurt. </span>
            {short > 0 && !botTurn
              ? shortText(short)
              : marksPerRound(state, p) > 0 && `${fmt2(marksPerRound(state, p))} marks per ronde`}
          </span>
        )}
      </section>

      {over ? (
        <OverPad onLeave={props.onLeave} onUndo={canUndo ? undo : undefined} />
      ) : (
        <section className="pad" aria-label="Pijlen invoeren">
          <div className="visit">
            {[0, 1, 2].map((i) => {
              const d = state.dartsThisTurn[i];
              return (
                <span key={i} className={`slot x${d ? ' slot--in' : ' slot--empty'}`}>
                  {d ? targetLabel(d.target, d.mult) : ''}
                </span>
              );
            })}
            <button
              type="button"
              className={`btn btn--staal press${botTurn ? ' keys--idle' : ''}`}
              style={{ height: 48, borderRadius: 16, padding: '0 6px', whiteSpace: 'nowrap' }}
              {...(botTurn ? { inert: '' } : {})}
              onClick={() => push({ kind: 'end' })}
            >
              {state.dartsThisTurn.length ? 'Rest mis' : 'Alles mis'}
            </button>
          </div>
          <div className={botTurn ? 'keys--idle' : undefined} {...(botTurn ? { inert: '' } : {})}>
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
          </div>
          <div className={`keys${botTurn ? ' keys--idle' : ''}`} {...(botTurn ? { inert: '' } : {})}>
            {KEYS.map((t) => {
              const label =
                t === 0
                  ? 'Mis'
                  : t === 25
                    ? mult === 2
                      ? 'Bull'
                      : '25'
                    : mult === 1
                      ? String(t)
                      : `${mult === 2 ? 'D' : 'T'}${t}`;
              // A number that does nothing any more for who is throwing: its key goes quiet.
              const disabled = (t === 25 && mult === 3) || (t !== 0 && isDone(config, state, p, t));
              return (
                <button
                  key={t}
                  type="button"
                  className={`key key--target press${t === 0 ? ' key--miss' : ''}`}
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
      )}
      <Moment m={moment} onDone={clearMoment} />
    </main>
  );
}

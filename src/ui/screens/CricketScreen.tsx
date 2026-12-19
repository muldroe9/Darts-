import { useCallback, useEffect, useMemo, useState } from 'react';
import { TARGETS, marksPerRound, replayCricket, targetLabel, type CricketEvent, type Target } from '../../game/cricket';
import { rngFor } from '../../game/board';
import { botCricketDart, persona, sigmaFor } from '../../game/bot';
import { fmt2 } from '../../game/stats';
import { botLevel, isBot } from '../../store/match';
import type { CricketMatch, Settings } from '../../store/storage';
import { Segmented } from '../components/Controls';
import { Close, Marks, Undo } from '../components/Icons';
import { Count, LegDots, Moment, type MomentData } from '../components/Live';
import { buzz, useWakeLock } from '../device';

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
  const [msg, setMsg] = useState<{ text: string; plain?: boolean } | null>(null);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);

  const level = botLevel(match, p);
  const botTurn = !over && level !== null;

  useWakeLock(!over);

  useEffect(() => {
    if (!msg || over) return;
    const t = window.setTimeout(() => setMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [msg, over]);

  const push = (e: CricketEvent, byBot = false) => {
    if (over || (botTurn && !byBot)) return;
    const events = [...match.events, e];
    const next = replayCricket(config, n, events);
    if (next.winner !== null) {
      setMsg({ text: `Game shot, en de wedstrijd voor ${players[next.winner]}.` });
      setMoment({
        id: Date.now(),
        kind: 'gameshot',
        big: 'Game shot',
        sub: `de wedstrijd voor ${players[next.winner]}${
          botLevel(match, next.winner) !== null && persona(botLevel(match, next.winner)!).onWin
            ? ` · “${persona(botLevel(match, next.winner)!).onWin}”`
            : ''
        }`,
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
      });
      buzz([20, 40, 60]);
    } else if (byBot && next.current !== p) {
      // The bot's visit stays readable after its darts leave the slots.
      const darts = [...state.dartsThisTurn, ...(e.kind === 'dart' ? [e] : [])];
      const said = darts.map((d) => (d.target === 0 ? 'mis' : targetLabel(d.target, d.mult))).join(' · ');
      setMsg({ text: `${players[p]}: ${said}`, plain: true });
    } else {
      setMsg(null);
      if (!byBot) buzz();
    }
    setMult(1);
    props.onChange({ ...match, events });
  };

  // The bot throws one dart at a time; a pause first so a new leg or visit is easy to follow.
  useEffect(() => {
    if (!botTurn || level === null) return;
    const fast = props.settings.botPace === 'quick';
    const wait = state.dartsThisTurn.length ? (fast ? 320 : 700) : msg ? (fast ? 1000 : 1800) : fast ? 450 : 1000;
    const t = window.setTimeout(
      () =>
        push(
          botCricketDart(state, p, config.variant, sigmaFor(level), rngFor(match.id, match.events.length), persona(level).style),
          true,
        ),
      wait,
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
          {config.variant === 'cutthroat' ? 'Cut-throat' : 'Cricket'} · Leg {state.leg + 1} · ronde {state.round}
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
            <span className="cpoint__foot">
              <span className="cpoint__pts x num">
                <Count value={state.points[i]} />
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
            <span
              className={`msg__text ${msg?.plain ? 'msg__text--plain' : 'x msg__text--volt'}`}
              style={msg?.plain ? undefined : { fontSize: 17 }}
            >
              {msg?.text ?? `${players[state.winner!]} wint de wedstrijd.`}
            </span>
            {over && (
              <button type="button" className="btn btn--volt press" style={{ height: 44, flex: 'none' }} onClick={props.onLeave}>
                Uitslag
              </button>
            )}
          </div>
        ) : (
          <span className="msg__text msg__text--plain">
            {botTurn ? `${players[p]} staat aan de oche` : `${players[p]} aan de beurt`} · {fmt2(marksPerRound(state, p))} marks
            per ronde
          </span>
        )}
      </section>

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
            className={`btn btn--staal press${botTurn || over ? ' keys--idle' : ''}`}
            style={{ height: 48, borderRadius: 16, padding: '0 6px', whiteSpace: 'nowrap' }}
            {...(botTurn || over ? { inert: '' } : {})}
            onClick={() => push({ kind: 'end' })}
          >
            {state.dartsThisTurn.length ? 'Klaar' : 'Alles mis'}
          </button>
        </div>
        <div className={botTurn || over ? 'keys--idle' : undefined} {...(botTurn || over ? { inert: '' } : {})}>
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
        <div className={`keys${botTurn || over ? ' keys--idle' : ''}`} {...(botTurn || over ? { inert: '' } : {})}>
          {KEYS.map((t) => {
            const label =
              t === 0
                ? 'Mis'
                : t === 25
                  ? mult === 2
                    ? 'BULL'
                    : '25'
                  : mult === 1
                    ? String(t)
                    : `${mult === 2 ? 'D' : 'T'}${t}`;
            // A number closed by everybody scores nothing any more: its key goes quiet.
            const ti = t === 0 ? -1 : TARGETS.indexOf(t);
            const disabled = (t === 25 && mult === 3) || (ti >= 0 && closedByAll(ti));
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
      <Moment m={moment} onDone={clearMoment} />
    </main>
  );
}

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  bobsLabel,
  bobsRounds,
  clockLabel,
  clockLast,
  replayBobs27,
  replayClock,
  replayKiller,
  replayShanghai,
  type GameDart,
  type GameEvent,
} from '../../game/party';
import { fmtPct } from '../../game/stats';
import { MODE_NAME } from '../../store/match';
import type { Bobs27Match, ClockMatch, KillerMatch, ShanghaiMatch } from '../../store/storage';
import { Close, Undo } from '../components/Icons';
import { Count, Moment, type MomentData } from '../components/Live';
import { buzz, useWakeLock } from '../device';

/* ---------- Shared frame ---------- */

type Card = {
  name: string;
  /** A number counts up when it changes; text (a target such as D7) is shown as is. */
  value: number | string;
  sub?: string;
  badge?: string;
  /** Short text beside the name when the tiles are small (the sub is hidden then). */
  note?: string;
  on: boolean;
  won: boolean;
  out?: boolean;
};

let momentId = 0;

function Frame(props: {
  title: string;
  cards: Card[];
  canUndo: boolean;
  onUndo: () => void;
  onLeave: () => void;
  over: boolean;
  message: ReactNode;
  tone?: 'volt' | 'plain';
  moment: MomentData | null;
  onMomentDone: () => void;
  /** Progress through the game's numbers, between the message and the keys. */
  track?: ReactNode;
  children: ReactNode;
}) {
  const many = props.cards.length > 2;
  const list = useRef<HTMLElement>(null);
  const on = props.cards.findIndex((c) => c.on);
  useEffect(() => {
    list.current?.querySelector('.prow--on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [on]);
  useWakeLock(!props.over);

  return (
    <main className="screen screen--fixed">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onLeave}>
          <Close />
        </button>
        <span className="topbar__title x num">{props.title}</span>
        <button
          type="button"
          className="round-btn press"
          aria-label="Laatste invoer terugdraaien"
          disabled={!props.canUndo}
          onClick={props.onUndo}
        >
          <Undo />
        </button>
      </header>

      <section ref={list} aria-label="Stand" className={`standings${many ? ' standings--many' : ''}`}>
        {props.cards.map((c, i) => (
          <div
            key={i}
            className={`prow${c.on ? ' prow--on' : ''}${c.won ? ' prow--won' : ''}${c.out ? ' prow--out' : ''}`}
            aria-current={c.on ? 'true' : undefined}
          >
            <span className="prow__who">
              <span className="prow__name">{c.name}</span>
              {c.badge && (
                <span className="prow__meta">
                  <span className="prow__sets">{c.badge}</span>
                </span>
              )}
              {many && c.note && <span className="prow__last num">{c.note}</span>}
              {!many && c.sub && <span className="prow__sub num">{c.sub}</span>}
            </span>
            <span className="prow__rem x num">{typeof c.value === 'number' ? <Count value={c.value} /> : c.value}</span>
          </div>
        ))}
      </section>

      <section className="msg" aria-live="polite">
        <div className="msg__row">
          <span className={`msg__text ${props.tone === 'volt' ? 'x msg__text--volt' : 'msg__text--plain'}`}>{props.message}</span>
          {props.over && (
            <button type="button" className="btn btn--volt press" style={{ height: 44, flex: 'none' }} onClick={props.onLeave}>
              Uitslag
            </button>
          )}
        </div>
      </section>

      {props.track}

      <section className="pad" aria-label="Invoer">
        {props.children}
      </section>

      <Moment m={props.moment} onDone={props.onMomentDone} />
    </main>
  );
}

type Cell = { label: string; state: 'done' | 'now' | 'blank' | 'todo'; note?: string };

/** The numbers of the game in a strip: done, the one to throw at, still to come. */
function Track(props: { cells: Cell[]; cols: number; label: string }) {
  return (
    <ol className="track" aria-label={props.label} style={{ gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))` }}>
      {props.cells.map((c, i) => (
        <li key={i} className={`track__cell track__cell--${c.state}`} aria-current={c.state === 'now' ? 'step' : undefined}>
          <span className="x num">{c.label}</span>
          {c.note && <span className="track__note num">{c.note}</span>}
        </li>
      ))}
    </ol>
  );
}

/** Three slots for the darts of the visit, and a button that fills the rest with misses. */
function Visit(props: { darts: GameDart[]; label: (d: GameDart, k: number) => string; onRest: () => void; disabled: boolean }) {
  return (
    <div className="visit">
      {[0, 1, 2].map((i) => {
        const d = props.darts[i];
        return (
          <span
            key={i}
            className={`slot x${d ? ' slot--in' : ' slot--empty'}${d && props.label(d, i) === '–' ? ' slot--miss' : ''}`}
          >
            {d ? props.label(d, i) : ''}
          </span>
        );
      })}
      <button
        type="button"
        className="btn btn--staal press"
        style={{ height: 48, borderRadius: 16, padding: '0 6px', whiteSpace: 'nowrap' }}
        disabled={props.disabled}
        onClick={props.onRest}
      >
        {props.darts.length ? 'Rest mis' : 'Alles mis'}
      </button>
    </div>
  );
}

function Keys(props: {
  keys: { label: string; aria?: string; onClick: () => void; tone?: 'volt' | 'plain'; disabled?: boolean; sub?: string }[];
  idle: boolean;
  cols?: number;
}) {
  return (
    <div
      className={`keys keys--game${props.idle ? ' keys--idle' : ''}`}
      style={{ gridTemplateColumns: `repeat(${props.cols ?? props.keys.length}, minmax(0, 1fr))` }}
      {...(props.idle ? { inert: '' } : {})}
    >
      {props.keys.map((k) => (
        <button
          key={k.label + (k.sub ?? '')}
          type="button"
          className={`key press${k.tone === 'volt' ? ' key--ok' : k.tone === 'plain' ? ' key--quick' : ''}${k.sub ? ' key--two' : ''}${/^[A-Za-z]{4,}$/.test(k.label) ? ' key--word' : ''}`}
          aria-label={k.aria ?? k.label}
          disabled={k.disabled}
          onClick={k.onClick}
        >
          <span>{k.label}</span>
          {k.sub && <span className="key__sub">{k.sub}</span>}
        </button>
      ))}
    </div>
  );
}

/** Per-dart games share the same handling of events, undo and the closing moment. */
function useDarts<M extends ClockMatch | ShanghaiMatch | KillerMatch>(match: M, onChange: (m: M) => void) {
  const [moment, setMoment] = useState<MomentData | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);
  const push = (events: GameEvent[], win?: (next: GameEvent[]) => MomentData | null) => {
    const next = [...match.events, ...events];
    const m = win?.(next) ?? null;
    if (m) {
      setMoment(m);
      buzz([20, 40, 60]);
    } else buzz();
    onChange({ ...match, events: next });
  };
  const undo = () => {
    if (!match.events.length) return;
    setMoment(null);
    buzz();
    onChange({ ...match, events: match.events.slice(0, -1) });
  };
  return { moment, clearMoment, push, undo, canUndo: match.events.length > 0 };
}

const miss: GameDart = { kind: 'dart', mult: 0 };
const misses = (k: number) => Array.from({ length: Math.max(0, k) }, () => miss);

/* ---------- Rond de klok ---------- */

export function ClockScreen(props: { match: ClockMatch; onChange: (m: ClockMatch) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayClock(config, n, match.events);
  const over = s.winner !== null;
  const p = s.current;
  const last = clockLast(config);
  const d = useDarts(match, props.onChange);
  // Someone is round, and the others finish the round.
  const fastest = s.finished.reduce((b, f, i) => (f && (b < 0 || s.darts[i] < s.darts[b]) ? i : b), -1);
  const closing = !over && fastest >= 0 ? `${players[fastest]} is rond in ${s.darts[fastest]} pijlen.` : '';

  const throwDart = (mult: 0 | 1 | 2 | 3) => {
    if (over) return;
    d.push([{ kind: 'dart', mult }], (next) => {
      const w = replayClock(config, n, next).winner;
      return w === null
        ? null
        : {
            id: ++momentId,
            kind: 'gameshot',
            big: 'Rond',
            sub: `${players[w]} in ${replayClock(config, n, next).darts[w]} pijlen`,
          };
    });
  };

  // What each dart of this visit hit, found by replaying up to it: the number it took, or a dash.
  const start = match.events.length - s.dartsThisTurn.length;
  const turnLabels = s.dartsThisTurn.map((_, k) => {
    const before = replayClock(config, n, match.events.slice(0, start + k)).target[p];
    const after = replayClock(config, n, match.events.slice(0, start + k + 1)).target[p];
    return after > before ? clockLabel(config, before).replace(' (50)', '') : '–';
  });

  const onBull = s.target[p] === 20;
  const jumpKeys = config.hit === 'single' && config.jumps && !onBull;
  const keys = jumpKeys
    ? [
        { label: 'Mis', onClick: () => throwDart(0), tone: 'plain' as const },
        { label: 'Enkel', onClick: () => throwDart(1) },
        { label: 'Dubbel', onClick: () => throwDart(2) },
        { label: 'Triple', onClick: () => throwDart(3) },
      ]
    : [
        { label: 'Mis', onClick: () => throwDart(0), tone: 'plain' as const },
        {
          label: 'Raak',
          aria: `${clockLabel(config, s.target[p])} raak`,
          onClick: () => throwDart(config.hit === 'triple' ? 3 : config.hit === 'double' ? 2 : 1),
          tone: 'volt' as const,
        },
      ];

  return (
    <Frame
      title={`Klok · ronde ${s.round}`}
      cards={players.map((name, i) => ({
        name,
        value: s.finished[i] ? 'Rond' : clockLabel(config, s.target[i]).replace(' (50)', ''),
        sub: `${Math.min(s.target[i], last + 1)} van ${last + 1} · ${s.darts[i]} pijlen · ${fmtPct(s.hits[i], s.darts[i])} raak`,
        on: i === p && !over,
        won: s.winner === i,
      }))}
      canUndo={d.canUndo}
      onUndo={d.undo}
      onLeave={props.onLeave}
      over={over}
      tone={over ? 'volt' : 'plain'}
      message={
        over ? (
          `${players[s.winner!]} is rond in ${s.darts[s.winner!]} pijlen.`
        ) : (
          <>
            {closing && `${closing} `}
            {players[p]} gooit op <strong className="target x">{clockLabel(config, s.target[p])}</strong>
          </>
        )
      }
      moment={d.moment}
      onMomentDone={d.clearMoment}
      track={
        <Track
          label={`Voortgang van ${players[over ? s.winner! : p]}`}
          cols={7}
          cells={Array.from({ length: last + 1 }, (_, i) => {
            const t = s.target[over ? s.winner! : p];
            return { label: i === 20 ? 'B' : String(i + 1), state: i < t ? 'done' : i === t ? 'now' : 'todo' };
          })}
        />
      }
    >
      <Visit
        darts={s.dartsThisTurn}
        label={(_, k) => turnLabels[k]}
        disabled={over}
        onRest={() => d.push(misses(3 - s.dartsThisTurn.length))}
      />
      <Keys keys={keys} idle={over} />
    </Frame>
  );
}

/* ---------- Bob's 27 ---------- */

export function BobsScreen(props: { match: Bobs27Match; onChange: (m: Bobs27Match) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayBobs27(config, n, match.visits);
  const p = s.current;
  const [moment, setMoment] = useState<MomentData | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);
  useEffect(() => {
    if (!s.over) setMoment(null);
  }, [s.over]);

  const enter = (hits: number) => {
    if (s.over) return;
    const visits = [...match.visits, hits];
    const next = replayBobs27(config, n, visits);
    if (next.over && next.winner !== null) {
      setMoment({
        id: ++momentId,
        kind: 'gameshot',
        big: String(next.score[n === 1 ? 0 : next.winner]),
        sub:
          n === 1 ? (next.out[0] ? 'Onder nul. Volgende keer verder.' : "Bob's 27 uitgespeeld") : `${players[next.winner]} wint`,
      });
      buzz([20, 40, 60]);
    } else if (next.out[p] && !s.out[p]) buzz([30, 60, 30]);
    else buzz();
    props.onChange({ ...match, visits });
  };
  const undo = () => {
    if (!match.visits.length) return;
    setMoment(null);
    buzz();
    props.onChange({ ...match, visits: match.visits.slice(0, -1) });
  };

  const label = bobsLabel(Math.min(s.round, bobsRounds(config) - 1));
  const shown = s.over ? (n === 1 ? 0 : (s.winner ?? 0)) : p;
  // Hits per round for the player shown, found by walking the visits.
  const perRound: (number | undefined)[] = [];
  {
    let st = replayBobs27(config, n, []);
    match.visits.forEach((h, k) => {
      if (st.current === shown) perRound[st.round] = h;
      st = replayBobs27(config, n, match.visits.slice(0, k + 1));
    });
  }
  const value = (s.round === 20 ? 25 : s.round + 1) * 2;
  const lastRound = s.round >= bobsRounds(config) - 1;

  return (
    <Frame
      title={`${MODE_NAME.bobs27} · ${s.over ? 'klaar' : `${s.round + 1}/${bobsRounds(config)}`}`}
      cards={players.map((name, i) => ({
        name,
        value: s.score[i],
        sub: `${s.hits[i]} van ${s.thrown[i]} dubbels raak`,
        badge: s.out[i] ? 'eruit' : undefined,
        on: i === p && !s.over,
        won: s.over && s.winner === i && n > 1,
        out: s.out[i],
      }))}
      canUndo={match.visits.length > 0}
      onUndo={undo}
      onLeave={props.onLeave}
      over={s.over}
      tone={s.over ? 'volt' : 'plain'}
      message={
        s.over ? (
          n === 1 ? (
            `Eindscore ${s.score[0]}.`
          ) : (
            `${players[s.winner!]} wint met ${s.score[s.winner!]}.`
          )
        ) : (
          <>
            {players[p]} gooit drie pijlen op <strong className="target x">{label}</strong>
            <span className="msg__hint">
              {' '}
              · raak +{value}, niets −{value}
              {lastRound ? ' · laatste ronde' : ''}
            </span>
          </>
        )
      }
      moment={moment}
      onMomentDone={clearMoment}
      track={
        <Track
          label={`Dubbels van ${players[shown]}`}
          cols={7}
          cells={Array.from({ length: bobsRounds(config) }, (_, r) => {
            const h = perRound[r];
            const state = h !== undefined ? (h ? 'done' : 'blank') : r === s.round && !s.over && !s.out[shown] ? 'now' : 'todo';
            return { label: r === 20 ? 'B' : String(r + 1), state, note: h ? '•'.repeat(h) : undefined };
          })}
        />
      }
    >
      {!s.over && <p className="pad__ask">Hoeveel pijlen raak op {label}?</p>}
      <Keys
        idle={s.over}
        keys={[0, 1, 2, 3].map((h) => ({
          label: String(h),
          aria: `${h} raak op ${label}`,
          sub: h === 0 ? `−${value}` : `+${h * value}`,
          tone: h === 0 ? ('plain' as const) : undefined,
          onClick: () => enter(h),
        }))}
      />
    </Frame>
  );
}

/* ---------- Shanghai ---------- */

export function ShanghaiScreen(props: { match: ShanghaiMatch; onChange: (m: ShanghaiMatch) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayShanghai(config, n, match.events);
  const over = s.winner !== null;
  const p = s.current;
  const d = useDarts(match, props.onChange);
  const bull = s.target === 25;

  const throwDart = (mult: 0 | 1 | 2 | 3) => {
    if (over) return;
    d.push([{ kind: 'dart', mult }], (next) => {
      const r = replayShanghai(config, n, next);
      if (r.winner === null) return null;
      return r.shanghai !== null
        ? { id: ++momentId, kind: 'gameshot', big: 'Shanghai', sub: `${players[r.winner]} wint op de ${s.target}` }
        : { id: ++momentId, kind: 'gameshot', big: String(r.points[r.winner]), sub: `${players[r.winner]} wint` };
    });
  };

  const t = s.target;
  const keys = bull
    ? [
        { label: 'Mis', onClick: () => throwDart(0), tone: 'plain' as const },
        { label: '25', aria: 'Single bull, 25', onClick: () => throwDart(1) },
        { label: 'Bull', aria: 'Bull, 50', onClick: () => throwDart(2) },
      ]
    : [
        { label: 'Mis', onClick: () => throwDart(0), tone: 'plain' as const },
        { label: String(t), aria: `Enkel ${t}`, sub: 'enkel', onClick: () => throwDart(1) },
        { label: `D${t}`, aria: `Dubbel ${t}`, sub: 'dubbel', onClick: () => throwDart(2) },
        { label: `T${t}`, aria: `Triple ${t}`, sub: 'triple', onClick: () => throwDart(3) },
      ];

  return (
    <Frame
      title={`${MODE_NAME.shanghai} · ${s.bullOff ? 'bull-off' : `${Math.min(s.round, config.rounds)}/${config.rounds}`}`}
      cards={players.map((name, i) => ({
        name,
        value: s.points[i],
        sub: `${s.hits[i]} raak van ${s.darts[i]}`,
        on: i === p && !over,
        won: s.winner === i,
        out: s.bullOff && !s.contenders[i],
      }))}
      canUndo={d.canUndo}
      onUndo={d.undo}
      onLeave={props.onLeave}
      over={over}
      tone={over ? 'volt' : 'plain'}
      message={
        over ? (
          s.shanghai !== null ? (
            `Shanghai! ${players[s.winner!]} wint.`
          ) : (
            `${players[s.winner!]} wint met ${s.points[s.winner!]}.`
          )
        ) : s.bullOff ? (
          <>
            Gelijk. {players[p]} gooit op de <strong className="target x">bull</strong>
          </>
        ) : (
          <>
            {players[p]} gooit op <strong className="target x">{t}</strong>
            <span className="msg__hint"> · enkel, dubbel en triple in één beurt wint direct</span>
          </>
        )
      }
      moment={d.moment}
      onMomentDone={d.clearMoment}
      track={
        <Track
          label="Rondes"
          cols={config.rounds === 7 ? 7 : 10}
          cells={Array.from({ length: config.rounds }, (_, i) => ({
            label: String(i + 1),
            state:
              s.bullOff || i + 1 < s.target ? 'done' : i + 1 === s.target && !over ? 'now' : i + 1 === s.target ? 'done' : 'todo',
          }))}
        />
      }
    >
      <Visit
        darts={s.dartsThisTurn}
        label={(x) =>
          x.mult === 0 ? '–' : bull ? (x.mult >= 2 ? 'Bull' : '25') : x.mult === 1 ? String(t) : `${x.mult === 2 ? 'D' : 'T'}${t}`
        }
        disabled={over}
        onRest={() => d.push(misses(3 - s.dartsThisTurn.length))}
      />
      <Keys keys={keys} idle={over} />
    </Frame>
  );
}

/* ---------- Killer ---------- */

const lives = (k: number) => `${k} ${k === 1 ? 'leven' : 'levens'}`;

export function KillerScreen(props: { match: KillerMatch; onChange: (m: KillerMatch) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayKiller(config, n, match.events);
  const over = s.winner !== null;
  const p = s.current;
  const d = useDarts(match, props.onChange);

  const hit = (target: number) => {
    if (over) return;
    d.push([{ kind: 'dart', mult: 2, target }], (next) => {
      const r = replayKiller(config, n, next);
      if (r.winner !== null)
        return { id: ++momentId, kind: 'gameshot', big: 'Killer', sub: `${players[r.winner]} blijft als laatste over` };
      return !s.out[target] && r.out[target]
        ? { id: ++momentId, kind: 'bust', big: 'Eruit', sub: `${players[target]} ligt eruit` }
        : null;
    });
  };

  const meKiller = s.killer[p];
  const keys = [
    ...players.map((name, i) => ({
      label: `D${config.numbers[i]}`,
      sub: i === p ? (meKiller ? 'jezelf' : 'eigen') : name,
      aria: `Dubbel ${config.numbers[i]}, ${name}${i === p ? ' (jij)' : ''}`,
      disabled: s.out[i],
      tone: i === p && !meKiller ? ('volt' as const) : undefined,
      onClick: () => hit(i),
    })),
    { label: 'Mis', onClick: () => d.push([miss]), tone: 'plain' as const },
  ];

  return (
    <Frame
      title={`${MODE_NAME.killer} · ronde ${s.round}`}
      cards={players.map((name, i) => ({
        name,
        value: `D${config.numbers[i]}`,
        badge: s.out[i] ? 'eruit' : s.killer[i] ? 'killer' : undefined,
        sub: s.out[i] ? undefined : lives(s.lives[i]),
        note: s.out[i] ? undefined : lives(s.lives[i]),
        on: i === p && !over,
        won: s.winner === i,
        out: s.out[i],
      }))}
      canUndo={d.canUndo}
      onUndo={d.undo}
      onLeave={props.onLeave}
      over={over}
      tone={over ? 'volt' : 'plain'}
      message={
        over ? (
          `${players[s.winner!]} blijft als laatste over.`
        ) : meKiller ? (
          <>{players[p]} is killer: gooi op de dubbel van een ander</>
        ) : (
          <>
            {players[p]} moet eerst <strong className="target x">D{config.numbers[p]}</strong> raken
          </>
        )
      }
      moment={d.moment}
      onMomentDone={d.clearMoment}
    >
      <Visit
        darts={s.dartsThisTurn}
        label={(x) => (x.mult === 0 || x.target === undefined ? '–' : `D${config.numbers[x.target]}`)}
        disabled={over}
        onRest={() => d.push(misses(3 - s.dartsThisTurn.length))}
      />
      <Keys keys={keys} idle={over} cols={Math.min(4, keys.length)} />
    </Frame>
  );
}

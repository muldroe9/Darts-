import { useCallback, useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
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
import { checkoutRoute, dartText, isPossibleScore } from '../../game/checkout';
import { fmt2, fmtPct } from '../../game/stats';
import { replayCheckout, replayScoring, scoringAverage } from '../../game/training';
import { MODE_NAME } from '../../store/match';
import type {
  Bobs27Match,
  CheckoutMatch,
  ClockMatch,
  KillerMatch,
  ScoringMatch,
  Settings,
  ShanghaiMatch,
} from '../../store/storage';
import { Close, Undo } from '../components/Icons';
import { Count, LegDots, Moment, OverPad, type MomentData } from '../components/Live';
import { useMic } from '../components/Mic';
import { buzz, useCalm, useWakeLock } from '../device';
import { play } from '../sound';

/* ---------- Shared frame ---------- */

type Card = {
  name: string;
  /** A number counts up when it changes; text (a target such as D7) is shown as is. */
  value: number | string;
  sub?: string;
  badge?: string;
  /** Short text beside the name when the tiles are small (the sub is hidden then). */
  note?: string;
  /** Lives as dots, bigger than text: they are what Killer is about. */
  lives?: { left: number; of: number };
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
  /** Nothing to read: the line takes no room. */
  quiet?: boolean;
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
            className={`prow${c.on ? ' prow--on' : ''}${c.won ? ' prow--won' : ''}${c.out && !props.over ? ' prow--out' : ''}`}
            aria-current={c.on ? 'true' : undefined}
          >
            <span className="prow__who">
              <span className="prow__name">
                <span className="prow__label">{c.name}</span>
              </span>
              {(c.badge || (c.lives && !many)) && (
                <span className="prow__meta">
                  {c.badge && <span className="prow__sets">{c.badge}</span>}
                  {c.lives && !many && <Lives {...c.lives} />}
                </span>
              )}
              {many && c.lives && (
                <span className="prow__last">
                  <Lives {...c.lives} />
                </span>
              )}
              {many && c.note && <span className="prow__last num">{c.note}</span>}
              {!many && c.sub && (
                <span className="prow__sub num">
                  {c.sub.split(' · ').map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </span>
              )}
            </span>
            <span className="prow__rem x num" style={{ '--len': String(c.value).length } as CSSProperties}>
              {typeof c.value === 'number' ? <Count value={c.value} /> : c.value}
            </span>
          </div>
        ))}
      </section>

      <section className={`msg${props.quiet ? ' msg--quiet' : ''}`} aria-live="polite">
        <div className="msg__row">
          <span className={`msg__text ${props.tone === 'volt' ? 'x msg__text--volt' : 'msg__text--plain'}`}>{props.message}</span>
        </div>
      </section>

      {props.track}

      {props.over ? (
        <OverPad onLeave={props.onLeave} onUndo={props.canUndo ? props.onUndo : undefined} />
      ) : (
        <section className="pad" aria-label="Invoer">
          {props.children}
        </section>
      )}

      <Moment m={props.moment} onDone={props.onMomentDone} />
    </main>
  );
}

const Lives = (l: { left: number; of: number }) => (
  <span className="lives">
    <LegDots won={l.left} of={l.of} label="Levens" />
  </span>
);

/** The colour of the card shows whose turn it is; this says it to who listens to the screen. */
const Turn = ({ name }: { name: string }) => <span className="sr-only">{name} aan de beurt. </span>;

/** done: hit (volt); seen: entered, nothing special; blank: missed (struck through). */
type Cell = { label: string; state: 'done' | 'seen' | 'now' | 'blank' | 'todo'; note?: string };

/** The numbers of the game in a strip: done, the one to throw at, still to come. */
function Track(props: { cells: Cell[]; cols: number; label: string; tight?: boolean }) {
  return (
    <ol
      className={`track${props.tight ? ' track--tight' : ''}`}
      aria-label={props.label}
      style={{ gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))` }}
    >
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
function Visit(props: { darts: GameDart[]; label: (d: GameDart, k: number) => string; onRest?: () => void; disabled: boolean }) {
  return (
    <div className={`visit${props.onRest ? '' : ' visit--slots'}`}>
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
      {props.onRest && (
        <button
          type="button"
          className="btn btn--staal press"
          style={{ height: 48, borderRadius: 16, padding: '0 6px', whiteSpace: 'nowrap' }}
          disabled={props.disabled}
          onClick={props.onRest}
        >
          {props.darts.length ? 'Rest mis' : 'Alles mis'}
        </button>
      )}
    </div>
  );
}

function Keys(props: {
  keys: { label: string; aria?: string; onClick: () => void; tone?: 'volt' | 'plain'; disabled?: boolean; sub?: string }[];
  idle: boolean;
  cols?: number;
}) {
  const cols = props.cols ?? props.keys.length;
  return (
    <div
      className={`keys keys--game${props.idle ? ' keys--idle' : ''}`}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      {...(props.idle ? { inert: '' } : {})}
    >
      {props.keys.map((k, i) => (
        <button
          key={k.label + (k.sub ?? '')}
          type="button"
          className={`key press${k.tone === 'volt' ? ' key--ok' : k.tone === 'plain' ? ' key--miss' : ''}${k.sub ? ' key--two' : ''}`}
          aria-label={k.aria ?? k.label}
          disabled={k.disabled}
          onClick={k.onClick}
          // The last key of a row that is not full takes the rest of it.
          style={i === props.keys.length - 1 && (i + 1) % cols ? { gridColumn: `span ${cols - (i % cols)}` } : undefined}
        >
          <span>{k.label}</span>
          {k.sub && <span className="key__sub">{k.sub}</span>}
        </button>
      ))}
    </div>
  );
}

/** Per-dart games share the same handling of events, undo and the closing moment. */
function useDarts<M extends ClockMatch | ShanghaiMatch | KillerMatch>(match: M, onChange: (m: M) => void, thrown: number) {
  const calm = useCalm(match.events.length - thrown);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);
  const push = (events: GameEvent[], win?: (next: GameEvent[]) => MomentData | null) => {
    // The second tap of a double one is not the first dart of the next visit.
    if (!thrown && !calm(350)) return;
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
  const d = useDarts(match, props.onChange, s.dartsThisTurn.length);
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
            match: true,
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
      title={`Rond de klok · ronde ${s.round}`}
      quiet={!over && !closing}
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
            {closing}
            <span className="sr-only">
              {players[p]} gooit op {clockLabel(config, s.target[p])}
            </span>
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
            return { label: i === 20 ? 'Bull' : String(i + 1), state: i < t ? 'done' : i === t ? 'now' : 'todo' };
          })}
        />
      }
    >
      <Visit darts={s.dartsThisTurn} label={(_, k) => turnLabels[k]} disabled={over} />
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

  const calm = useCalm(match.visits.length);
  const enter = (hits: number) => {
    if (s.over || !calm(350)) return;
    const visits = [...match.visits, hits];
    const next = replayBobs27(config, n, visits);
    if (next.over && next.winner !== null) {
      setMoment({
        id: ++momentId,
        kind: 'gameshot',
        // Below zero alone there is no bot to be pleased about it.
        match: !(n === 1 && next.out[0]),
        big: String(next.score[n === 1 ? 0 : next.winner]),
        sub: n === 1 ? (next.out[0] ? 'Onder nul' : 'Eindscore') : `${players[next.winner]} wint`,
        lost: n === 1 && next.out[0],
      });
      buzz([20, 40, 60]);
    } else if (next.out[p] && !s.out[p]) {
      buzz([30, 60, 30]);
      play('bust');
    } else buzz();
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
            <Turn name={players[p]} />
            Gooi op <strong className="target x">{label}</strong>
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
            return { label: r === 20 ? 'Bull' : String(r + 1), state, note: h ? '•'.repeat(h) : undefined };
          })}
        />
      }
    >
      {!s.over && <p className="pad__ask">Hoeveel pijlen raak?</p>}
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
  const d = useDarts(match, props.onChange, s.dartsThisTurn.length);
  const bull = s.target === 25;

  const throwDart = (mult: 0 | 1 | 2 | 3) => {
    if (over) return;
    d.push([{ kind: 'dart', mult }], (next) => {
      const r = replayShanghai(config, n, next);
      if (r.winner === null) return null;
      return r.shanghai !== null
        ? { id: ++momentId, kind: 'gameshot', match: true, big: 'Shanghai', sub: `${players[r.winner]} wint op de ${s.target}` }
        : { id: ++momentId, kind: 'gameshot', match: true, big: String(r.points[r.winner]), sub: `${players[r.winner]} wint` };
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
            <Turn name={players[p]} />
            Gelijk. Gooi op de <strong className="target x">bull</strong>
          </>
        ) : (
          <>
            <Turn name={players[p]} />
            Gooi op <strong className="target x">{t}</strong>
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

export function KillerScreen(props: { match: KillerMatch; onChange: (m: KillerMatch) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayKiller(config, n, match.events);
  const over = s.winner !== null;
  const p = s.current;
  const d = useDarts(match, props.onChange, s.dartsThisTurn.length);

  /** What the last hit did, until the next dart or a few seconds later. */
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = window.setTimeout(() => setNote(null), 2600);
    return () => window.clearTimeout(t);
  }, [note]);

  const hit = (target: number) => {
    if (over) return;
    const after = replayKiller(config, n, [...match.events, { kind: 'dart', mult: 2, target }]);
    if (after.lives[target] < s.lives[target]) setNote(`${players[target]} verliest een leven.`);
    else setNote(after.killer[p] && !s.killer[p] ? `${players[p]} is nu killer.` : null);
    d.push([{ kind: 'dart', mult: 2, target }], (next) => {
      const r = replayKiller(config, n, next);
      if (r.winner !== null)
        return {
          id: ++momentId,
          kind: 'gameshot',
          match: true,
          big: 'Killer',
          sub: `${players[r.winner]} blijft als laatste over`,
        };
      return !s.out[target] && r.out[target] ? { id: ++momentId, kind: 'bust', big: 'Eruit', sub: players[target] } : null;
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
        lives: { left: Math.max(0, s.lives[i]), of: config.lives },
        on: i === p && !over,
        won: s.winner === i,
        out: s.out[i],
      }))}
      canUndo={d.canUndo}
      onUndo={d.undo}
      onLeave={props.onLeave}
      over={over}
      tone={over || note ? 'volt' : 'plain'}
      message={
        over ? (
          `${players[s.winner!]} blijft als laatste over.`
        ) : note ? (
          note
        ) : meKiller ? (
          <>
            <Turn name={players[p]} />
            Gooi op de dubbel van een ander
          </>
        ) : (
          <>
            <Turn name={players[p]} />
            Raak eerst je eigen <strong className="target x">D{config.numbers[p]}</strong>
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

/* ---------- Visit games: 121 and Scoren ---------- */

/** Entries per visit or attempt, with undo and the closing moment. */
function useVisits<M extends CheckoutMatch | ScoringMatch>(match: M, onChange: (m: M) => void) {
  const [moment, setMoment] = useState<MomentData | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);
  const push = (v: number, end?: (next: number[]) => MomentData | null) => {
    const visits = [...match.visits, v];
    const m = end?.(visits) ?? null;
    if (m) {
      setMoment(m);
      buzz([20, 40, 60]);
    } else buzz();
    onChange({ ...match, visits });
  };
  const undo = () => {
    if (!match.visits.length) return;
    setMoment(null);
    buzz();
    onChange({ ...match, visits: match.visits.slice(0, -1) });
  };
  return { moment, clearMoment, push, undo, canUndo: match.visits.length > 0 };
}

/** Which entries belong to one player, in order: players take turns, one entry each per round. */
const entriesOf = (visits: number[], n: number, p: number) => visits.filter((_, k) => k % n === p);

export function CheckoutScreen(props: { match: CheckoutMatch; onChange: (m: CheckoutMatch) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayCheckout(config, n, match.visits);
  const p = s.current;
  const v = useVisits(match, props.onChange);
  const calm = useCalm(match.visits.length);
  const shown = s.over ? (s.winner ?? 0) : p;
  const route = checkoutRoute(s.target[p], 'double', 3);

  const enter = (visit: number) => {
    if (s.over || !calm(350)) return;
    v.push(visit, (next) => {
      const r = replayCheckout(config, n, next);
      if (!r.over || r.winner === null) return null;
      const w = r.winner;
      return {
        id: ++momentId,
        kind: 'gameshot',
        match: true,
        big: `${r.outs[w]}/${r.attempts[w]}`,
        sub: n === 1 ? `uitgegooid · hoogste finish ${r.best[0] || '–'}` : `${players[w]} wint`,
      };
    });
  };

  // The finish of every attempt of the player shown, and whether it went out.
  const tries = entriesOf(match.visits, n, shown);
  const targets: number[] = [];
  {
    let t: number = config.start;
    for (const e of tries) {
      targets.push(t);
      t = e ? Math.min(170, t + 1) : Math.max(config.start, t - 1);
    }
  }

  return (
    <Frame
      title={`${MODE_NAME.checkout} · ${s.over ? 'klaar' : `${s.round + 1}/${config.attempts}`}`}
      cards={players.map((name, i) => ({
        name,
        value: s.target[i],
        sub: `${s.outs[i]}/${s.attempts[i]} uit · hoogste ${s.best[i] || '–'}`,
        note: `${s.outs[i]}/${s.attempts[i]} uit`,
        on: i === p && !s.over,
        won: s.over && s.winner === i && n > 1,
      }))}
      canUndo={v.canUndo}
      onUndo={v.undo}
      onLeave={props.onLeave}
      over={s.over}
      tone={s.over ? 'volt' : 'plain'}
      message={
        s.over ? (
          n === 1 ? (
            `${s.outs[0]} van ${config.attempts} uit, hoogste finish ${s.best[0] || '–'}.`
          ) : (
            `${players[s.winner!]} wint met ${s.outs[s.winner!]} keer uit.`
          )
        ) : (
          <>
            <Turn name={players[p]} />
            {route ? (
              <>
                Uitgooi <strong className="target x">{route.map((d) => dartText(d.label)).join(' ')}</strong>
              </>
            ) : (
              'Niet uit te gooien in één beurt'
            )}
          </>
        )
      }
      moment={v.moment}
      onMomentDone={v.clearMoment}
      track={
        <Track
          label={`Pogingen van ${players[shown]}`}
          cols={5}
          cells={Array.from({ length: config.attempts }, (_, k) => {
            const e = tries[k];
            if (e !== undefined) return { label: String(targets[k]), state: e ? 'done' : 'blank' };
            return k === tries.length && !s.over
              ? { label: String(s.target[shown]), state: 'now' }
              : { label: String(k + 1), state: 'todo' };
          })}
        />
      }
    >
      <Keys
        idle={s.over}
        keys={[
          { label: 'Mis', sub: 'niet uit', aria: 'Niet uitgegooid', onClick: () => enter(0), tone: 'plain' },
          { label: '3', sub: 'pijlen', aria: 'Uit in de eerste beurt', onClick: () => enter(1), tone: 'volt' },
          { label: '6', sub: 'pijlen', aria: 'Uit in de tweede beurt', onClick: () => enter(2), tone: 'volt' },
          { label: '9', sub: 'pijlen', aria: 'Uit in de derde beurt', onClick: () => enter(3), tone: 'volt' },
        ]}
      />
    </Frame>
  );
}

const scoreLayout = (q: number[]) =>
  ['1', '2', '3', q[0], '4', '5', '6', q[1], '7', '8', '9', q[2], '⌫', '0', 'OK', q[3]].map(String);

export function ScoringScreen(props: {
  match: ScoringMatch;
  settings: Settings;
  onChange: (m: ScoringMatch) => void;
  onLeave: () => void;
}) {
  const { match } = props;
  const { config, players } = match;
  const n = players.length;
  const s = replayScoring(config, n, match.visits);
  const p = s.current;
  const v = useVisits(match, props.onChange);
  const calm = useCalm(match.visits.length);
  const [input, setInput] = useState('');
  const [note, setNote] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const quick = new Set(props.settings.quick.map(String));
  const shown = s.over ? (s.winner ?? 0) : p;

  const submit = (score: number): string | null => {
    if (s.over) return null;
    if (!isPossibleScore(score)) {
      setShake((k) => k + 1);
      setNote(`${score} kan niet met drie pijlen.`);
      setInput('');
      return 'Kan niet';
    }
    setNote(null);
    setInput('');
    v.push(score, (next) => {
      const r = replayScoring(config, n, next);
      if (!r.over || r.winner === null) return score === 180 ? { id: ++momentId, kind: '180', big: '180' } : null;
      const w = r.winner;
      return {
        id: ++momentId,
        kind: 'gameshot',
        match: true,
        big: fmt2(scoringAverage(r, w)),
        sub: n === 1 ? `3-darts gemiddelde over ${config.visits} beurten` : `${players[w]} wint`,
      };
    });
    return String(score);
  };

  const press = (k: string) => {
    if (s.over) return;
    if (k === '⌫') return setInput((x) => x.slice(0, -1));
    if (input === '' && ((k === 'OK' && !calm(700)) || (quick.has(k) && !calm(350)))) return;
    if (k === 'OK') return void submit(input === '' ? (mic.named ?? 0) : parseInt(input, 10));
    if (quick.has(k) && input === '') return void submit(parseInt(k, 10));
    if (quick.has(k)) return;
    const next = input === '0' ? k : input + k;
    if (next.length > 3 || parseInt(next, 10) > 180) {
      setShake((x) => x + 1);
      setNote(`${next} kan niet: meer dan 180.`);
      return;
    }
    setNote(null);
    mic.clear();
    setInput(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Enter') press('OK');
      else if (e.key === 'Backspace') press('⌫');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const undo = () => {
    setInput('');
    setNote(null);
    v.undo();
  };

  const mic = useMic({
    deaf: s.over,
    visit: match.visits.length,
    toGo: null,
    onSaid: (h) => {
      if (h.kind === 'score') return calm(700) ? submit(h.score) : null;
      if (h.kind === 'ok') return input !== '' ? submit(parseInt(input, 10)) : null;
      if (h.kind !== 'undo' || !v.canUndo) return null;
      undo();
      return 'Hersteld';
    },
    aloud: props.settings.aloud,
    onProblem: setNote,
  });

  const mine = entriesOf(match.visits, n, shown);
  // Together only the ten visits around this one: the keys keep their place on every phone.
  const from = n > 1 && !s.over ? Math.floor(mine.length / 10) * 10 : 0;

  return (
    <Frame
      quiet={!s.over && !note}
      title={`${MODE_NAME.scoring} · ${s.over ? 'klaar' : `${s.round + 1}/${config.visits}`}`}
      cards={players.map((name, i) => ({
        name,
        value: s.total[i],
        sub: `3-darts gem. ${fmt2(scoringAverage(s, i))} · hoogste ${s.top[i]}`,
        note: `3-darts gem. ${fmt2(scoringAverage(s, i))}`,
        on: i === p && !s.over,
        won: s.over && s.winner === i && n > 1,
      }))}
      canUndo={v.canUndo}
      onUndo={undo}
      onLeave={props.onLeave}
      over={s.over}
      tone={s.over ? 'volt' : 'plain'}
      message={
        s.over ? (
          n === 1 ? (
            `3-darts gemiddelde ${fmt2(scoringAverage(s, 0))}, hoogste beurt ${s.top[0]}.`
          ) : (
            `${players[s.winner!]} wint met ${s.total[s.winner!]}.`
          )
        ) : note ? (
          note
        ) : (
          <Turn name={players[p]} />
        )
      }
      moment={v.moment}
      onMomentDone={v.clearMoment}
      track={
        <Track
          label={`Beurten van ${players[shown]}`}
          cols={10}
          tight
          cells={Array.from({ length: Math.min(config.visits - from, n > 1 && !s.over ? 10 : 20) }, (_, i) => {
            const k = from + i;
            const x = mine[k];
            if (x !== undefined) return { label: String(x), state: x >= 100 ? 'done' : 'seen' };
            return { label: String(k + 1), state: k === mine.length && !s.over ? 'now' : 'todo' };
          })}
        />
      }
    >
      <div className={`entry${shake ? ' shake' : ''}`} key={shake}>
        {mic.key}
        <span className="entry__label">{mic.label ?? `${players[p]} gooit`}</span>
        <span
          className={`entry__value x num${input === '' && mic.hearing === null ? ' entry__value--empty' : ''}`}
          aria-live="polite"
        >
          {input || (mic.hearing ?? 0)}
        </span>
      </div>
      <div className="keys">
        {scoreLayout(props.settings.quick).map((k, ki) => {
          const isQuick = quick.has(k) && ki % 4 === 3;
          const cls = k === 'OK' ? 'key--ok' : k === '⌫' ? 'key--plain' : isQuick ? 'key--quick' : '';
          return (
            <button
              key={`${k}-${ki}`}
              type="button"
              className={`key press ${cls}${isQuick && input !== '' ? ' key--muted' : ''}`}
              aria-label={
                k === 'OK'
                  ? input
                    ? `${input} invoeren`
                    : 'Geen score invoeren'
                  : k === '⌫'
                    ? 'Wissen'
                    : isQuick
                      ? `${k} invoeren`
                      : k
              }
              onClick={() => press(k)}
            >
              {k}
            </button>
          );
        })}
      </div>
      {mic.sheet}
    </Frame>
  );
}

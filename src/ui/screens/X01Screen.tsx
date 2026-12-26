import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { type Hit } from '../../game/board';
import { botX01Turn, persona } from '../../game/bot';
import {
  checkoutRoute,
  dartText,
  doubleChances,
  doubleChancesIn,
  routeAfter,
  type Dart,
  type RoutePlan,
} from '../../game/checkout';
import { fmt2, x01Stats } from '../../game/stats';
import { checkTurn, editTurn, onFinish, replayX01, type X01Turn } from '../../game/x01';
import { legRecord, type Bests } from '../../store/records';
import { botAt, botForm, isBot } from '../../store/match';
import type { Settings, X01Match } from '../../store/storage';
import { Segmented, Sheet } from '../components/Controls';
import { DartPicker } from '../components/DartPicker';
import { Close, List, Undo } from '../components/Icons';
import { Count, LegDots, Moment, OverPad, type MomentData, momentTime } from '../components/Live';
import { useMic } from '../components/Mic';
import { buzz, useCalm, useWakeLock } from '../device';
import { play } from '../sound';

/** A line under the scores. `undo` adds a button to take the visit back, `short` makes it leave sooner. */
type Msg = {
  text: string;
  tone: 'bust' | 'volt' | 'plain';
  undo?: boolean;
  short?: boolean;
  /** Taking it back takes the visit of the player before the bot too. */ bot?: boolean;
} | null;

/** The keypad: digits on the left, the player's four score keys down the right. */
const layout = (q: string[]) => ['1', '2', '3', q[0], '4', '5', '6', q[1], '7', '8', '9', q[2], '⌫', '0', 'OK', q[3]];

/**
 * A question after a visit. A finish asks darts used and darts at the double together on one sheet, with the
 * likeliest answers picked; a visit that missed a finish asks only the darts at the double, one tap.
 */
type Ask = {
  score: number;
  darts: number;
  finish: boolean;
  min: number;
  most: number;
  before: number;
  bust?: boolean;
  /** For a finish: darts at the double picked so far. */
  dbl?: number;
  /** The darts used were said, so a number said next is about the double. */
  known?: boolean;
};

const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

/** Darts at the double that fit a visit: for a finish at least the winning dart. */
function dblOptions(a: Ask): number[] {
  return a.finish ? range(1, Math.min(a.most, a.darts - (a.min - 1))) : range(0, a.most);
}

let momentId = 0;

export function X01Screen(props: {
  match: X01Match;
  /** The owner's records so far, to celebrate a new one; null when there is nothing to beat. */
  bests: Bests | null;
  settings: Settings;
  onChange: (m: X01Match) => void;
  onLeave: () => void;
  /** Where leaving goes to once the match is over. */
  after?: string;
}) {
  const { match, settings } = props;
  const quickKeys = settings.quick.map(String);
  const QUICK = new Set(quickKeys);
  const LAYOUT = layout(quickKeys);
  const fast = settings.botPace === 'quick';
  const { config, players } = match;
  const state = replayX01(config, players.length, match.turns);
  const over = state.winner !== null;
  const p = state.current;
  const remaining = state.remaining[p];
  const sets = config.setsToWin > 1;

  const [input, setInput] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const [shake, setShake] = useState(0);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [visits, setVisits] = useState(false);
  const [editing, setEditing] = useState<{ index: number; value: string; error?: string } | null>(null);
  const [botHits, setBotHits] = useState<Hit[]>([]);
  const [moment, setMoment] = useState<MomentData | null>(null);
  /** A first dart the player set on the checkout route, for the visit it was set in. */
  const [first, setFirst] = useState<{ at: number; dart: Dart } | null>(null);
  const [picking, setPicking] = useState(false);
  const [bustRow, setBustRow] = useState<{ player: number; id: number } | null>(null);
  const clearMoment = useCallback(() => setMoment(null), []);
  const calm = useCalm(match.turns.length);
  const asked = useCalm(ask !== null);

  const bot = botAt(match, p);
  const botTurn = !over && bot !== null;

  useWakeLock(!over);

  // The bust shake plays once.
  useEffect(() => {
    if (!bustRow) return;
    const t = window.setTimeout(() => setBustRow(null), 520);
    return () => window.clearTimeout(t);
  }, [bustRow]);

  // Clear typing when the player changes (after undo, for instance).
  const standings = useRef<HTMLElement>(null);
  useEffect(() => {
    setInput('');
    // With many players the list can scroll: keep whoever is at the board in view.
    standings.current?.querySelector('.prow--on')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [p, state.leg]);

  // A message stays a few seconds, then the checkout route comes back.
  useEffect(() => {
    if (!msg || over) return;
    const t = window.setTimeout(() => setMsg(null), msg.short ? 2400 : 3200);
    return () => window.clearTimeout(t);
  }, [msg, over]);

  const enter = (score: number, darts: number, bust = false, dbl?: number) => {
    const before = replayX01(config, players.length, match.turns);
    const turn: X01Turn = { player: before.current, score, darts };
    if (bust) turn.bust = true;
    if (dbl !== undefined) turn.dbl = dbl;
    const turns = [...match.turns, turn];
    const after = replayX01(config, players.length, turns);
    const r = after.history[after.history.length - 1];
    const name = players[r.player];
    setInput('');
    if (r.bust) {
      setMsg({ text: `Bust. Terug naar ${r.before}.`, tone: 'bust', undo: true, bot: isBot(match, r.player) });
      setBustRow({ player: r.player, id: ++momentId });
      buzz([30, 60, 30]);
      play('bust');
    } else if (r.checkout) {
      const what = after.winner !== null ? 'de wedstrijd' : sets && after.set > before.set ? 'de set' : 'de leg';
      setMsg({ text: `Game shot, en ${what} voor ${name}.`, tone: 'volt' });
      const who = botAt(match, r.player);
      const said = who === null ? undefined : persona(who).onWin;
      const quote = after.winner !== null && said ? ` · “${said}”` : '';
      const mine = after.history.filter((t) => t.player === r.player);
      const won = mine
        .filter((t) => t.checkout)
        .map((t) => ({ finish: t.before, darts: mine.filter((x) => x.leg === t.leg).reduce((n, x) => n + x.darts, 0) }));
      const record = legRecord(props.bests, r.player, won);
      setMoment(
        record
          ? { id: ++momentId, kind: 'record', big: 'Nieuw record', sub: record }
          : {
              id: ++momentId,
              kind: 'gameshot',
              big: 'Game shot',
              sub: `${r.before} uit · ${what} voor ${name}${quote}`,
              match: after.winner !== null,
              lost: who !== null,
            },
      );
      buzz([20, 40, 60]);
    } else if (!before.opened[r.player] && score === 0) {
      setMsg({ text: `${name} moet nog dubbel in.`, tone: 'plain' });
      buzz();
    } else {
      // Show what went in, so a typo is seen at once and taken back with one tap.
      setMsg({ text: `${name}: ${r.scored}`, tone: 'plain', undo: true, short: true, bot: isBot(match, r.player) });
      if (r.scored === 180) {
        const who = botAt(match, r.player);
        const said = who === null ? undefined : persona(who).on180;
        setMoment({ id: ++momentId, kind: '180', big: '180', sub: said ? `${name}: “${said}”` : name });
      }
      buzz();
    }
    props.onChange({ ...match, turns });
  };

  // The bot throws its visit dart by dart, then enters it like a person would.
  useEffect(() => {
    if (!botTurn || bot === null) return;
    const visit = botX01Turn(match.id, bot, p, config, state, botForm(match, p));
    const last = state.history[state.history.length - 1];
    const newLeg = !last || last.leg !== state.leg;
    const wait = Math.max(newLeg && state.history.length ? (fast ? 1200 : 2200) : fast ? 350 : 900, momentTime(moment));
    const step = (fast ? 300 : 650) * (persona(bot).style?.tempo ?? 1);
    const timers = visit.hits.map((_, i) => window.setTimeout(() => setBotHits(visit.hits.slice(0, i + 1)), wait + i * step));
    timers.push(
      window.setTimeout(
        () => {
          setBotHits([]);
          enter(visit.score, visit.darts, visit.bust, visit.dbl);
        },
        wait + visit.hits.length * step + (fast ? 250 : 550),
      ),
    );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      setBotHits([]);
    };
    // Re-run only when the board moves on.
  }, [match.turns.length, botTurn]);

  /** The answer for a visit where no dart can have gone at a finishing double (none at all for single out). */
  const noDouble = config.outRule === 'single' ? undefined : 0;

  /** `said` is how many darts were named, when the visit was said dart by dart. Gives back what to read out. */
  const submit = (score: number, said: number | null = null): string | null => {
    if (over || botTurn) return null;
    const c = checkTurn(config, state, score);
    if (!c.ok) {
      setMsg({ text: c.reason, tone: 'plain' });
      setShake((n) => n + 1);
      setInput('');
      buzz([40, 40, 40]);
      return 'Kan niet';
    }
    // A typed bust is a bust like the Bust key: asked about the double the same way.
    if (c.bust) {
      bustWith(score);
      return 'Bust';
    }
    // Darts at the double are only asked when the score thrown can have left a finish on.
    const most = state.opened[p] ? doubleChancesIn(remaining, score, 3, config.outRule, c.finishes) : 0;
    const base = { score, darts: 3, most, before: remaining };
    if (c.finishes) {
      askFinish({
        ...base,
        finish: true,
        min: c.minDarts,
        darts: Math.max(c.minDarts, said ?? 0),
        known: said !== null && said > 1,
      });
    } else if (most > 0) {
      setAsk({ ...base, finish: false, min: 0 });
    } else {
      // Saying 0 out loud: a visit without the answer would count as one dart at the double.
      enter(score, 3, false, noDouble);
    }
    return String(score);
  };

  /** The finish with `darts` darts used: what can have gone at the double then. */
  const finishWith = (a: Ask, darts: number): Ask => {
    const most = a.most && doubleChancesIn(a.before, a.score, darts, config.outRule, true);
    const next: Ask = { ...a, darts, most };
    const opts = dblOptions(next);
    return { ...next, dbl: Math.min(Math.max(a.dbl ?? 1, opts[0] ?? 1), opts[opts.length - 1] ?? 1) };
  };

  /** A finish: one sheet for both questions, or none when there is nothing to choose. */
  const askFinish = (a: Ask) => {
    const first = finishWith(a, a.darts);
    const choices = range(a.min, 3).length > 1 || (first.most > 0 && dblOptions(first).length > 1);
    if (!choices) {
      setAsk(null);
      enter(a.score, first.darts, false, first.most > 0 ? (first.dbl ?? 1) : undefined);
      return;
    }
    setAsk(first);
  };

  const saveFinish = (a: Ask) => {
    if (!a.finish) return;
    setAsk(null);
    enter(a.score, a.darts, false, a.most > 0 ? (a.dbl ?? 1) : undefined);
  };

  const answer = (n: number) => {
    if (!ask || ask.finish) return;
    setAsk(null);
    enter(ask.score, ask.darts, ask.bust === true, n);
  };

  /** One tap for a bust: no score to work out. Asks about the double when a finish was on. */
  const canBust = !over && !botTurn && state.opened[p] && remaining <= 180;
  const bust = () => {
    if (!canBust) return;
    bustWith(0);
  };
  function bustWith(score: number) {
    setInput('');
    const most = state.opened[p] ? doubleChances(remaining, config.outRule) : 0;
    if (most > 0) setAsk({ score, darts: 3, finish: false, min: 0, most, before: remaining, bust: true });
    else enter(score, 3, true, noDouble);
  }

  const press = (k: string) => {
    if (over || botTurn) return;
    if (k === '⌫') {
      setInput((s) => s.slice(0, -1));
      return;
    }
    // The second tap of a double one is not the score of the next player.
    if (input === '' && ((k === 'OK' && !calm(700)) || (QUICK.has(k) && !calm(350)))) return;
    if (k === 'OK') {
      submit(input === '' ? (mic.named ?? 0) : parseInt(input, 10));
      return;
    }
    if (QUICK.has(k)) {
      if (input === '') submit(parseInt(k, 10));
      return;
    }
    // A lone 0 means "no score"; a digit after it replaces it.
    const next = input === '0' ? k : input + k;
    if (next === input || next.length > 3 || parseInt(next, 10) > 180) {
      setShake((n) => n + 1);
      if (parseInt(next, 10) > 180) setMsg({ text: `${next} kan niet: meer dan 180.`, tone: 'plain', short: true });
      return;
    }
    setMsg(null);
    mic.clear();
    setInput(next);
  };

  // Hardware keyboards: digits, Enter, Backspace, and U for undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || visits || editing) return;
      if (ask) {
        const n = Number(e.key);
        if (ask.finish) {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (asked(350)) saveFinish(ask);
          }
        } else if (/^[0-3]$/.test(e.key) && dblOptions(ask).includes(n)) {
          e.preventDefault();
          answer(n);
        }
        return;
      }
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Enter') press('OK');
      else if (e.key === 'Backspace') press('⌫');
      else if (e.key === 'u' || e.key === 'U') undo();
      else if (e.key === 'b' || e.key === 'B') bust();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Undo goes back to the last visit a person threw: bot visits after it go too.
  const canUndo = match.turns.some((t) => !isBot(match, t.player));
  const undo = () => {
    if (!canUndo) return;
    let turns = match.turns;
    let last = turns[turns.length - 1];
    while (turns.length) {
      last = turns[turns.length - 1];
      turns = turns.slice(0, -1);
      if (!isBot(match, last.player)) break;
    }
    setInput('');
    setMoment(null);
    setMsg({ text: `Beurt van ${players[last.player]} teruggedraaid.`, tone: 'plain' });
    buzz();
    props.onChange({ ...match, turns });
  };

  /** What was said does what the keys do, at once; an answer to a question closes it. */
  const said = (h: Parameters<Parameters<typeof useMic>[0]['onSaid']>[0]): string | null => {
    if (over || botTurn) return null;
    if (ask) {
      if (h.kind === 'ok' && ask.finish) saveFinish(ask);
      if (h.kind !== 'score' || h.darts !== null) return null;
      if (!ask.finish) {
        if (dblOptions(ask).includes(h.score)) answer(h.score);
      } else if (!ask.known && range(ask.min, 3).length > 1) {
        // First the darts used, then those at the double when that is still open.
        if (!range(ask.min, 3).includes(h.score)) return null;
        const next = { ...finishWith(ask, h.score), known: true };
        if (next.most > 0 && dblOptions(next).length > 1) setAsk(next);
        else saveFinish(next);
      } else if (dblOptions(ask).includes(h.score)) saveFinish({ ...ask, dbl: h.score });
      return null;
    }
    if (h.kind === 'score') return calm(700) ? submit(h.score, h.darts) : null;
    if (h.kind === 'ok') return input !== '' ? submit(parseInt(input, 10)) : null;
    if (h.kind === 'bust') {
      if (!canBust) return null;
      bust();
      return 'Bust';
    }
    if (!canUndo) return null;
    undo();
    return 'Hersteld';
  };
  const mic = useMic({
    deaf: over || botTurn || visits || editing !== null || picking,
    visit: match.turns.length,
    toGo: state.opened[p] && !ask ? remaining : null,
    onSaid: said,
    aloud: settings.aloud,
    onProblem: (text) => setMsg({ text, tone: 'plain', short: true }),
  });

  const route = !over && state.opened[p] && onFinish(config, remaining) ? checkoutRoute(remaining, config.outRule) : null;
  const ownFirst = first && first.at === match.turns.length ? first.dart : null;
  const plan: RoutePlan | null = route
    ? ownFirst
      ? routeAfter(remaining, config.outRule, ownFirst)
      : { darts: route, outcome: 'out' }
    : null;
  const canPick = plan !== null && !botTurn;
  const typed = input === '' ? null : parseInt(input, 10);
  const botTotal = botHits.reduce((n, h) => n + h.value, 0);

  const head = sets ? `Set ${state.set} · Leg ${state.legInSet}` : `Leg ${state.leg + 1}`;
  const many = players.length > 2;

  // The visits of the leg at the board, with their place in the match so they can be edited.
  const legTurns = state.history.map((t, i) => ({ t, i })).filter((x) => x.t.leg === state.leg);
  const rounds = legTurns.reduce((n, x) => Math.max(n, x.t.visit + 1), 0);

  const closeAsk = useCallback(() => setAsk(null), []);
  const closeVisits = useCallback(() => setVisits(false), []);
  const closeEdit = useCallback(() => setEditing(null), []);

  const saveEdit = () => {
    if (!editing) return;
    const score = editing.value === '' ? NaN : parseInt(editing.value, 10);
    if (Number.isNaN(score)) {
      setEditing({ ...editing, error: 'Vul een score in.' });
      return;
    }
    const res = editTurn(config, players.length, match.turns, editing.index, score);
    if (!res.ok) {
      setEditing({ ...editing, error: res.reason });
      buzz([40, 40, 40]);
      return;
    }
    setEditing(null);
    setMsg({ text: 'Beurt aangepast.', tone: 'plain' });
    buzz();
    props.onChange({ ...match, turns: res.turns });
  };

  const quiet = state.opened[p] && !(remaining <= 170 && config.outRule === 'double');

  return (
    <main className="screen screen--fixed">
      <header className="topbar topbar--wide">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onLeave}>
          <Close />
        </button>
        <span className="topbar__title x num">{sets ? head : `${head} · ${config.start}`}</span>
        <span className="topbar__end">
          <button type="button" className="round-btn press" aria-label="Beurten van deze leg" onClick={() => setVisits(true)}>
            <List />
          </button>
          <button
            type="button"
            className="round-btn press"
            aria-label="Laatste beurt terugdraaien"
            disabled={!canUndo}
            onClick={undo}
          >
            <Undo />
          </button>
        </span>
      </header>

      <section ref={standings} aria-label="Stand" className={`standings${many ? ' standings--many' : ''}`}>
        {players.map((name, i) => {
          const on = i === p && !over;
          const st = x01Stats(state.history, i, config.outRule);
          const mine = state.history.filter((t) => t.player === i && t.leg === state.leg);
          const last = mine[mine.length - 1];
          const busted = bustRow?.player === i;
          return (
            <div
              key={i}
              className={`prow${on ? ' prow--on' : ''}${over && state.winner === i ? ' prow--won' : ''}${busted ? ' prow--bust' : ''}`}
              aria-current={on ? 'true' : undefined}
            >
              <span className="prow__who">
                <span className={`prow__name${name.length > 12 ? ' prow__name--long' : ''}`}>
                  <span className="prow__label">{name}</span>
                </span>
                <span className="prow__meta">
                  {isBot(match, i) && <span className="prow__tag">bot</span>}
                  {sets && <span className="prow__sets num">S{state.sets[i]}</span>}
                  <LegDots won={state.legs[i]} of={config.legsToWin} label="Legs" />
                </span>
                {many && last && (
                  <span className="prow__last num" aria-label={`laatste ${last.bust ? 'bust' : last.scored}`}>
                    {last.bust ? 'bust' : last.scored}
                  </span>
                )}
                {!many && (
                  <span className="prow__sub num">
                    <span>{st.darts ? `3-darts gem. ${fmt2(st.average)}` : '3-darts gem. –'}</span>
                    {last && <span>laatste {last.bust ? 'bust' : last.scored}</span>}
                  </span>
                )}
              </span>
              <span
                className="prow__rem x num"
                style={{ '--len': String(state.remaining[i]).length } as CSSProperties}
                aria-label={`${name}: nog ${state.remaining[i]}`}
              >
                <Count value={state.remaining[i]} />
              </span>
            </div>
          );
        })}
      </section>

      <section className="msg" aria-live="polite">
        {(msg && !(msg.undo && plan)) || over ? (
          <div className="msg__row">
            <span className={`msg__text x msg__text--${msg?.tone ?? 'volt'}`}>
              {msg?.text ?? `${players[state.winner!]} wint de wedstrijd.`}
            </span>
            {!over && msg?.undo && canUndo && (
              <button type="button" className="msg__undo press" onClick={undo}>
                <Undo size={16} /> {msg.bot ? 'Herstel jouw beurt' : 'Herstel'}
              </button>
            )}
          </div>
        ) : plan ? (
          <div className="route" aria-label={`Uitgooi: ${plan.darts.map((d) => d.label).join(' ')}`}>
            <span className={`label${plan.outcome === 'bust' ? ' route__bust' : ''}`}>
              {plan.outcome === 'bust' ? 'Bust' : plan.outcome === 'none' ? 'Niet uit' : 'Uitgooi'}
            </span>
            {[0, 1, 2].map((i) => {
              const d = plan.darts[i];
              const last = plan.outcome === 'out' && i === plan.darts.length - 1;
              const cls = !d ? 'slot--empty' : last ? 'slot--finish' : '';
              if (i === 0 && canPick)
                return (
                  <button
                    key={i}
                    type="button"
                    className={`slot slot--pick x press ${cls}${ownFirst ? ' slot--set' : ''}`}
                    aria-label={`Eerste pijl: ${d.label}. Aanpassen`}
                    onClick={() => setPicking(true)}
                  >
                    {dartText(d.label)}
                  </button>
                );
              return (
                <span key={i} className={`slot x ${cls}`} aria-hidden>
                  {d ? dartText(d.label) : ''}
                </span>
              );
            })}
          </div>
        ) : (
          // Whose turn it is shows in the colour of the row: only a screen reader still needs it said.
          <span className={quiet ? 'sr-only' : 'msg__text msg__text--plain'}>
            {!state.opened[p]
              ? 'Eerst een dubbel.'
              : quiet
                ? `${players[p]} aan de beurt.`
                : `${remaining} is niet uit te gooien in één beurt.`}
          </span>
        )}
      </section>

      {over ? (
        <OverPad label={props.after} onLeave={props.onLeave} onUndo={canUndo ? undo : undefined} />
      ) : (
        <section className="pad" aria-label="Score invoeren">
          {botTurn ? (
            <div className="entry entry--bot" aria-live="polite">
              <span className="entry__label">{players[p]} gooit</span>
              <span className="entry__darts">
                {[0, 1, 2].map((i) => (
                  <span key={i} className={`dart x${botHits[i] ? ' dart--in' : ''}`}>
                    {botHits[i] ? dartText(botHits[i].label) : ''}
                  </span>
                ))}
              </span>
              <span className={`entry__value x num${botHits.length ? '' : ' entry__value--empty'}`}>{botTotal}</span>
            </div>
          ) : (
            <div className={`entry${shake ? ' shake' : ''}`} key={shake}>
              {mic.key}
              <span className="entry__label">{mic.label ?? `${players[p]} gooit`}</span>
              {canBust && (
                <button type="button" className="entry__bust press" onClick={bust}>
                  Bust
                </button>
              )}
              <span
                className={`entry__value x num${typed === null && mic.hearing === null ? ' entry__value--empty' : ''}`}
                aria-live="polite"
              >
                {typed ?? mic.hearing ?? 0}
              </span>
            </div>
          )}
          <div className={`keys${botTurn ? ' keys--idle' : ''}`} {...(botTurn ? { inert: '' } : {})}>
            {LAYOUT.map((k, ki) => {
              const quick = QUICK.has(k);
              const cls = k === 'OK' ? 'key--ok' : k === '⌫' ? 'key--plain' : quick ? 'key--quick' : '';
              const aria =
                k === 'OK'
                  ? input || mic.named !== null
                    ? `${input || mic.named} invoeren`
                    : 'Geen score invoeren'
                  : k === '⌫'
                    ? 'Wissen'
                    : quick
                      ? `${k} invoeren`
                      : k;
              return (
                <button
                  key={`${k}-${ki}`}
                  type="button"
                  className={`key press ${cls}${quick && input !== '' ? ' key--muted' : ''}`}
                  aria-label={aria}
                  onClick={() => press(k)}
                >
                  {k}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <Moment m={moment} onDone={clearMoment} />
      {mic.sheet}

      {picking && (
        <DartPicker
          initial={plan?.darts[0]}
          title="Eerste pijl"
          text="De rest van de uitgooi past zich aan."
          onPick={(dart) => {
            setFirst({ at: match.turns.length, dart });
            setPicking(false);
            buzz();
          }}
          onReset={
            ownFirst
              ? () => {
                  setFirst(null);
                  setPicking(false);
                }
              : undefined
          }
          onClose={() => setPicking(false)}
        />
      )}
      {ask && ask.finish && (
        <Sheet title={`${ask.score} uit`} onClose={closeAsk}>
          {range(ask.min, 3).length > 1 && (
            <div className="ask-row">
              <span className="label">Pijlen gebruikt</span>
              <Segmented
                label="Pijlen gebruikt"
                display
                value={ask.darts}
                options={range(ask.min, 3).map((n) => ({ value: n, label: String(n) }))}
                onChange={(n) => setAsk(finishWith(ask, n))}
              />
            </div>
          )}
          {ask.most > 0 && dblOptions(ask).length > 1 && (
            <div className="ask-row">
              <span className="label">Pijlen op de dubbel</span>
              <Segmented
                label="Pijlen op de dubbel"
                display
                value={ask.dbl ?? 1}
                options={dblOptions(ask).map((n) => ({ value: n, label: String(n) }))}
                onChange={(n) => setAsk({ ...ask, dbl: n })}
              />
            </div>
          )}
          <button type="button" className="btn btn--volt press" onClick={() => saveFinish(ask)}>
            Opslaan
          </button>
        </Sheet>
      )}
      {ask && !ask.finish && (
        <Sheet
          title={ask.bust ? 'Bust. Pijlen op de dubbel?' : 'Pijlen op de dubbel?'}
          text={`Je stond op ${ask.before}.`}
          onClose={closeAsk}
        >
          <div className="sheet__choices">
            {dblOptions(ask).map((n) => (
              <button key={n} type="button" className="btn btn--staal press" onClick={() => answer(n)}>
                {n}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {visits && !editing && (
        <Sheet
          title={`Beurten · ${head}`}
          text={legTurns.length ? 'Tik op een beurt om hem aan te passen.' : 'Nog geen beurten in deze leg.'}
          onClose={closeVisits}
        >
          {legTurns.length > 0 && (
            <div className="visits" style={{ gridTemplateColumns: `28px repeat(${players.length}, minmax(0, 1fr))` }}>
              <span />
              {players.map((name, i) => (
                <span key={i} className="visits__head">
                  {name}
                </span>
              ))}
              {range(0, rounds - 1).map((r) => [
                <span key={`r${r}`} className="visits__round num">
                  {r + 1}
                </span>,
                ...players.map((_, pi) => {
                  const v = legTurns.find((x) => x.t.player === pi && x.t.visit === r);
                  if (!v) return <span key={`${r}-${pi}`} />;
                  const human = !isBot(match, pi);
                  const value = v.t.bust ? 'bust' : v.t.scored;
                  const cls = `visits__cell${v.t.bust ? ' visits__cell--bust' : ''}${v.t.checkout ? ' visits__cell--out' : ''}`;
                  const body = (
                    <>
                      <span className="visits__score x num">{value}</span>
                      <span className="visits__left num">{v.t.after}</span>
                    </>
                  );
                  return human && !over ? (
                    <button
                      key={`${r}-${pi}`}
                      type="button"
                      className={`${cls} press`}
                      aria-label={`${players[pi]}, beurt ${r + 1}: ${value}. Aanpassen`}
                      onClick={() => setEditing({ index: v.i, value: String(v.t.entered) })}
                    >
                      {body}
                    </button>
                  ) : (
                    <span key={`${r}-${pi}`} className={cls}>
                      {body}
                    </span>
                  );
                }),
              ])}
            </div>
          )}
          <button type="button" className="btn btn--staal press" onClick={closeVisits}>
            Sluiten
          </button>
        </Sheet>
      )}

      {editing && (
        <Sheet
          title={`Beurt ${state.history[editing.index].visit + 1} van ${players[state.history[editing.index].player]}`}
          text={`Ingevoerd: ${state.history[editing.index].entered}. Wat had het moeten zijn?`}
          onClose={closeEdit}
        >
          <form
            className="edit"
            onSubmit={(e) => {
              e.preventDefault();
              saveEdit();
            }}
          >
            <input
              className="text-input x num edit__input"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={3}
              aria-label="Nieuwe score"
              value={editing.value}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setEditing({ ...editing, value: e.target.value.replace(/\D/g, ''), error: undefined })}
            />
            {editing.error && (
              <p className="edit__error" role="alert">
                {editing.error}
              </p>
            )}
            <div className="sheet__choices sheet__choices--two">
              <button type="button" className="btn btn--staal press" onClick={closeEdit}>
                Annuleren
              </button>
              <button type="submit" className="btn btn--volt press">
                Opslaan
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </main>
  );
}

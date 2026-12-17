import { useEffect, useState } from 'react';
import type { Hit } from '../../game/board';
import { botX01Visit, sigmaFor } from '../../game/bot';
import { checkoutRoute } from '../../game/checkout';
import { fmt2, x01Stats } from '../../game/stats';
import { checkTurn, onFinish, replayX01 } from '../../game/x01';
import { botLevel, isBot } from '../../store/match';
import type { X01Match } from '../../store/storage';
import { Sheet } from '../components/Controls';
import { Close, Undo } from '../components/Icons';
import { buzz, useWakeLock } from '../device';

type Msg = { text: string; tone: 'bust' | 'volt' | 'plain' } | null;

const LAYOUT = ['1', '2', '3', '180', '4', '5', '6', '140', '7', '8', '9', '100', '⌫', '0', 'OK', '60'];
const QUICK = new Set(['180', '140', '100', '60']);

export function X01Screen(props: { match: X01Match; onChange: (m: X01Match) => void; onLeave: () => void }) {
  const { match } = props;
  const { config, players } = match;
  const state = replayX01(config, players.length, match.turns);
  const over = state.winner !== null;
  const p = state.current;
  const remaining = state.remaining[p];

  const [input, setInput] = useState('');
  const [msg, setMsg] = useState<Msg>(null);
  const [shake, setShake] = useState(0);
  const [askDarts, setAskDarts] = useState<{ score: number; min: number } | null>(null);
  const [botHits, setBotHits] = useState<Hit[]>([]);

  const level = botLevel(match, p);
  const botTurn = !over && level !== null;

  useWakeLock(!over);

  // Clear typing when the player changes (after undo, for instance).
  useEffect(() => {
    setInput('');
  }, [p, state.leg]);

  // A message stays a few seconds, then the checkout route comes back.
  useEffect(() => {
    if (!msg || over) return;
    const t = window.setTimeout(() => setMsg(null), 3200);
    return () => window.clearTimeout(t);
  }, [msg, over]);

  const enter = (score: number, darts: number, bust = false) => {
    const before = replayX01(config, players.length, match.turns);
    const turns = [...match.turns, bust ? { player: before.current, score, darts, bust } : { player: before.current, score, darts }];
    const after = replayX01(config, players.length, turns);
    const r = after.history[after.history.length - 1];
    const name = players[r.player];
    setInput('');
    if (r.bust) {
      setMsg({ text: `Bust. Terug naar ${r.before}.`, tone: 'bust' });
      buzz([30, 60, 30]);
    } else if (r.checkout) {
      const what =
        after.winner !== null ? 'de wedstrijd' : config.setsToWin > 1 && after.set > before.set ? 'de set' : 'de leg';
      setMsg({ text: `Game shot, en ${what} voor ${name}.`, tone: 'volt' });
      buzz([20, 40, 60]);
    } else if (!before.opened[r.player] && score === 0) {
      setMsg({ text: `${name} moet nog dubbel in.`, tone: 'plain' });
      buzz();
    } else {
      setMsg(null);
      buzz();
    }
    props.onChange({ ...match, turns });
  };

  // The bot throws its visit dart by dart, then enters it like a person would.
  useEffect(() => {
    if (!botTurn || level === null) return;
    const visit = botX01Visit(remaining, state.opened[p], config, sigmaFor(level));
    const last = state.history[state.history.length - 1];
    const newLeg = !last || last.leg !== state.leg;
    const wait = newLeg && state.history.length ? 1800 : 900;
    const step = 650;
    const timers = visit.hits.map((_, i) => window.setTimeout(() => setBotHits(visit.hits.slice(0, i + 1)), wait + i * step));
    timers.push(
      window.setTimeout(() => {
        setBotHits([]);
        enter(visit.score, visit.darts, visit.bust);
      }, wait + visit.hits.length * step + 500),
    );
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      setBotHits([]);
    };
    // Re-run only when the board moves on.
  }, [match.turns.length, botTurn]);

  const submit = (score: number) => {
    if (over || botTurn) return;
    const c = checkTurn(config, state, score);
    if (!c.ok) {
      setMsg({ text: c.reason, tone: 'plain' });
      setShake((n) => n + 1);
      buzz([40, 40, 40]);
      return;
    }
    if (c.finishes && c.minDarts < 3) {
      setAskDarts({ score, min: c.minDarts });
      return;
    }
    enter(score, 3);
  };

  const press = (k: string) => {
    if (over || botTurn) return;
    if (k === '⌫') {
      setInput((s) => s.slice(0, -1));
      return;
    }
    if (k === 'OK') {
      submit(input === '' ? 0 : parseInt(input, 10));
      return;
    }
    if (QUICK.has(k) && input === '') {
      submit(parseInt(k, 10));
      return;
    }
    if (QUICK.has(k)) return;
    const next = input + k;
    if (next === '0' || next.length > 3 || parseInt(next, 10) > 180) {
      setShake((n) => n + 1);
      return;
    }
    setMsg(null);
    setInput(next);
  };

  // Hardware keyboards: digits, Enter, Backspace, and U for undo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (askDarts || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Enter') press('OK');
      else if (e.key === 'Backspace') press('⌫');
      else if (e.key === 'u' || e.key === 'U') undo();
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
    setMsg({ text: `Beurt van ${players[last.player]} teruggedraaid.`, tone: 'plain' });
    buzz();
    props.onChange({ ...match, turns });
  };

  const route = !over && state.opened[p] && onFinish(config, remaining) ? checkoutRoute(remaining, config.outRule) : null;
  const typed = botTurn ? (botHits.length ? botHits.reduce((n, h) => n + h.value, 0) : null) : input === '' ? null : parseInt(input, 10);
  const legTurns = state.history.filter((t) => t.leg === state.leg && t.player === p);
  const trail = legTurns
    .slice(-5)
    .map((t) => (t.bust ? 'bust' : String(t.scored)))
    .join(' · ');
  const dartsInLeg = legTurns.reduce((n, t) => n + t.darts, 0);

  const head = config.setsToWin > 1 ? `Set ${state.set} · Leg ${state.legInSet}` : `Leg ${state.leg + 1}`;

  return (
    <main className="screen screen--fixed">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onLeave}>
          <Close />
        </button>
        <span className="topbar__title x num">
          {head} · {config.start}
        </span>
        <button
          type="button"
          className="round-btn press"
          aria-label="Laatste beurt terugdraaien"
          disabled={!canUndo}
          onClick={undo}
        >
          <Undo />
        </button>
      </header>

      <section aria-label="Stand" className={`standings${players.length > 2 ? ' standings--many' : ''}`}>
        {players.map((name, i) => {
          const on = i === p && !over;
          const st = x01Stats(state.history, i, config.outRule);
          const score = config.setsToWin > 1 ? `Sets ${state.sets[i]} · Legs ${state.legs[i]}` : `Legs ${state.legs[i]}`;
          return (
            <div key={i} className={`prow${on ? ' prow--on' : ''}`} aria-current={on ? 'true' : undefined}>
              <span className="prow__who">
                <span className="prow__name">{name}</span>
                <span className="prow__sub num">
                  {score} · gem. {fmt2(st.average)}
                </span>
              </span>
              <span className="prow__rem x num" aria-label={`${name}: nog ${state.remaining[i]}`}>
                {state.remaining[i]}
              </span>
            </div>
          );
        })}
      </section>

      <section className="msg" aria-live="polite" style={{ marginTop: 16 }}>
        {botHits.length ? (
          <div className="route" aria-label={`${players[p]}: ${botHits.map((h) => h.label).join(' ')}`}>
            <span className="label" style={{ letterSpacing: '0.06em' }}>
              {players[p]}
            </span>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`slot x${botHits[i] ? '' : ' slot--empty'}`} aria-hidden>
                {botHits[i]?.label ?? ''}
              </span>
            ))}
          </div>
        ) : msg || over ? (
          <div className="msg__row">
            <span className={`msg__text x msg__text--${msg?.tone ?? 'volt'}`}>
              {msg?.text ?? `${players[state.winner!]} wint de wedstrijd.`}
            </span>
            {over && (
              <button type="button" className="btn btn--volt press" style={{ height: 44, flex: 'none' }} onClick={props.onLeave}>
                Uitslag
              </button>
            )}
          </div>
        ) : route ? (
          <div className="route" aria-label={`Uitgooi: ${route.map((d) => d.label).join(' ')}`}>
            <span className="label">Uitgooi</span>
            {[0, 1, 2].map((i) => {
              const d = route[i];
              const cls = !d ? 'slot--empty' : i === route.length - 1 ? 'slot--finish' : '';
              return (
                <span key={i} className={`slot x ${cls}`} aria-hidden>
                  {d?.label ?? ''}
                </span>
              );
            })}
          </div>
        ) : (
          <span className="msg__text msg__text--plain">
            {!state.opened[p]
              ? `${players[p]} moet nog dubbel in.`
              : remaining <= 170 && config.outRule === 'double'
                ? `${remaining} is niet uit te gooien in één beurt.`
                : `${players[p]} aan de beurt.`}
          </span>
        )}
      </section>

      <span className="trail num">{trail ? `${trail} · ${dartsInLeg} pijlen` : ' '}</span>

      <section className="pad" aria-label="Score invoeren">
        <div className={`entry${shake ? ' shake' : ''}`} key={shake}>
          <span className="entry__label">{over ? 'Wedstrijd voorbij' : `${players[p]} gooit`}</span>
          <span className={`entry__value x num${typed === null ? ' entry__value--empty' : ''}`} aria-live="polite">
            {typed ?? 0}
          </span>
        </div>
        <div className="keys">
          {LAYOUT.map((k) => {
            const quick = QUICK.has(k);
            const cls = k === 'OK' ? 'key--ok' : k === '⌫' ? 'key--plain' : quick ? 'key--quick' : '';
            const aria = k === 'OK' ? (input ? `${input} invoeren` : 'Geen score invoeren') : k === '⌫' ? 'Wissen' : quick ? `${k} invoeren` : k;
            return (
              <button
                key={k}
                type="button"
                className={`key press ${cls}`}
                aria-label={aria}
                disabled={over || botTurn || (quick && input !== '')}
                onClick={() => press(k)}
              >
                {k}
              </button>
            );
          })}
        </div>
      </section>

      {askDarts && (
        <Sheet
          title={`${askDarts.score} uit. Met hoeveel pijlen?`}
          text="Zo klopt je gemiddelde en je beste leg."
          onClose={() => setAskDarts(null)}
        >
          <div className="sheet__choices">
            {[1, 2, 3]
              .filter((n) => n >= askDarts.min)
              .map((n) => (
                <button
                  key={n}
                  type="button"
                  className="btn btn--staal press"
                  onClick={() => {
                    const s = askDarts.score;
                    setAskDarts(null);
                    enter(s, n);
                  }}
                >
                  {n}
                </button>
              ))}
          </div>
        </Sheet>
      )}
    </main>
  );
}

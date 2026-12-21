import { useEffect, useState } from 'react';
import { hitAt, rngFor, throwPoint } from '../../game/board';
import { sigmaFor } from '../../game/bot';
import { bestOf, distance, replayBull, zone, type BullDart } from '../../game/bull';
import type { Match, Settings } from '../../store/storage';
import { Segmented } from '../components/Controls';
import { Dartboard, FULL, NEAR, type BoardDart, type Point } from '../components/Dartboard';
import { Arrow, Back, Undo } from '../components/Icons';
import { buzz } from '../device';

/** Where a dart is, as a referee would say it. */
export function bullText(d: BullDart): string {
  switch (zone(d)) {
    case 'bull':
      return 'In de bull';
    case '25':
      return 'In de 25';
    case 'miss':
      return 'Naast het bord';
    default: {
      const mm = Math.round(distance(d));
      return `${mm} mm van het midden, in de ${hitAt(d!.x, d!.y).label}`;
    }
  }
}

/** The same, short, for the list of the order. */
function shortText(d: BullDart): string {
  const z = zone(d);
  if (z === 'bull') return 'Bull';
  if (z === '25') return '25';
  if (z === 'miss') return 'Mis';
  return `${Math.round(distance(d))} mm`;
}

function tieText(darts: BullDart[], count: number): string {
  const z = zone(darts.reduce((a, b) => (distance(b) < distance(a) ? b : a)));
  const both = count === 2 ? 'Allebei' : 'Gelijk';
  if (z === 'bull') return `${both} in de bull.`;
  if (z === '25') return `${both} in de 25.`;
  if (z === 'miss') return 'Niemand raakte het bord.';
  return 'Precies even ver.';
}

/**
 * Bullen before the match: one dart each at the bull, entered by tapping where it landed. The closest throws
 * the first leg; a tie in the same bull throws again, in reverse order.
 */
export function BullScreen(props: {
  match: Match;
  settings: Settings;
  onBack: () => void;
  /** The players in their new order: the first one starts. */
  onDone: (order: number[]) => void;
}) {
  const { match } = props;
  const names = match.players;
  const fast = props.settings.botPace === 'quick';
  const [darts, setDarts] = useState<BullDart[]>([]);
  const [mark, setMark] = useState<Point | null>(null);
  const [zoom, setZoom] = useState<'near' | 'full'>('full');

  const s = replayBull(names.length, darts);
  const round = s.rounds[s.rounds.length - 1];
  const thrower = s.next;
  const level = thrower === null ? null : (match.bots?.[thrower] ?? null);
  const botTurn = level !== null;
  const rethrow = s.rounds.length > 1;
  const prev = rethrow ? s.rounds[s.rounds.length - 2] : null;

  const boardDarts: BoardDart[] = [
    ...round.darts.flatMap((d, i) => (d ? [{ ...d, tone: 'done' as const, tag: initial(names[round.throwers[i]]) }] : [])),
    ...(mark && !s.order ? [{ ...mark, tone: 'now' as const }] : []),
  ];
  // A dart outside the close-up opens the whole board.
  const far = boardDarts.some((d) => Math.max(Math.abs(d.x), Math.abs(d.y)) > NEAR * 0.92);
  const radius = zoom === 'full' || far ? FULL : NEAR;

  const commit = (d: BullDart) => {
    setDarts((ds) => [...ds, d]);
    setMark(null);
    // Every throw starts on the whole board again; zooming in is a choice per dart.
    setZoom('full');
    buzz();
  };

  // A bot throws its dart, shows where it landed, then it counts.
  useEffect(() => {
    if (!botTurn || level === null) return;
    const p = throwPoint('BULL', sigmaFor(level), rngFor(`${match.id}:bull`, darts.length));
    const t1 = window.setTimeout(() => setMark(p), fast ? 450 : 1000);
    const t2 = window.setTimeout(() => commit(p), fast ? 1100 : 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [darts.length, botTurn]);

  useEffect(() => {
    if (s.order) buzz([20, 40, 60]);
  }, [s.order !== null]);

  /** Take back the last dart a person entered, and any bot darts after it. */
  const undo = () => {
    setMark(null);
    let k = darts.length;
    while (k > 0) {
      k--;
      const who = replayBull(names.length, darts.slice(0, k)).next;
      if (who !== null && (match.bots?.[who] ?? null) === null) break;
    }
    setDarts(darts.slice(0, k));
  };
  const canUndo = darts.some((_, k) => {
    const who = replayBull(names.length, darts.slice(0, k)).next;
    return who !== null && (match.bots?.[who] ?? null) === null;
  });

  /** Every dart a player threw, over all rounds: a rethrow shows as "25 · Bull". */
  const dartsOf = (p: number) =>
    s.rounds
      .flatMap((r) => {
        const i = r.throwers.indexOf(p);
        return i >= 0 && i < r.darts.length ? [shortText(r.darts[i])] : [];
      })
      .join(' · ');

  let kicker: string;
  let title: string;
  let line: string;
  if (s.order) {
    kicker = 'Bullen';
    title = `${names[s.order[0]]} begint`;
    line = names.length === 2 ? 'Daarna begint om de beurt de ander.' : 'Daarna begint steeds de volgende.';
  } else {
    kicker = rethrow ? `Overgooien${s.rounds.length > 2 ? ` · ronde ${s.rounds.length}` : ''}` : 'Bullen';
    title = botTurn ? `${names[thrower!]} gooit` : names[thrower!];
    if (mark) line = bullText(mark);
    else if (round.darts.length === 0 && prev)
      line = `${tieText(prev.darts, bestOf(prev).length)} ${names[thrower!]} gooit nu eerst.`;
    else if (botTurn) line = 'Gooit op de bull…';
    else line = 'Gooi één pijl op de bull en tik aan waar hij zit.';
  }

  return (
    <main className="screen bull">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Terug" onClick={props.onBack}>
          <Back />
        </button>
        <span className="topbar__title x">Wie begint</span>
        <button type="button" className="round-btn press" aria-label="Laatste pijl terug" disabled={!canUndo} onClick={undo}>
          <Undo />
        </button>
      </header>

      <div className="bull__head">
        <span className="label">{kicker}</span>
        <h1 className={`bull__title x${s.order ? ' bull__title--volt' : ''}`}>{title}</h1>
        <p className="bull__line" aria-live="polite">
          {line}
        </p>
      </div>

      <div className={`bull__board${s.order ? ' bull__board--small' : ''}`}>
        <Dartboard
          radius={radius}
          darts={boardDarts}
          label={s.order ? 'Het bord na het bullen' : 'Tik op het bord waar de pijl zit'}
          onMark={s.order || botTurn ? undefined : setMark}
        />
      </div>

      {s.order ? (
        <ol className="bull__order">
          {s.order.map((p, i) => (
            <li key={p} className={i === 0 ? 'bull__first' : undefined}>
              <span className="bull__pos num">{i + 1}</span>
              <span className="bull__name">{names[p]}</span>
              <span className="bull__where num">{dartsOf(p)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="bull__zoom">
          <Segmented
            label="Zoom"
            value={radius === FULL ? 'full' : 'near'}
            options={[
              { value: 'near', label: 'Ingezoomd', disabled: far },
              { value: 'full', label: 'Heel bord' },
            ]}
            onChange={setZoom}
          />
        </div>
      )}

      <div className="dock">
        {s.order ? (
          <button type="button" className="cta press" onClick={() => props.onDone(s.order!)}>
            Gooi de eerste leg
            <span className="cta__arrow">
              <Arrow />
            </span>
          </button>
        ) : (
          <div className="dock__pair">
            <button type="button" className="btn btn--staal press" disabled={botTurn} onClick={() => commit(null)}>
              Mis
            </button>
            <button type="button" className="btn btn--volt press" disabled={botTurn || !mark} onClick={() => commit(mark)}>
              {round.darts.length + 1 === round.throwers.length ? 'Klaar' : 'Volgende'}
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

function initial(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

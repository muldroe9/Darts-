import { useMemo, useRef, useState } from 'react';
import { BOT_LEVELS, MAX_LEVEL, drawBot, levelOf, persona, rosterAt, tier } from '../../game/bot';
import { botRecords } from '../../store/me';
import type { Match, Prefs } from '../../store/storage';
import { BotLook } from '../components/Art';
import { Robot } from '../components/Photo';
import { Arrow, Back, Shuffle } from '../components/Icons';

/** Who you play: the opponents drawn on the averages picked in the setup, each still to be swapped for another. */
export function FoeScreen(props: {
  /** One per seat, null for a person. */
  bots: (number | null)[];
  bullOff: boolean;
  prefs: Prefs;
  history: Match[];
  onBack: () => void;
  onStart: (bots: (number | null)[]) => void;
}) {
  const [bots, setBots] = useState(props.bots);
  const seats = bots.flatMap((bot, i) => (bot === null ? [] : [{ bot, i }]));
  const { records, top } = useMemo(() => botRecords(props.history, props.prefs.name), [props.history, props.prefs.name]);

  /** Who came by already: everybody on a level gets a turn before somebody comes back. */
  const seen = useRef<number[]>([]);
  const redraw = (i: number, now: number) => {
    const taken = seats.map((s) => s.bot);
    const level = levelOf(now);
    if (!rosterAt(level).some((p) => !taken.includes(p.id) && !seen.current.includes(p.id))) {
      seen.current = seen.current.filter((b) => levelOf(b) !== level);
    }
    const bot = drawBot(level, [...taken, ...seen.current]);
    seen.current = [...seen.current, now, bot];
    setBots((bs) => bs.map((b, j) => (j === i ? bot : b)));
  };

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Terug" onClick={props.onBack}>
          <Back />
        </button>
        <span className="topbar__title x">{seats.length > 1 ? 'Je tegenstanders' : 'Je tegenstander'}</span>
        <span />
      </header>

      <div className={`foes${seats.length === 1 ? ' foes--one' : ''}`} aria-live="polite">
        {seats.map(({ bot, i }) => {
          const p = persona(bot);
          return (
            <section key={i} className={`foe tier-${tier(bot)}`} aria-label="Tegenstander">
              {/* A new key per opponent, so each one comes in as somebody new. */}
              <span className="robot" key={`face-${bot}`}>
                <Robot />
                <BotLook bot={bot} />
              </span>
              <span className="foe__text" key={`text-${bot}`}>
                <span className="foe__kicker num">
                  3-darts gem. {BOT_LEVELS[p.level - 1].average}
                  {p.top ? ' · topspeler' : ''}
                </span>
                <span className="foe__name x">{props.prefs.botNames[bot]?.trim() || (p.full ?? p.name)}</span>
                <span className="foe__line">{p.line}</span>
                <span className="foe__record num">{recordText(records.get(bot))}</span>
              </span>
              {seats.length === 1 && (
                <span
                  className="foe__ladder"
                  role="img"
                  aria-label={`Niveau ${p.level} van ${MAX_LEVEL}, verslagen tot niveau ${top}`}
                >
                  {BOT_LEVELS.map((l) => (
                    <span
                      key={l.level}
                      className={`foe__step${l.level <= top ? ' foe__step--won' : ''}${l.level === p.level ? ' foe__step--now' : ''}`}
                    />
                  ))}
                </span>
              )}
              {rosterAt(p.level).length > 1 && (
                <button type="button" className="btn btn--staal foe__draw press" onClick={() => redraw(i, bot)}>
                  <Shuffle size={16} /> Andere tegenstander
                </button>
              )}
            </section>
          );
        })}
      </div>

      <div className="dock">
        <button type="button" className="cta press" onClick={() => props.onStart(bots)}>
          {props.bullOff ? 'Naar het bullen' : 'Start de wedstrijd'}
          <span className="cta__arrow">
            <Arrow />
          </span>
        </button>
      </div>
    </main>
  );
}

function recordText(r: { won: number; lost: number } | undefined): string {
  if (!r || r.won + r.lost === 0) return 'Nog nooit tegen gespeeld.';
  return `Jouw stand: ${r.won} gewonnen, ${r.lost} verloren.`;
}

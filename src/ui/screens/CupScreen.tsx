import { useEffect, useState } from 'react';
import { botName, tier } from '../../game/bot';
import { cupName, cupWinner, openGames, roundName, roundOf, roundsOf, sidesOf, winnerOfGame, type Cup } from '../../game/cup';
import type { Prefs } from '../../store/storage';
import { BotFace } from '../components/Art';
import { Sheet } from '../components/Controls';
import { CupPhoto, CupWon, rankOf } from '../components/Photo';
import { play } from '../sound';
import { Arrow, Back, Person } from '../components/Icons';

let cheered: string | null = null;

/** The bracket, with the next game ready; and the cup once somebody has won it. */
export function CupScreen(props: {
  cup: Cup;
  botNames: Prefs['botNames'];
  /** Whether a game was begun and can be played on. */
  started: (game: number) => boolean;
  onPlay: (game: number) => void;
  onHome: () => void;
  onAgain: () => void;
  onStop: () => void;
}) {
  const { cup: c } = props;
  const open = openGames(c);
  const [picked, setPicked] = useState<number | null>(null);
  const [stopping, setStopping] = useState(false);
  const next = picked !== null && open.includes(picked) ? picked : open[0];
  const winner = cupWinner(c);
  const rounds = roundsOf(c);
  const solo = c.cup !== null;
  const nameOf = (side: number) => {
    const e = c.entrants[side];
    return e.bot === null ? e.name : botName(e.bot, props.botNames);
  };
  const person = winner !== null && c.entrants[winner].bot === null;

  // The fanfare sounds once for a cup, not every time the screen opens again.
  useEffect(() => {
    if (!person || cheered === c.id) return;
    cheered = c.id;
    play('cup');
  }, [person, c.id]);

  const face = (side: number) => {
    const { bot } = c.entrants[side];
    return bot === null ? (
      <span className="bracket__face bracket__face--person">
        <Person size={16} />
      </span>
    ) : (
      <span className={`bracket__face tier-${tier(bot)}`}>
        <BotFace bot={bot} size={18} />
      </span>
    );
  };

  const game = (g: number) => {
    const sides = sidesOf(c, g);
    const score = c.games[g]?.score;
    const won = winnerOfGame(c, g);
    const can = open.includes(g);
    const cls = `bracket__game${sides.some((s) => s !== null && c.entrants[s].bot === null) ? ' bracket__game--people' : ''}${g === next ? ' bracket__game--next' : ''}`;
    const rows = sides.map((s, i) => (
      <span
        key={i}
        className={`bracket__side${s === null ? ' bracket__side--open' : won !== null && won !== s ? ' bracket__side--out' : ''}`}
      >
        {s === null ? <span className="bracket__face" /> : face(s)}
        <span className="bracket__name">{s === null ? 'Nog open' : nameOf(s)}</span>
        {score && <span className="x num">{score[i]}</span>}
      </span>
    ));
    // With more games open, a tap picks the one to play next.
    return can && open.length > 1 ? (
      <button key={g} type="button" className={`${cls} press`} aria-pressed={g === next} onClick={() => setPicked(g)}>
        {rows}
      </button>
    ) : (
      <div key={g} className={cls}>
        {rows}
      </div>
    );
  };

  const label = () => {
    if (props.started(next)) return 'Verder spelen';
    const [a, b] = sidesOf(c, next) as [number, number];
    const foe = c.entrants[a].bot !== null ? a : b;
    return solo ? `Speel tegen ${nameOf(foe)}` : `${nameOf(a)} – ${nameOf(b)}`;
  };

  /** The way of the winner, final first. */
  const route =
    winner === null
      ? []
      : rounds
          .flatMap((r) => r.filter((g) => sidesOf(c, g).includes(winner)))
          .reverse()
          .map((g) => {
            const sides = sidesOf(c, g);
            const me = sides.indexOf(winner);
            const s = c.games[g]!.score;
            return { g, foe: sides[1 - me]!, score: `${s[me]}–${s[1 - me]}` };
          });
  const lastSolo =
    solo && winner !== null && !person
      ? rounds.findIndex((r) => r.some((g) => sidesOf(c, g).includes(0) && winnerOfGame(c, g) !== 0))
      : -1;

  return (
    <main className="screen">
      <header className="topbar">
        <button type="button" className="round-btn press" aria-label="Naar start" onClick={props.onHome}>
          <Back />
        </button>
        <h1 className="topbar__title x">{cupName(c)}</h1>
        <span />
      </header>

      <div className="cup">
        {winner !== null && (
          <section className={`cupwin${person ? '' : ' cupwin--lost'}`} aria-label="Uitslag van het toernooi">
            <span className="cupwin__kicker">{person ? 'Toernooi gewonnen' : 'Winnaar'}</span>
            {person && <CupWon rank={rankOf(c.cup)} />}
            <span className="cupwin__name x">{person && solo ? cupName(c) : nameOf(winner)}</span>
            {person && solo && <span className="cupwin__sub">Voor {nameOf(winner)}</span>}
            {!person && solo && <span className="cupwin__out">Jij lag eruit in de {roundName(c, lastSolo).toLowerCase()}</span>}
          </section>
        )}
        {person && (
          <ul className="cuproute" aria-label="De weg naar de beker">
            {route.map((r) => (
              <li key={r.g}>
                {face(r.foe)}
                <span className="cuproute__text">
                  <span className="cuproute__name">{nameOf(r.foe)}</span>
                  <span className="cuproute__round">{roundName(c, roundOf(c, r.g))}</span>
                </span>
                <span className="x num">{r.score}</span>
              </li>
            ))}
          </ul>
        )}

        {!(person && solo) &&
          rounds.map((r, i) => (
            <section key={i} className="bracket" aria-label={roundName(c, i)}>
              <h2 className="section__title x">
                {roundName(c, i)}
                <span className="bracket__legs">
                  tot {c.legs[i]} {c.legs[i] === 1 ? 'leg' : 'legs'}
                </span>
              </h2>
              {r.length > 1 ? (
                <div className="bracket__games">{r.map(game)}</div>
              ) : (
                <div className="bracket__final">
                  <CupPhoto rank={rankOf(c.cup)} />
                  {game(r[0])}
                </div>
              )}
            </section>
          ))}

        {winner === null && (
          <button type="button" className="btn btn--ghost cup__stop press" onClick={() => setStopping(true)}>
            Toernooi stoppen
          </button>
        )}
      </div>

      <div className="dock">
        {winner === null ? (
          <button type="button" className="cta press" onClick={() => props.onPlay(next)}>
            <span className="cta__text">{label()}</span>
            <span className="cta__arrow">
              <Arrow />
            </span>
          </button>
        ) : (
          <div className="dock__pair">
            <button type="button" className="btn press" onClick={props.onHome}>
              Naar start
            </button>
            <button type="button" className="btn btn--volt press" onClick={props.onAgain}>
              Nog een toernooi
            </button>
          </div>
        )}
      </div>

      {stopping && (
        <Sheet
          title="Toernooi stoppen?"
          text="Het schema verdwijnt. Gespeelde wedstrijden blijven in je statistieken."
          onClose={() => setStopping(false)}
        >
          <button type="button" className="btn btn--volt press" onClick={() => setStopping(false)}>
            Doorspelen
          </button>
          <button type="button" className="btn btn--danger press" onClick={props.onStop}>
            Stoppen
          </button>
        </Sheet>
      )}
    </main>
  );
}

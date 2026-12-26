import { useMemo, useState } from 'react';
import { cupName, cupWinner, openGames, roundName, roundOf, type Cup } from '../../game/cup';
import { fmt2 } from '../../game/stats';
import { hasProgress, isBot, matchScore, modeLine, modeTitle, winnerOf } from '../../store/match';
import { greeting, initials, myX01, x01Totals } from '../../store/me';
import type { Match, Mode, Prefs } from '../../store/storage';
import { Sheet } from '../components/Controls';
import { Arrow, Close, Logo, Person, Play, Save, Share } from '../components/Icons';
import { CardPhoto, type Shot } from '../components/Photo';
import { isIos, isStandalone } from '../device';

/** How many matches the average on Home is about. */
const RECENT = 10;

export function Home(props: {
  prefs: Prefs;
  current: Match | null;
  history: Match[];
  onQuickStart: () => void;
  onResume: () => void;
  /** Stop the match at the board: keep it, or throw it away. */
  onStop: (keep: boolean) => void;
  onSetup: (mode: Mode) => void;
  onVsBot: () => void;
  /** Samen spelen: setup with people only. */
  onTogether: () => void;
  /** The tournament going on, if any. */
  cup: Cup | null;
  onCup: () => void;
  onProfile: () => void;
  onHideInstallTip: () => void;
}) {
  const { prefs, current, history } = props;
  const [confirmStop, setConfirmStop] = useState(false);
  const live = current && winnerOf(current) === null ? current : null;
  const name = prefs.name.trim();

  /** The average now: over the last matches, and it says so once there are more than those. */
  const [recentAvg, older] = useMemo(() => {
    const mine = myX01(history, prefs.name);
    return [x01Totals(mine.slice(0, RECENT)).average, mine.length > RECENT];
  }, [history, prefs.name]);

  // Safari clears the data of a site left unopened for 7 days; a Home Screen app keeps it.
  const installTip = !prefs.hideInstallTip && isIos() && !isStandalone();
  const backupDays = prefs.lastBackup === null ? null : Math.floor((Date.now() - prefs.lastBackup) / 86_400_000);
  // One notice at a time: the Home Screen tip first, it keeps the data safe from then on.
  const backupDue = !installTip && history.length >= 10 && (backupDays === null || backupDays >= 30);

  const x = prefs.x01;
  // Quick start is always alone, with the X01 settings used last; each setting has its own label.
  const quickFacts: [string, string][] = [
    ['Spel', String(x.start)],
    ...(x.inRule === 'double' ? [['In', 'Dubbel'] as [string, string]] : []),
    ['Uit', { double: 'Dubbel', master: 'Master', single: 'Enkel' }[x.outRule]],
    x.setsToWin > 1 ? ['Sets', String(x.setsToWin)] : ['Legs', String(x.legsToWin)],
  ];

  return (
    <main className="screen screen--tabs screen--home">
      <header className="brand">
        <span className="brand__name x">
          <Logo />
          OCHE
        </span>
        <button type="button" className="avatar avatar--sm press" aria-label="Profiel" onClick={props.onProfile}>
          {name ? initials(name) : <Person size={20} />}
        </button>
      </header>

      <div className="home">
        <section className="hello" aria-label="Jij">
          <div className="hello__who">
            <span className="hello__label">{greeting()}</span>
            <h1 className={`hello__name x${name.length > 10 ? ' hello__name--long' : ''}`}>{name || 'Welkom bij OCHE'}</h1>
          </div>
          {recentAvg !== null && (
            <p className="hello__avg">
              <span className="hello__label">{older ? `3-darts gem. laatste ${RECENT}` : '3-darts gemiddelde'}</span>
              <span className="hello__value x num">{fmt2(recentAvg)}</span>
            </p>
          )}
          {recentAvg === null &&
            (name ? (
              <p className="hello__note">
                {history.length
                  ? `${history.length} ${history.length === 1 ? 'potje' : 'potjes'} gespeeld`
                  : 'Gooi je eerste wedstrijd en je cijfers staan hier.'}
              </p>
            ) : (
              <button type="button" className="hello__note hello__link press" onClick={props.onProfile}>
                Zet je naam in je profiel, dan houden we jouw cijfers bij.
              </button>
            ))}
        </section>

        {live && (
          <section aria-label="Lopende wedstrijd">
            <button type="button" className="live press" onClick={props.onResume}>
              <CardPhoto of={shotOf(live)} />
              <span className="live__badge">
                <span className="live__pulse" aria-hidden />
                Bezig
              </span>
              <Standing match={live} />
              <span className="live__foot">
                <span>
                  {modeTitle(live)} · {modeLine(live)}
                </span>
                <span className="live__go">
                  <Play size={16} />
                  Verder
                </span>
              </span>
            </button>
            <button
              type="button"
              className="live__stop press"
              onClick={() => (hasProgress(live) ? setConfirmStop(true) : props.onStop(false))}
            >
              Wedstrijd stoppen
            </button>
          </section>
        )}

        <div className="cards">
          <section className="play" aria-label="Spelen">
            <button type="button" className="pcard play__card play__card--together press" onClick={props.onTogether}>
              <CardPhoto of="samen" />
              <span className="play__title x">
                Samen
                <br />
                spelen
              </span>
            </button>
            <button type="button" className="pcard play__card play__card--bot press" onClick={props.onVsBot}>
              <CardPhoto of="bot" />
              <span className="play__title x">
                Tegen
                <br />
                de bot
              </span>
            </button>
          </section>

          <button type="button" className="pcard tcard press" onClick={props.onCup}>
            <CardPhoto of="cup" />
            <span className="tcard__text">
              <span className="tcard__title x">Toernooi</span>
              {props.cup && cupWinner(props.cup) === null && (
                <span className="tcard__sub">
                  {cupName(props.cup)} · {roundName(props.cup, roundOf(props.cup, openGames(props.cup)[0])).toLowerCase()}
                </span>
              )}
            </span>
            <Arrow size={20} />
          </button>

          {!live && (
            <button type="button" className="quick press" onClick={props.onQuickStart}>
              <span className="quick__text">
                <span className="quick__head">
                  <span className="quick__title x">Snel starten</span>
                  <span className="quick__sub">in je eentje</span>
                </span>
                <span className="quick__facts">
                  {quickFacts.map(([label, value]) => (
                    <span key={label} className="quick__fact">
                      <span className="quick__label">{label}</span>
                      <span className="quick__value num">{value}</span>
                    </span>
                  ))}
                </span>
              </span>
              <span className="quick__go">
                <Play size={24} />
              </span>
            </button>
          )}
        </div>

        {/* Notices sit under the play cards, so starting a game never moves down. */}
        {installTip && (
          <section className="notice" aria-labelledby="install-h">
            <span className="notice__icon">
              <Share />
            </span>
            <span className="notice__text">
              <span className="notice__title" id="install-h">
                Zet OCHE op je beginscherm
              </span>
              <span className="notice__sub">
                Tik op Delen en dan Zet op beginscherm. Anders wist Safari je wedstrijden als je OCHE een week niet opent.
              </span>
            </span>
            <button type="button" className="icon-btn press" aria-label="Tip sluiten" onClick={props.onHideInstallTip}>
              <Close size={16} />
            </button>
          </section>
        )}

        {backupDue && (
          <button type="button" className="notice press" onClick={props.onProfile}>
            <span className="notice__icon">
              <Save />
            </span>
            <span className="notice__text">
              <span className="notice__title">Tijd voor een back-up</span>
              <span className="notice__sub">
                {history.length} wedstrijden staan alleen op deze telefoon.{' '}
                {backupDays === null ? 'Je hebt nog geen back-up.' : `Je laatste back-up is ${backupDays} dagen oud.`}
              </span>
            </span>
            <Arrow size={18} />
          </button>
        )}

        <section className="section" aria-labelledby="training-title">
          <div className="section__head">
            <h2 className="section__title x" id="training-title">
              Training
            </h2>
          </div>
          <div className="ptiles">
            <button type="button" className="pcard ptile press" onClick={() => props.onSetup('clock')}>
              <CardPhoto of="clock" />
              <span className="ptile__title x">Rond de klok</span>
              <span className="ptile__sub">Van 1 tot 20</span>
            </button>
            <button type="button" className="pcard ptile press" onClick={() => props.onSetup('bobs27')}>
              <CardPhoto of="bobs" />
              <span className="ptile__title x">Bob's 27</span>
              <span className="ptile__sub">Alle dubbels</span>
            </button>
            <button type="button" className="pcard ptile press" onClick={() => props.onSetup('checkout')}>
              <CardPhoto of="c121" />
              <span className="ptile__title x">121</span>
              <span className="ptile__sub">Uitgooien</span>
            </button>
            <button type="button" className="pcard ptile press" onClick={() => props.onSetup('scoring')}>
              <CardPhoto of="scoren" />
              <span className="ptile__title x">Scoren</span>
              <span className="ptile__sub">Punten op T20</span>
            </button>
          </div>
        </section>

        <section className="section" aria-labelledby="party-title">
          <div className="section__head">
            <h2 className="section__title x" id="party-title">
              Party
            </h2>
          </div>
          <div className="ptiles">
            <button type="button" className="pcard ptile press" onClick={() => props.onSetup('shanghai')}>
              <CardPhoto of="shanghai" />
              <span className="ptile__title x">Shanghai</span>
              <span className="ptile__sub">Nummer per ronde</span>
            </button>
            <button type="button" className="pcard ptile press" onClick={() => props.onSetup('killer')}>
              <CardPhoto of="killer" />
              <span className="ptile__title x">Killer</span>
              <span className="ptile__sub">Laatste over wint</span>
            </button>
          </div>
        </section>
      </div>

      {confirmStop && (
        <Sheet
          title="Wedstrijd stoppen?"
          text="Bewaard telt hij mee voor je cijfers, niet als winst of verlies."
          onClose={() => setConfirmStop(false)}
        >
          <button
            type="button"
            className="btn btn--volt press"
            onClick={() => {
              setConfirmStop(false);
              props.onStop(true);
            }}
          >
            Stoppen en bewaren
          </button>
          <button type="button" className="btn press" onClick={() => setConfirmStop(false)}>
            Doorspelen
          </button>
          <button
            type="button"
            className="btn btn--danger press"
            onClick={() => {
              setConfirmStop(false);
              props.onStop(false);
            }}
          >
            Weggooien
          </button>
        </Sheet>
      )}
    </main>
  );
}

/** The names with their score under each other; who is behind steps back. */
function Standing({ match: m }: { match: Match }) {
  const score = matchScore(m);
  const top = Math.max(...score);
  return (
    <span className={`standing x${m.players.length > 3 ? ' standing--many' : ''}`}>
      {m.players.map((p, i) => (
        <span key={i} className={`standing__row${score[i] < top ? ' standing__row--behind' : ''}`}>
          <span className="standing__name">{p}</span> <span className="num">{score[i]}</span>
        </span>
      ))}
    </span>
  );
}

/** The picture of the match at the board: its own card, else who you play or just the darts. */
function shotOf(m: Match): Shot {
  if (m.mode !== 'x01' && m.mode !== 'cricket') return SHOTS[m.mode];
  return m.players.some((_, i) => isBot(m, i)) ? 'bot' : 'scoren';
}

const SHOTS = {
  clock: 'clock',
  bobs27: 'bobs',
  checkout: 'c121',
  scoring: 'scoren',
  shanghai: 'shanghai',
  killer: 'killer',
} as const;

import { useMemo, useState } from 'react';
import { fmt2 } from '../../game/stats';
import { matchScore, modeLine, modeTitle, winnerOf } from '../../store/match';
import { botRecords, greeting, initials, myX01, totals } from '../../store/me';
import { botName } from '../../game/bot';
import type { Match, Mode, Prefs } from '../../store/storage';
import { AimArt, BoardArt, BotArt, ClockArt, MarksArt, ScoreArt, TriArt } from '../components/Art';
import { Sheet } from '../components/Controls';
import { Arrow, Chart, Close, Logo, Person, Play, Save, Share } from '../components/Icons';
import { isIos, isStandalone } from '../device';

export function Home(props: {
  prefs: Prefs;
  current: Match | null;
  history: Match[];
  onQuickStart: () => void;
  onResume: () => void;
  onStop: () => void;
  onSetup: (mode: Mode) => void;
  onVsBot: () => void;
  /** Samen spelen: setup with people only. */
  onTogether: () => void;
  onStats: () => void;
  onProfile: () => void;
  onHideInstallTip: () => void;
}) {
  const { prefs, current, history } = props;
  const [confirmStop, setConfirmStop] = useState(false);
  const live = current && winnerOf(current) === null ? current : null;
  const name = prefs.name.trim();

  const t = useMemo(() => totals(history, prefs.name), [history, prefs.name]);
  const ladderTop = useMemo(() => botRecords(history, prefs.name).top, [history, prefs.name]);
  const botLine =
    ladderTop >= 10
      ? 'Alle tien verslagen. Petje af.'
      : ladderTop > 0
        ? `Trede ${ladderTop} van 10. Volgende: ${botName(ladderTop + 1, prefs.botNames)}`
        : `Tien tegenstanders, van ${botName(1, prefs.botNames)} tot ${botName(10, prefs.botNames)}`;
  const recentAvg = useMemo(() => {
    const recent = myX01(history, prefs.name).slice(0, 10);
    const darts = recent.reduce((n, r) => n + r.stats.darts, 0);
    const scored = recent.reduce((n, r) => n + (r.stats.average * r.stats.darts) / 3, 0);
    return darts ? (scored / darts) * 3 : null;
  }, [history, prefs.name]);

  // Safari clears the data of a site left unopened for 7 days; a Home Screen app keeps it.
  const installTip = !prefs.hideInstallTip && isIos() && !isStandalone();
  const backupDays = prefs.lastBackup === null ? null : Math.floor((Date.now() - prefs.lastBackup) / 86_400_000);
  // One notice at a time: the Home Screen tip first, it keeps the data safe from then on.
  const backupDue = !installTip && history.length >= 10 && (backupDays === null || backupDays >= 30);

  const x = prefs.x01;
  const many = prefs.players.length > 2;
  const quickWho = prefs.players.join(many ? ', ' : ' tegen ');
  // What the quick match is played with, each with its own label.
  const quickFacts: [string, string][] = [
    ['Spel', String(x.start)],
    ...(x.inRule === 'double' ? [['In', 'Dubbel'] as [string, string]] : []),
    ['Uit', { double: 'Dubbel', master: 'Master', single: 'Enkel' }[x.outRule]],
    ['Tot', x.setsToWin > 1 ? `${x.setsToWin} sets` : `${x.legsToWin} ${x.legsToWin === 1 ? 'leg' : 'legs'}`],
    ...(prefs.players.length > 1 ? [['Begint', prefs.bullOff ? 'Bullen' : prefs.players[0]] as [string, string]] : []),
  ];

  return (
    <main className="screen screen--tabs">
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
          <span className="hello__kicker">{greeting()}</span>
          <h1 className="hello__name x">{name || 'Welkom bij OCHE'}</h1>
          <span className="hello__stats">
            {recentAvg !== null ? (
              <>
                <span className="pill">
                  <span className="pill__dot" aria-hidden />
                  <span className="num">gem. {fmt2(recentAvg)}</span>
                </span>
                <span className="muted num">
                  {t.matches} {t.matches === 1 ? 'wedstrijd' : 'wedstrijden'} · {t.wins} gewonnen
                </span>
              </>
            ) : (
              <span className="muted">
                {name
                  ? 'Gooi je eerste wedstrijd en je cijfers staan hier.'
                  : 'Zet je naam in je profiel, dan houden we jouw cijfers bij.'}
              </span>
            )}
          </span>
        </section>

        {live && (
          <section className="section" aria-label="Lopende wedstrijd">
            <button type="button" className="live press" onClick={props.onResume}>
              <span className="live__top">
                <span className="live__badge">
                  <span className="live__pulse" aria-hidden />
                  Bezig
                </span>
                <span className="live__mode x">{modeTitle(live)}</span>
              </span>
              <span className="live__score x num">{scoreLine(live)}</span>
              <span className="live__foot">
                <span>Verder spelen · {modeLine(live)}</span>
                <span className="live__go">
                  <Play />
                </span>
              </span>
            </button>
            <div className="resume-actions">
              <button type="button" className="btn btn--ghost press" onClick={() => setConfirmStop(true)}>
                Wedstrijd stoppen
              </button>
            </div>
          </section>
        )}

        <section className="play" aria-label="Spelen">
          <button type="button" className="play__card play__card--volt press" onClick={props.onTogether}>
            <BoardArt className="play__art play__art--board" color="rgb(11 11 12 / 0.22)" accent="#0B0B0C" />
            <span className="play__title x">
              Samen
              <br />
              spelen
            </span>
            <span className="play__sub">Met vrienden aan één bord, tot zes spelers</span>
          </button>
          <button type="button" className="play__card play__card--dark press" onClick={props.onVsBot}>
            <BotArt className="play__art play__art--bot" />
            <span className="play__title x">
              Tegen
              <br />
              de bot
            </span>
            <span className="play__sub">{botLine}</span>
          </button>
        </section>

        {!live && (
          <button type="button" className="quick press" onClick={props.onQuickStart}>
            <span className="quick__top">
              <span className="quick__go">
                <Play size={20} />
              </span>
              <span className="quick__text">
                <span className="quick__title">Snel starten</span>
                <span className="quick__sub">Eén losse wedstrijd</span>
              </span>
            </span>
            <span className="quick__match">
              <span className="quick__who">{quickWho}</span>
              <span className="quick__facts">
                {quickFacts.map(([label, value]) => (
                  <span key={label} className="quick__fact">
                    <span className="quick__label">{label}</span>
                    <span className="quick__value num">{value}</span>
                  </span>
                ))}
              </span>
            </span>
          </button>
        )}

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

        <section className="section" aria-labelledby="modes-title">
          <div className="section__head">
            <h2 className="section__title x" id="modes-title">
              Spellen
            </h2>
          </div>
          <button type="button" className="game press" onClick={() => props.onSetup('x01')}>
            <ScoreArt text="501" className="game__art" />
            <span className="game__text">
              <span className="game__title x">X01</span>
              <span className="game__sub">301 tot 1001, legs en sets</span>
            </span>
            <span className="game__arrow">
              <Arrow size={18} />
            </span>
          </button>
          <button type="button" className="game press" onClick={() => props.onSetup('cricket')}>
            <MarksArt className="game__art game__art--marks" />
            <span className="game__text">
              <span className="game__title x">Cricket</span>
              <span className="game__sub">15 tot 20 en de bull</span>
            </span>
            <span className="game__arrow">
              <Arrow size={18} />
            </span>
          </button>
        </section>

        <section className="section" aria-labelledby="training-title">
          <div className="section__head">
            <h2 className="section__title x" id="training-title">
              Training
            </h2>
          </div>
          <div className="ptiles">
            <button type="button" className="ptile press" onClick={() => props.onSetup('clock')}>
              <ClockArt className="ptile__art" />
              <span className="ptile__title x">Rond de klok</span>
              <span className="ptile__sub">1 tot 20 op volgorde</span>
            </button>
            <button type="button" className="ptile press" onClick={() => props.onSetup('bobs27')}>
              <ScoreArt text="27" className="ptile__art ptile__art--text" />
              <span className="ptile__title x">Bob's 27</span>
              <span className="ptile__sub">Dubbels trainen</span>
            </button>
            <button type="button" className="ptile press" onClick={() => props.onSetup('checkout')}>
              <ScoreArt text="121" className="ptile__art ptile__art--text" />
              <span className="ptile__title x">121</span>
              <span className="ptile__sub">Finishes in negen pijlen</span>
            </button>
            <button type="button" className="ptile press" onClick={() => props.onSetup('scoring')}>
              <ScoreArt text="T20" className="ptile__art ptile__art--text" />
              <span className="ptile__title x">Scoren</span>
              <span className="ptile__sub">Je gemiddelde op de T20</span>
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
            <button type="button" className="ptile press" onClick={() => props.onSetup('shanghai')}>
              <TriArt className="ptile__art" />
              <span className="ptile__title x">Shanghai</span>
              <span className="ptile__sub">Enkel, dubbel, triple</span>
            </button>
            <button type="button" className="ptile press" onClick={() => props.onSetup('killer')}>
              <AimArt className="ptile__art" />
              <span className="ptile__title x">Killer</span>
              <span className="ptile__sub">Met de groep, 2 tot 6</span>
            </button>
          </div>
        </section>

        <button type="button" className="row-card press" onClick={props.onStats}>
          <span className="row-card__icon">
            <Chart size={24} />
          </span>
          <span className="row-card__text">
            <span className="row-card__title x">Statistiek</span>
            <span className="row-card__sub">
              {t.matches
                ? `Hoogste finish ${t.highestFinish || '–'} · ${t.s180}× 180 · beste leg ${t.bestLeg ?? '–'}`
                : 'Je gemiddelde, finishes en uitslagen, per wedstrijd'}
            </span>
          </span>
          <Arrow size={18} />
        </button>

        <p className="footnote">Jij gooit. Wij tellen.</p>
      </div>

      {confirmStop && (
        <Sheet title="Wedstrijd stoppen?" text="De stand wordt niet bewaard." onClose={() => setConfirmStop(false)}>
          <button type="button" className="btn press" onClick={() => setConfirmStop(false)}>
            Doorspelen
          </button>
          <button
            type="button"
            className="btn btn--danger press"
            onClick={() => {
              setConfirmStop(false);
              props.onStop();
            }}
          >
            Stoppen
          </button>
        </Sheet>
      )}
    </main>
  );
}

function scoreLine(m: Match): string {
  const score = matchScore(m);
  if (m.players.length === 1) return `${m.players[0]} ${score[0]}`;
  if (m.players.length === 2) return `${m.players[0]} ${score[0]}–${score[1]} ${m.players[1]}`;
  return m.players.map((p, i) => `${p} ${score[i]}`).join(' · ');
}

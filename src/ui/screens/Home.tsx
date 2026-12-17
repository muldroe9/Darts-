import { useMemo, useState } from 'react';
import { OUT_LABEL } from '../../game/x01';
import { x01Stats } from '../../game/stats';
import { isBot, matchScore, modeLine, modeTitle, replay, shortDate, winnerOf } from '../../store/match';
import type { Match, Mode, Prefs } from '../../store/storage';
import { Sheet } from '../components/Controls';
import { Arrow, Bot, Logo } from '../components/Icons';

const SOON = ['Rond de klok', 'Shanghai', 'Killer', 'Bob’s 27', 'Dubbels', 'Scoren', 'Checkout 121'];

export function Home(props: {
  prefs: Prefs;
  current: Match | null;
  history: Match[];
  onQuickStart: () => void;
  onResume: () => void;
  onStop: () => void;
  onSetup: (mode: Mode) => void;
  onVsBot: () => void;
  onOpen: (id: string) => void;
}) {
  const { prefs, current, history } = props;
  const [confirmStop, setConfirmStop] = useState(false);
  const live = current && winnerOf(current) === null ? current : null;

  const totals = useMemo(() => {
    let finish = 0;
    let s180 = 0;
    for (const m of history) {
      if (m.mode !== 'x01') continue;
      const h = replay(m).history;
      m.players.forEach((_, p) => {
        if (isBot(m, p)) return;
        const st = x01Stats(h, p, m.config.outRule);
        finish = Math.max(finish, st.highestFinish);
        s180 += st.s180;
      });
    }
    return { matches: history.length, finish, s180 };
  }, [history]);

  const x = prefs.x01;
  const quickLine = [OUT_LABEL[x.outRule], x.setsToWin > 1 ? `first to ${x.setsToWin} sets` : `first to ${x.legsToWin} ${x.legsToWin === 1 ? 'leg' : 'legs'}`].join(' · ');

  return (
    <main className="screen">
      <header className="brand">
        <span className="brand__name x">
          <Logo />
          OCHE
        </span>
      </header>

      <div className="home">
        {live ? (
          <section aria-label="Lopende wedstrijd" className="section">
            <button type="button" className="hero press" onClick={props.onResume}>
              <span className="hero__kicker">Wedstrijd bezig</span>
              <span className="hero__big x num" style={{ fontSize: live.mode === 'x01' ? undefined : 56 }}>
                {modeTitle(live)}
              </span>
              <span className="hero__foot">
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span className="hero__title">{scoreLine(live)}</span>
                  <span className="hero__sub">Verder spelen · {modeLine(live)}</span>
                </span>
                <span className="hero__go">
                  <Arrow />
                </span>
              </span>
            </button>
            <div className="resume-actions">
              <button type="button" className="btn btn--ghost press" onClick={() => setConfirmStop(true)}>
                Wedstrijd stoppen
              </button>
            </div>
          </section>
        ) : (
          <div className="section">
            <button type="button" className="hero press" onClick={props.onQuickStart}>
              <span className="hero__kicker">Snel starten</span>
              <span className="hero__big x num">{x.start}</span>
              <span className="hero__foot">
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span className="hero__title">{prefs.players.join(' tegen ')}</span>
                  <span className="hero__sub">{quickLine}</span>
                </span>
                <span className="hero__go">
                  <Arrow />
                </span>
              </span>
            </button>
            <button type="button" className="vsbot press" onClick={props.onVsBot}>
              <span className="vsbot__icon">
                <Bot size={22} />
              </span>
              <span className="vsbot__text">
                <span className="vsbot__title">Tegen de computer</span>
                <span className="vsbot__sub">X01 · kies een niveau van 1 tot 10</span>
              </span>
              <Arrow size={18} />
            </button>
          </div>
        )}

        <section className="section" aria-labelledby="modes-title">
          <div className="section__head">
            <h2 className="section__title x" id="modes-title">
              Spellen
            </h2>
          </div>
          <div className="modes">
            <button type="button" className="mode press" onClick={() => props.onSetup('x01')}>
              <span className="mode__mark x num">501</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="mode__name">X01</span>
                <span className="mode__sub">301 tot 1001</span>
              </span>
            </button>
            <button type="button" className="mode press" onClick={() => props.onSetup('cricket')}>
              <span className="mode__mark x">C</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="mode__name">Cricket</span>
                <span className="mode__sub">15 tot 20 en bull</span>
              </span>
            </button>
          </div>
          <span className="label" style={{ margin: '6px 2px 0' }}>
            Binnenkort
          </span>
          <ul className="soon" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {SOON.map((s) => (
              <li key={s} className="soon__chip">
                {s}
              </li>
            ))}
          </ul>
        </section>

        <section className="section" aria-labelledby="stats-title">
          <div className="section__head">
            <h2 className="section__title x" id="stats-title">
              Jouw cijfers
            </h2>
            <span className="muted" style={{ fontSize: 14 }}>
              op dit toestel
            </span>
          </div>
          {history.length === 0 ? (
            <p className="empty" style={{ margin: 0 }}>
              Nog geen wedstrijden gespeeld. Na je eerste wedstrijd staan hier je gemiddelden, finishes en uitslagen.
            </p>
          ) : (
            <>
              <div className="tiles">
                <Tile value={String(totals.matches)} label="Wedstrijden" />
                <Tile value={totals.finish ? String(totals.finish) : '–'} label="Hoogste finish" />
                <Tile value={String(totals.s180)} label="180’s" />
              </div>
              <div className="recent">
                {history.slice(0, 8).map((m) => (
                  <button key={m.id} type="button" className="recent__row press" onClick={() => props.onOpen(m.id)}>
                    <span className="recent__main">
                      <span className="recent__who">{m.players.join(' – ')}</span>
                      <span className="recent__meta">
                        {modeTitle(m)} · {shortDate(m.finishedAt ?? m.startedAt)}
                      </span>
                    </span>
                    <span className="recent__score x num">{matchScore(m).join('–')}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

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

function Tile({ value, label }: { value: string; label: string }) {
  return (
    <div className="tile">
      <span className="tile__value x num">{value}</span>
      <span className="tile__label">{label}</span>
    </div>
  );
}

function scoreLine(m: Match): string {
  const score = matchScore(m);
  if (m.players.length === 2) return `${m.players[0]} ${score[0]}–${score[1]} ${m.players[1]}`;
  return m.players.map((p, i) => `${p} ${score[i]}`).join(' · ');
}

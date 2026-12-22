import { useMemo, useState } from 'react';
import { fmt2, fmtPct } from '../../game/stats';
import { MODE_NAME, headline, matchScore, modeTitle, shortDate, winnerOf } from '../../store/match';
import { botName, levelOf, persona, tier } from '../../game/bot';
import { botRecords, cricketTotals, gameTotals, myCricket, myX01, ownerIndex, x01Totals, type GameTotals } from '../../store/me';
import { BotFace } from '../components/Art';
import { isGameMode, TRAINING_MODES, type Match, type Prefs } from '../../store/storage';
import { AvgChart } from '../components/AvgChart';
import { Segmented } from '../components/Controls';
import { Arrow } from '../components/Icons';

type Period = 'all' | '30' | '7';
type Kind = 'x01' | 'cricket' | 'training' | 'party';

const KIND_TEXT: Record<Kind, string> = {
  x01: 'X01-wedstrijden',
  cricket: 'Cricket-wedstrijden',
  training: 'trainingen',
  party: 'partyspellen',
};
const kindOf = (m: Match): Kind =>
  isGameMode(m.mode) ? (TRAINING_MODES.includes(m.mode) ? 'training' : 'party') : m.mode === 'x01' ? 'x01' : 'cricket';

const PERIOD_TEXT: Record<Period, string> = { all: '', '30': ' in de laatste 30 dagen', '7': ' in de laatste 7 dagen' };

const PAGE = 30;

const when = (m: Match) => m.finishedAt ?? m.startedAt;

export function Stats(props: { prefs: Prefs; history: Match[]; onOpen: (id: string) => void }) {
  const { prefs, history } = props;
  const [mode, setMode] = useState<Kind>(() => {
    if (history.some((m) => m.mode === 'x01') || !history.length) return 'x01';
    return history.some((m) => m.mode === 'cricket') ? 'cricket' : 'training';
  });
  const [period, setPeriod] = useState<Period>('all');
  // The list grows by a page at a time: thousands of rows at once would make the screen slow.
  const [shown, setShown] = useState(PAGE);

  const list = useMemo(() => {
    const from = period === 'all' ? 0 : Date.now() - Number(period) * 24 * 3600 * 1000;
    return history.filter((m) => kindOf(m) === mode && when(m) >= from);
  }, [history, mode, period]);

  const x = useMemo(() => myX01(list, prefs.name), [list, prefs.name]);
  const c = useMemo(() => myCricket(list, prefs.name), [list, prefs.name]);
  const xt = useMemo(() => x01Totals(x), [x]);
  const ct = useMemo(() => cricketTotals(c), [c]);
  const games = mode === 'training' || mode === 'party';
  const gt = useMemo(() => (games ? gameTotals(list, prefs.name) : []), [games, list, prefs.name]);

  const points = games
    ? []
    : mode === 'x01'
      ? x
          .filter((r) => r.stats.darts > 0)
          .slice(0, 20)
          .reverse()
          .map((r) => ({ id: r.match.id, value: r.stats.average, label: shortDate(when(r.match)) }))
      : c
          .filter((r) => r.rounds > 0)
          .slice(0, 20)
          .reverse()
          .map((r) => ({ id: r.match.id, value: r.mpr, label: shortDate(when(r.match)) }));

  const perMatch = new Map<string, string>([
    ...x.map((r) => [r.match.id, `gem. ${fmt2(r.stats.average)}`] as const),
    ...c.map((r) => [r.match.id, `${fmt2(r.mpr)} marks per ronde`] as const),
  ]);

  const perLeg = (n: number) => (xt.legs ? fmt2(n / xt.legs) : '–');

  return (
    <main className="screen screen--tabs">
      <header className="page-head">
        <span className="hello__kicker">Op dit toestel</span>
        <h1 className="page-head__title x">Statistieken</h1>
      </header>

      {history.length === 0 ? (
        <p className="empty" style={{ marginTop: 22 }}>
          Nog geen wedstrijden. Na je eerste wedstrijd zie je hier je gemiddelde, je finishes en hoe je je ontwikkelt.
        </p>
      ) : (
        <div className="stats-page">
          <div className="filters">
            <Segmented<Kind>
              label="Spel"
              value={mode}
              options={[
                { value: 'x01', label: 'X01' },
                { value: 'cricket', label: 'Cricket' },
                { value: 'training', label: 'Training' },
                { value: 'party', label: 'Party' },
              ]}
              onChange={(m) => {
                setMode(m);
                setShown(PAGE);
              }}
            />
            <Segmented<Period>
              label="Periode"
              value={period}
              options={[
                { value: 'all', label: 'Alles' },
                { value: '30', label: '30 dagen' },
                { value: '7', label: '7 dagen' },
              ]}
              onChange={(v) => {
                setPeriod(v);
                setShown(PAGE);
              }}
            />
          </div>

          {list.length === 0 ? (
            <p className="empty">
              Geen {KIND_TEXT[mode]}
              {PERIOD_TEXT[period]}.
            </p>
          ) : games ? (
            gt.map((g) => <GameCard key={g.mode} g={g} />)
          ) : mode === 'x01' ? (
            <>
              <div className="tiles tiles--stats">
                <Tile value={xt.average !== null ? fmt2(xt.average) : '–'} label="Gemiddelde" big />
                <Tile value={xt.firstNine !== null ? fmt2(xt.firstNine) : '–'} label="Eerste 9" />
                <Tile value={xt.matches ? `${xt.wins}/${xt.matches}` : '–'} label="Gewonnen" />
                <Tile
                  value={fmtPct(xt.checkoutHits, xt.checkoutChances)}
                  label={xt.checkoutChances ? `Uitgooi · ${xt.checkoutHits} van ${xt.checkoutChances}` : 'Uitgooi'}
                />
                <Tile value={xt.highestFinish ? String(xt.highestFinish) : '–'} label="Hoogste finish" />
                <Tile value={xt.bestLeg !== null ? String(xt.bestLeg) : '–'} label="Beste leg (pijlen)" />
                <Tile value={xt.highestScore ? String(xt.highestScore) : '–'} label="Hoogste score" />
                <Tile
                  value={xt.dartsPerLeg !== null ? xt.dartsPerLeg.toFixed(1).replace('.', ',') : '–'}
                  label="Pijlen per gewonnen leg"
                />
              </div>

              <section className="card" aria-labelledby="scores-h">
                <div className="card__head">
                  <h2 className="card__title" id="scores-h">
                    Scores
                  </h2>
                  <span className="muted" style={{ fontSize: 13 }}>
                    {xt.legs} {xt.legs === 1 ? 'leg' : 'legs'}
                  </span>
                </div>
                <dl className="spread">
                  {(
                    [
                      ['60+', xt.s60],
                      ['100+', xt.s100],
                      ['140+', xt.s140],
                      ['180', xt.s180],
                    ] as const
                  ).map(([label, n]) => (
                    <div key={label} className="spread__item">
                      <dt className="spread__label">{label}</dt>
                      <dd className="spread__value x num">{n}</dd>
                      <dd className="spread__sub num">{perLeg(n)} per leg</dd>
                    </div>
                  ))}
                </dl>
              </section>
              {xt.finishes.size > 0 && <Finishes finishes={xt.finishes} />}
            </>
          ) : (
            <div className="tiles tiles--stats">
              <Tile value={ct.mpr !== null ? fmt2(ct.mpr) : '–'} label="Marks per ronde" big />
              <Tile value={ct.bestMpr !== null ? fmt2(ct.bestMpr) : '–'} label="Beste wedstrijd" />
              <Tile value={ct.matches ? `${ct.wins}/${ct.matches}` : '–'} label="Gewonnen" />
              <Tile value={String(ct.marks)} label="Marks totaal" />
            </div>
          )}

          {list.length > 0 && !games && <BotTable list={list} prefs={prefs} />}

          {list.length > 0 && !games && (
            <section className="card" aria-labelledby="chart-h">
              <div className="card__head">
                <h2 className="card__title" id="chart-h">
                  {mode === 'x01' ? 'Gemiddelde per wedstrijd' : 'Marks per ronde per wedstrijd'}
                </h2>
                {points.length > 1 && (
                  <span className="muted" style={{ fontSize: 13 }}>
                    laatste {points.length}
                  </span>
                )}
              </div>
              {points.length > 1 ? (
                <AvgChart
                  key={mode}
                  points={points}
                  name={mode === 'x01' ? 'Gemiddelde' : 'Marks per ronde'}
                  minSpan={mode === 'x01' ? 10 : 1}
                />
              ) : (
                <p className="hint" style={{ margin: 0 }}>
                  Na twee wedstrijden zie je hier hoe je je ontwikkelt.
                </p>
              )}
            </section>
          )}

          {list.length > 0 && (
            <section className="section" aria-labelledby="matches-h">
              <h2 className="section__title x" id="matches-h" style={{ margin: '0 2px' }}>
                Wedstrijden
              </h2>
              <div className="recent">
                {list.slice(0, shown).map((m) => {
                  const me = ownerIndex(m, prefs.name);
                  const w = winnerOf(m);
                  const outcome = me === null || w === null ? null : w === me ? 'won' : 'lost';
                  const score = matchScore(m);
                  const extra = isGameMode(m.mode) ? headline(m) : perMatch.get(m.id);
                  return (
                    <button key={m.id} type="button" className="recent__row press" onClick={() => props.onOpen(m.id)}>
                      {outcome && m.players.length > 1 && (
                        <span
                          className={`outcome outcome--${outcome} x`}
                          aria-label={outcome === 'won' ? 'Gewonnen' : 'Verloren'}
                        >
                          {outcome === 'won' ? 'W' : 'V'}
                        </span>
                      )}
                      <span className="recent__main">
                        <span className="recent__who">{m.players.join(' – ')}</span>
                        <span className="recent__meta num">
                          {modeTitle(m)} · {shortDate(when(m))}
                          {extra && ` · ${extra}`}
                        </span>
                      </span>
                      <span className="recent__score x num">{score.join('–')}</span>
                      <Arrow size={16} />
                    </button>
                  );
                })}
              </div>
              {list.length > shown && (
                <button type="button" className="btn btn--staal press" onClick={() => setShown((n) => n + PAGE * 3)}>
                  Meer tonen ({list.length - shown} over)
                </button>
              )}
            </section>
          )}
        </div>
      )}
    </main>
  );
}

/** Won and lost against each bot in these matches, from the bottom of the ladder up. */
function BotTable({ list, prefs }: { list: Match[]; prefs: Prefs }) {
  const { records } = useMemo(() => botRecords(list, prefs.name), [list, prefs.name]);
  const rows = [...records.entries()].sort((a, b) => levelOf(a[0]) - levelOf(b[0]) || a[0] - b[0]);
  if (!rows.length) return null;
  return (
    <section className="card" aria-labelledby="bots-h">
      <div className="card__head">
        <h2 className="card__title" id="bots-h">
          Tegen de bots
        </h2>
        <span className="muted" style={{ fontSize: 13 }}>
          gewonnen – verloren
        </span>
      </div>
      <ul className="botrec">
        {rows.map(([bot, r]) => (
          <li key={bot} className="botrec__row">
            <span className={`botrec__face tier-${tier(bot)}`} aria-hidden>
              <BotFace bot={bot} size={22} />
            </span>
            <span className="botrec__name">
              {botName(bot, prefs.botNames)}
              <span className="botrec__step num">
                trede {levelOf(bot)}
                {persona(bot).top ? ' · top' : ''}
              </span>
            </span>
            <span className={`botrec__score x num${r.won > r.lost ? ' botrec__score--up' : ''}`}>
              {r.won}–{r.lost}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tile({ value, label, big }: { value: string; label: string; big?: boolean }) {
  return (
    <div className={`tile${big ? ' tile--big' : ''}`}>
      <span className="tile__value x num">{value}</span>
      <span className="tile__label">{label}</span>
    </div>
  );
}

function GameCard({ g }: { g: GameTotals }) {
  const n = (v: number | null, digits = 0) => (v === null ? '–' : digits ? fmt2(v) : String(Math.round(v)));
  const tiles: [string, string][] =
    g.mode === 'clock'
      ? [
          [n(g.best), 'Snelst rond (pijlen)'],
          [n(g.average), 'Gemiddeld (pijlen)'],
          [fmtPct(g.hits, g.darts), 'Raak'],
        ]
      : g.mode === 'bobs27'
        ? [
            [n(g.best), 'Beste score'],
            [n(g.average), 'Gemiddeld'],
            [fmtPct(g.hits, g.darts), 'Dubbels raak'],
          ]
        : g.mode === 'checkout'
          ? [
              [n(g.best), 'Hoogste finish'],
              [fmtPct(g.hits, g.darts), 'Uitgegooid'],
              [n(g.average), 'Gem. hoogste'],
            ]
          : g.mode === 'scoring'
            ? [
                [g.best === null ? '–' : fmt2(g.best), 'Beste gemiddelde'],
                [g.average === null ? '–' : fmt2(g.average), 'Gemiddeld'],
                [g.top ? String(g.top) : '–', 'Hoogste beurt'],
              ]
            : g.mode === 'shanghai'
              ? [
                  [n(g.best), 'Meeste punten'],
                  [n(g.average), 'Gemiddeld'],
                  [fmtPct(g.hits, g.darts), 'Raak'],
                ]
              : [
                  [String(g.hits), 'Levens gepakt'],
                  [String(g.darts), 'Pijlen'],
                ];
  if (g.versus) tiles.push([`${g.wins}/${g.versus}`, 'Gewonnen']);
  return (
    <section className="card" aria-labelledby={`g-${g.mode}`}>
      <div className="card__head">
        <h2 className="card__title" id={`g-${g.mode}`}>
          {MODE_NAME[g.mode]}
        </h2>
        <span className="muted" style={{ fontSize: 13 }}>
          {g.played}× gespeeld
        </span>
      </div>
      <div className="tiles tiles--stats tiles--game">
        {tiles.map(([value, label]) => (
          <Tile key={label} value={value} label={label} />
        ))}
      </div>
    </section>
  );
}

const BANDS: [number, number, string][] = [
  [2, 40, '2–40'],
  [41, 80, '41–80'],
  [81, 100, '81–100'],
  [101, 130, '101–130'],
  [131, 170, '131–170'],
];

/** Which finishes the owner takes out, by range and the ones they hit most. */
function Finishes({ finishes }: { finishes: Map<number, number> }) {
  const total = [...finishes.values()].reduce((a, b) => a + b, 0);
  const bands = BANDS.map(([lo, hi, label]) => ({
    label,
    n: [...finishes].filter(([f]) => f >= lo && f <= hi).reduce((a, [, c]) => a + c, 0),
  }));
  const most = Math.max(...bands.map((b) => b.n), 1);
  const top = [...finishes].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 10);
  return (
    <section className="card" aria-labelledby="fin-h">
      <div className="card__head">
        <h2 className="card__title" id="fin-h">
          Finishes
        </h2>
        <span className="muted" style={{ fontSize: 13 }}>
          {total}× uitgegooid
        </span>
      </div>
      <dl className="bands">
        {bands.map((b) => (
          <div key={b.label} className="bands__row">
            <dt className="bands__label num">{b.label}</dt>
            <dd className="bands__bar" aria-hidden>
              <span style={{ width: `${(b.n / most) * 100}%` }} />
            </dd>
            <dd className="bands__n num">{b.n}</dd>
          </div>
        ))}
      </dl>
      <div>
        <span className="label">Vaakst</span>
        <ul className="fchips">
          {top.map(([f, c]) => (
            <li key={f} className="fchip">
              <span className="x num">{f}</span>
              {c > 1 && <span className="fchip__n num">{c}×</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

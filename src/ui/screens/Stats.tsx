import { useMemo, useState } from 'react';
import { fmt2, fmtPct } from '../../game/stats';
import { MODE_NAME, headline, matchScore, modeTitle, replay, shortDate, soloResult, winnerOf } from '../../store/match';
import { BOT_LEVELS, botName, tier } from '../../game/bot';
import {
  botRecords,
  cricketTotals,
  friendRecords,
  gameTotals,
  levelRecords,
  myCricket,
  myX01,
  ownerIndex,
  x01Totals,
  type GameTotals,
} from '../../store/me';
import { doubleTotals } from '../../store/doubles';
import { BotFace } from '../components/Art';
import { isGameMode, TRAINING_MODES, type CricketMatch, type Match, type Prefs, type X01Match } from '../../store/storage';
import { AvgChart } from '../components/AvgChart';
import { DoublesCard } from '../components/DoublesCard';
import { Segmented } from '../components/Controls';
import { Arrow, Chevron } from '../components/Icons';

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

/** A match stopped within its first leg says too little for a point in the chart. */
const charted = (m: X01Match | CricketMatch) => !m.stopped || replayLegs(m) > 0;
const replayLegs = (m: X01Match | CricketMatch) => (m.mode === 'x01' ? replay(m).legWinners.length : replay(m).legWinners.length);

const PAGE = 30;
const DAY = 24 * 3600 * 1000;

/** Fewer matches than this on either side say nothing about getting better. */
const MIN_TREND = 3;

const when = (m: Match) => m.finishedAt ?? m.startedAt;

export function Stats(props: { prefs: Prefs; history: Match[]; onOpen: (id: string) => void; onPlay: () => void }) {
  const { prefs, history } = props;
  const [mode, setMode] = useState<Kind>(() => {
    if (history.some((m) => m.mode === 'x01') || !history.length) return 'x01';
    return history.some((m) => m.mode === 'cricket') ? 'cricket' : 'training';
  });
  const [period, setPeriod] = useState<Period>('all');
  // The list grows by a page at a time: thousands of rows at once would make the screen slow.
  const [shown, setShown] = useState(PAGE);

  /** The matches in the period, and those in the same number of days before it. */
  const [list, before] = useMemo(() => {
    const kind = history.filter((m) => kindOf(m) === mode);
    if (period === 'all') return [kind, []];
    const from = Date.now() - Number(period) * DAY;
    return [kind.filter((m) => when(m) >= from), kind.filter((m) => when(m) < from && when(m) >= from - Number(period) * DAY)];
  }, [history, mode, period]);

  const x = useMemo(() => myX01(list, prefs.name), [list, prefs.name]);
  const c = useMemo(() => myCricket(list, prefs.name), [list, prefs.name]);
  const xt = useMemo(() => x01Totals(x), [x]);
  const ct = useMemo(() => cricketTotals(c), [c]);
  // The same totals over the period before, once both have enough matches to compare.
  const xb = useMemo(() => {
    const rows = myX01(before, prefs.name);
    return rows.length >= MIN_TREND && x.length >= MIN_TREND ? x01Totals(rows) : null;
  }, [before, prefs.name, x]);
  const cb = useMemo(() => {
    const rows = myCricket(before, prefs.name);
    return rows.length >= MIN_TREND && c.length >= MIN_TREND ? cricketTotals(rows) : null;
  }, [before, prefs.name, c]);
  const games = mode === 'training' || mode === 'party';
  const gt = useMemo(() => (games ? gameTotals(list, prefs.name) : []), [games, list, prefs.name]);

  const doubles = useMemo(() => (mode === 'training' ? doubleTotals(list, prefs.name) : []), [mode, list, prefs.name]);

  const points = games
    ? []
    : mode === 'x01'
      ? x
          .filter((r) => r.stats.darts > 0 && charted(r.match))
          .slice(0, 20)
          .reverse()
          .map((r) => ({ id: r.match.id, value: r.stats.average, label: shortDate(when(r.match)) }))
      : c
          .filter((r) => r.rounds > 0 && charted(r.match))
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
        <section className="blank">
          <h2 className="blank__title x">Nog geen wedstrijden</h2>
          <p className="hint">Na je eerste wedstrijd zie je hier je gemiddelde, je finishes en hoe je je ontwikkelt.</p>
          <button type="button" className="btn btn--volt press" onClick={props.onPlay}>
            Kies een spel
          </button>
        </section>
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
            <>
              {mode === 'training' && <DoublesCard doubles={doubles} />}
              {gt.map((g) => (
                <GameCard key={`${g.mode}${g.variant ?? ''}`} g={g} />
              ))}
            </>
          ) : mode === 'x01' ? (
            <>
              <div className="tiles tiles--stats">
                <Tile
                  value={xt.average !== null ? fmt2(xt.average) : '–'}
                  label="Gemiddelde"
                  trend={diff(xt.average, xb?.average)}
                  big
                />
                <Tile
                  value={xt.firstNine !== null ? fmt2(xt.firstNine) : '–'}
                  label="Eerste 9"
                  trend={diff(xt.firstNine, xb?.firstNine)}
                />
                <Tile value={xt.matches ? `${xt.wins}/${xt.matches}` : '–'} label="Gewonnen" />
                <Tile
                  value={fmtPct(xt.checkoutHits, xt.checkoutChances)}
                  label={xt.checkoutChances ? `Uitgooi · ${xt.checkoutHits} van ${xt.checkoutChances}` : 'Uitgooi'}
                  trend={diff(checkoutPct(xt), xb && checkoutPct(xb), 0, '%')}
                />
                <Tile value={xt.highestFinish ? String(xt.highestFinish) : '–'} label="Hoogste finish" />
                <Tile
                  value={xt.bestLeg !== null ? String(xt.bestLeg) : '–'}
                  label={xt.legStart ? `Beste leg ${xt.legStart} (pijlen)` : 'Beste leg (pijlen)'}
                />
                <Tile value={xt.highestScore ? String(xt.highestScore) : '–'} label="Hoogste score" />
                <Tile
                  value={xt.dartsPerLeg !== null ? xt.dartsPerLeg.toFixed(1).replace('.', ',') : '–'}
                  label={xt.legStart ? `Pijlen per leg ${xt.legStart}` : 'Pijlen per gewonnen leg'}
                />
              </div>
              {xb && <TrendNote period={period} />}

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
                      <dd
                        className="spread__value x num"
                        // From a thousand on the number has to give way to its tile.
                        style={
                          n > 999 ? { fontSize: `min(${64 / String(n).length}px, ${14.8 / String(n).length}vw)` } : undefined
                        }
                      >
                        {n}
                      </dd>
                      <dd className="spread__sub num">{perLeg(n)} per leg</dd>
                    </div>
                  ))}
                </dl>
              </section>
              {xt.finishes.size > 0 && <Finishes finishes={xt.finishes} />}
            </>
          ) : (
            <>
              <div className="tiles tiles--stats">
                <Tile value={ct.mpr !== null ? fmt2(ct.mpr) : '–'} label="Marks per ronde" trend={diff(ct.mpr, cb?.mpr, 2)} big />
                <Tile value={ct.bestMpr !== null ? fmt2(ct.bestMpr) : '–'} label="Beste wedstrijd" />
                <Tile value={ct.matches ? `${ct.wins}/${ct.matches}` : '–'} label="Gewonnen" />
                <Tile value={String(ct.marks)} label="Marks totaal" />
              </div>
              {cb && <TrendNote period={period} />}
            </>
          )}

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

          {list.length > 0 && !games && <FriendTable list={list} name={prefs.name} />}
          {list.length > 0 && !games && <BotTable list={list} prefs={prefs} />}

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
                  const alone = m.players.length === 1 ? soloResult(m) : null;
                  // Between two the owner comes first, so the score reads from their side.
                  const seats = m.players.map((_, i) => i);
                  if (seats.length === 2 && me === 1) seats.reverse();
                  const all = m.mode === 'clock' ? replay(m).darts : matchScore(m);
                  // In a group the place says more than a row of scores; in Killer only who was left counts.
                  const score = matchScore(m);
                  const place =
                    me === null || (m.mode === 'killer' && me !== w)
                      ? ''
                      : me === w
                        ? '1e'
                        : `${1 + score.filter((x, i) => i === w || x > score[me]).length}e`;
                  const extra = alone
                    ? [alone.unit, m.stopped && 'gestopt'].filter(Boolean).join(' · ')
                    : [isGameMode(m.mode) ? headline(m) : perMatch.get(m.id), m.stopped && 'gestopt'].filter(Boolean).join(' · ');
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
                        <span className="recent__who">{alone ? modeTitle(m) : seats.map((i) => m.players[i]).join(' – ')}</span>
                        <span className="recent__meta num">
                          {!alone && `${modeTitle(m)} · `}
                          {shortDate(when(m))}
                          {extra && ` · ${extra}`}
                        </span>
                      </span>
                      <span className="recent__score x num">
                        {alone ? alone.value : seats.length > 2 && w !== null ? place : seats.map((i) => all[i]).join('–')}
                      </span>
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

const checkoutPct = (t: { checkoutHits: number; checkoutChances: number }) =>
  t.checkoutChances ? (t.checkoutHits / t.checkoutChances) * 100 : null;

/** "+2,3" against the period before; nothing when either has no number. */
function diff(now: number | null, then: number | null | undefined, digits = 1, unit = ''): { text: string; up: boolean } | null {
  if (now === null || then === null || then === undefined) return null;
  // The difference of the numbers as shown would be off by the rounding, so round once, at the end.
  const d = Number((now - then).toFixed(digits));
  const size = Math.abs(d).toFixed(digits).replace('.', ',');
  return { text: `${d > 0 ? '+' : d < 0 ? '−' : ''}${size}${unit}`, up: d > 0 };
}

function TrendNote({ period }: { period: Period }) {
  return <p className="hint trend-note">+ en − zijn het verschil met de {period} dagen ervoor.</p>;
}

/** Won and lost against each other person, with both averages over those matches. */
function FriendTable({ list, name }: { list: Match[]; name: string }) {
  const friends = useMemo(() => friendRecords(list, name), [list, name]);
  if (!friends.length) return null;
  return (
    <section className="card" aria-labelledby="friends-h">
      <div className="card__head">
        <h2 className="card__title" id="friends-h">
          Tegen vrienden
        </h2>
        <span className="muted" style={{ fontSize: 13 }}>
          gewonnen – verloren
        </span>
      </div>
      <ul className="botrec">
        {friends.map((f) => (
          <li key={f.name} className="botrec__level botrec__friend">
            <span className="botrec__name">
              <span className="botrec__who">{f.name}</span>
              <span className="botrec__step num">
                {list[0].mode === 'x01' ? 'gem.' : 'marks per ronde'} {fmt2(f.mine)} tegen {fmt2(f.theirs)}
              </span>
            </span>
            <Score r={f} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Won and lost per average, from the bottom of the ladder up; a row opens to show who they were. */
function BotTable({ list, prefs }: { list: Match[]; prefs: Prefs }) {
  const levels = useMemo(() => levelRecords(botRecords(list, prefs.name).records), [list, prefs.name]);
  const [open, setOpen] = useState<number | null>(null);
  if (!levels.length) return null;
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
        {levels.map((l) => {
          const on = open === l.level;
          return (
            <li key={l.level} className="botrec__level">
              <button type="button" className="botrec__row press" aria-expanded={on} onClick={() => setOpen(on ? null : l.level)}>
                <span className="botrec__name">
                  Gemiddelde {BOT_LEVELS[l.level - 1].average}
                  <span className="botrec__step num">
                    {l.bots.length === 1 ? '1 tegenstander' : `${l.bots.length} tegenstanders`}
                  </span>
                </span>
                <Score r={l} />
                <Chevron size={16} />
              </button>
              {on && (
                <ul className="botrec__bots">
                  {l.bots.map(([bot, r]) => (
                    <li key={bot} className="botrec__bot">
                      <span className={`botrec__face tier-${tier(bot)}`} aria-hidden>
                        <BotFace bot={bot} size={20} />
                      </span>
                      <span className="botrec__name">{botName(bot, prefs.botNames)}</span>
                      <Score r={r} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Score({ r }: { r: { won: number; lost: number } }) {
  return (
    <span className={`botrec__score x num${r.won > r.lost ? ' botrec__score--up' : ''}`}>
      {r.won}–{r.lost}
    </span>
  );
}

function Tile(props: { value: string; label: string; big?: boolean; trend?: { text: string; up: boolean } | null }) {
  const { value, label, big, trend } = props;
  return (
    <div className={`tile${big ? ' tile--big' : ''}`}>
      <span className="tile__top">
        <span className="tile__value x num">{value}</span>
        {trend && <span className={`tile__trend num${trend.up ? ' tile__trend--up' : ''}`}>{trend.text}</span>}
      </span>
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
    <section className="card" aria-labelledby={`g-${g.mode}${g.variant ?? ''}`}>
      <div className="card__head">
        <h2 className="card__title" id={`g-${g.mode}${g.variant ?? ''}`}>
          {MODE_NAME[g.mode]}
          {g.variant && (g.variant === 'double' ? ' · dubbels' : ' · triples')}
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

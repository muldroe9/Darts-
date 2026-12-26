import { useMemo, useState, type ReactNode } from 'react';
import { fmt2, fmtPct } from '../../game/stats';
import { MODE_NAME, headline, matchScore, modeTitle, replay, shortDate, soloResult, winnerOf } from '../../store/match';
import { BOT_LEVELS, botName, tier } from '../../game/bot';
import {
  botRecords,
  cricketTotals,
  friendRecords,
  gameTotals,
  initials,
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
import type { Goals } from '../../store/progress';
import { ProgressCard } from '../components/ProgressCard';
import { DoublesCard } from '../components/DoublesCard';
import { Segmented } from '../components/Controls';
import { Chevron } from '../components/Icons';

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

const PAGE = 10;
const DAY = 24 * 3600 * 1000;

/** Fewer matches than this on either side say nothing about getting better. */
const MIN_TREND = 3;

const when = (m: Match) => m.finishedAt ?? m.startedAt;

const monthFmt = new Intl.DateTimeFormat('nl-NL', { month: 'long', year: 'numeric' });

/** The matches in the order they come, under the month they were played in. */
function byMonth(list: Match[]): [string, Match[]][] {
  const out: [string, Match[]][] = [];
  for (const m of list) {
    const month = monthFmt.format(when(m));
    if (out[out.length - 1]?.[0] === month) out[out.length - 1][1].push(m);
    else out.push([month, [m]]);
  }
  return out;
}

export function Stats(props: {
  prefs: Prefs;
  history: Match[];
  onOpen: (id: string) => void;
  onPlay: () => void;
  onGoals: (g: Goals) => void;
}) {
  const { prefs, history } = props;
  const [picked, setMode] = useState<Kind | null>(null);
  // Until one is picked: the first kind that was played, also when the history comes in after the screen.
  const played = (['x01', 'cricket', 'training', 'party'] as const).find((k) => history.some((m) => kindOf(m) === k));
  const mode = picked ?? played ?? 'x01';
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

  // The whole history, for the goal; in the list above when no period is chosen.
  const allX = useMemo(
    () => myX01(history, prefs.name).filter((r) => r.stats.darts > 0 && charted(r.match)),
    [history, prefs.name],
  );
  const allC = useMemo(
    () => myCricket(history, prefs.name).filter((r) => r.rounds > 0 && charted(r.match)),
    [history, prefs.name],
  );
  const inPeriod = useMemo(() => new Set(list), [list]);

  const perMatch = new Map<string, string>([
    ...x.map((r) => [r.match.id, `gem. ${fmt2(r.stats.average)}`] as const),
    ...c.map((r) => [r.match.id, `${fmt2(r.mpr)} per ronde`] as const),
  ]);

  const than = (d: ReturnType<typeof diff>) => d && { ...d, than: `t.o.v. de ${period} dagen ervoor` };
  const perLeg = (n: number) => (xt.legs ? fmt2(n / xt.legs) : '–');

  return (
    <main className="screen screen--tabs screen--stats">
      <header className="page-head">
        <span className="hello__kicker">{prefs.name.trim() || 'Op dit toestel'}</span>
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
            <div className="filters__row">
              <span className="filters__count num">
                {list.length} {games ? 'keer gespeeld' : list.length === 1 ? 'wedstrijd' : 'wedstrijden'}
              </span>
              <Segmented<Period>
                label="Periode"
                quiet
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
          </div>

          {list.length === 0 ? (
            <p className="empty">
              Geen {KIND_TEXT[mode]}
              {PERIOD_TEXT[period]}.
            </p>
          ) : games ? (
            <>
              {mode === 'training' && <DoublesCard doubles={doubles} />}
              <div className="pair">
                {gt.map((g) => (
                  <GameCard key={`${g.mode}${g.variant ?? ''}`} g={g} />
                ))}
              </div>
            </>
          ) : mode === 'x01' ? (
            <>
              <ProgressCard
                key="x01"
                kind="x01"
                value={xt.average}
                trend={than(diff(xt.average, xb?.average))}
                rows={allX.filter((r) => inPeriod.has(r.match))}
                all={allX}
                whole={period === 'all'}
                at={(r) => when(r.match)}
                valueOf={(rows) => x01Totals(rows).average}
                goal={prefs.goals.x01}
                onGoal={(x01) => props.onGoals({ ...prefs.goals, x01 })}
              />
              <div className="pair">
                <section className="card" aria-label="Kerncijfers">
                  <dl className="figs">
                    <Fig
                      label="Eerste 9"
                      value={xt.firstNine !== null ? fmt2(xt.firstNine) : '–'}
                      trend={diff(xt.firstNine, xb?.firstNine)}
                    />
                    <Fig
                      label={xt.legStart ? `Pijlen per leg ${xt.legStart}` : 'Pijlen per leg'}
                      value={xt.dartsPerLeg !== null ? xt.dartsPerLeg.toFixed(1).replace('.', ',') : '–'}
                    />
                    <Share label="Gewonnen" n={xt.wins} of={xt.matches} />
                    <Share
                      label="Uitgooi"
                      n={xt.checkoutHits}
                      of={xt.checkoutChances}
                      trend={diff(checkoutPct(xt), xb && checkoutPct(xb), 0, '%')}
                    />
                  </dl>
                </section>
                <section className="card" aria-labelledby="best-h">
                  <h2 className="card__title x" id="best-h">
                    Records
                  </h2>
                  <dl className="lines">
                    <Line label="Hoogste finish" value={xt.highestFinish ? String(xt.highestFinish) : '–'} />
                    <Line label="Hoogste score" value={xt.highestScore ? String(xt.highestScore) : '–'} />
                    <Line
                      label={xt.legStart ? `Beste leg ${xt.legStart}` : 'Beste leg'}
                      value={xt.bestLeg !== null ? String(xt.bestLeg) : '–'}
                      unit={xt.bestLeg !== null ? 'pijlen' : ''}
                    />
                    <Line label="Beste gemiddelde" value={xt.bestAverage !== null ? fmt2(xt.bestAverage) : '–'} />
                  </dl>
                </section>
              </div>

              <div className="pair">
                <section className="card" aria-labelledby="scores-h">
                  <div className="card__head">
                    <h2 className="card__title x" id="scores-h">
                      Scores
                    </h2>
                    <span className="card__side num">
                      {xt.legs} {xt.legs === 1 ? 'leg' : 'legs'}
                    </span>
                  </div>
                  <Columns
                    columns={(
                      [
                        ['60+', xt.s60],
                        ['100+', xt.s100],
                        ['140+', xt.s140],
                        ['180', xt.s180],
                      ] as const
                    ).map(([label, n]) => ({ label, n, sub: `${perLeg(n)} per leg` }))}
                  />
                </section>
                {xt.finishes.size > 0 && <Finishes finishes={xt.finishes} />}
              </div>
            </>
          ) : (
            <>
              <ProgressCard
                key="cricket"
                kind="cricket"
                value={ct.mpr}
                trend={than(diff(ct.mpr, cb?.mpr, 2))}
                rows={allC.filter((r) => inPeriod.has(r.match))}
                all={allC}
                whole={period === 'all'}
                at={(r) => when(r.match)}
                valueOf={(rows) => cricketTotals(rows).mpr}
                goal={prefs.goals.cricket}
                onGoal={(cricket) => props.onGoals({ ...prefs.goals, cricket })}
              />
              <section className="card" aria-label="Kerncijfers">
                <dl className="figs figs--3">
                  <Fig label="Beste" value={ct.bestMpr !== null ? fmt2(ct.bestMpr) : '–'} />
                  <Fig label="Marks totaal" value={String(ct.marks)} />
                  <Share label="Gewonnen" n={ct.wins} of={ct.matches} />
                </dl>
              </section>
            </>
          )}

          {list.length > 0 && !games && (
            <div className="pair pair--top">
              <FriendTable list={list} name={prefs.name} />
              <BotTable list={list} prefs={prefs} />
            </div>
          )}

          {list.length > 0 && (
            <section className="section" aria-labelledby="matches-h">
              <h2 className="card__title x" id="matches-h">
                Wedstrijden
              </h2>
              {byMonth(list.slice(0, shown)).map(([month, rows]) => (
                <div key={month} className="recent">
                  <h3 className="recent__month">{month}</h3>
                  {rows.map((m) => {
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
                    const about = isGameMode(m.mode) ? headline(m) : perMatch.get(m.id);
                    // From the owner's side only the others need naming.
                    const who = me === null ? seats : seats.filter((i) => i !== me);
                    return (
                      <button key={m.id} type="button" className="recent__row press" onClick={() => props.onOpen(m.id)}>
                        {outcome && m.players.length > 1 && (
                          <span className={`wl wl--${outcome} x`} aria-label={outcome === 'won' ? 'Gewonnen' : 'Verloren'}>
                            {outcome === 'won' ? 'W' : 'V'}
                          </span>
                        )}
                        <span className="recent__main">
                          <span className="recent__who">{alone ? modeTitle(m) : who.map((i) => m.players[i]).join(' – ')}</span>
                          <span className="recent__meta num">
                            {[shortDate(when(m)), !alone && modeTitle(m), m.stopped && 'gestopt'].filter(Boolean).join(' · ')}
                          </span>
                        </span>
                        <span className="recent__end">
                          <span className="recent__score x num">
                            {alone ? alone.value : seats.length > 2 && w !== null ? place : seats.map((i) => all[i]).join('–')}
                          </span>
                          <span className="recent__meta num">{alone ? alone.unit : about}</span>
                        </span>
                        <Chevron size={16} />
                      </button>
                    );
                  })}
                </div>
              ))}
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

/** Won and lost against each other person, with both averages over those matches. */
function FriendTable({ list, name }: { list: Match[]; name: string }) {
  const friends = useMemo(() => friendRecords(list, name), [list, name]);
  if (!friends.length) return null;
  return (
    <section className="card" aria-labelledby="friends-h">
      <div className="card__head">
        <h2 className="card__title x" id="friends-h">
          Tegen vrienden
        </h2>
        <span className="card__side num">gewonnen – verloren</span>
      </div>
      <ul className="botrec">
        {friends.map((f) => (
          <li key={f.name} className="botrec__level botrec__friend">
            <span className="botrec__face" aria-hidden>
              {initials(f.name)}
            </span>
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
        <h2 className="card__title x" id="bots-h">
          Tegen de bots
        </h2>
        <span className="card__side num">gewonnen – verloren</span>
      </div>
      <ul className="botrec">
        {levels.map((l) => {
          const on = open === l.level;
          return (
            <li key={l.level} className="botrec__level">
              <button type="button" className="botrec__row press" aria-expanded={on} onClick={() => setOpen(on ? null : l.level)}>
                <span className={`botrec__face tier-${tier(l.bots[0][0])}`} aria-hidden>
                  <BotFace bot={l.bots[0][0]} size={22} />
                </span>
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
    <span className="botrec__score x num">
      {r.won}–{r.lost}
      <span className="meter" aria-hidden>
        <span style={{ width: `${(r.won / (r.won + r.lost || 1)) * 100}%` }} />
      </span>
    </span>
  );
}

type Trend = { text: string; up: boolean } | null;

/** One number in a card of them. */
function Fig(props: { label: string; value: string; trend?: Trend; children?: ReactNode }) {
  const { label, value, trend } = props;
  return (
    <div className="fig">
      <dt className="fig__label">{label}</dt>
      <dd className="fig__value x num">
        {value}
        {trend && <span className={`delta${trend.up ? ' delta--up' : ''}`}>{trend.text}</span>}
      </dd>
      {props.children}
    </div>
  );
}

/** A part of a whole: the percentage, the bar and what it was counted from. */
function Share({ label, n, of, trend }: { label: string; n: number; of: number; trend?: Trend }) {
  return (
    <Fig label={label} value={fmtPct(n, of)} trend={trend}>
      <dd className="meter" aria-hidden>
        <span style={{ width: `${of ? (n / of) * 100 : 0}%` }} />
      </dd>
      {of > 0 && (
        <dd className="fig__sub num">
          {n} van {of}
        </dd>
      )}
    </Fig>
  );
}

function Line({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="lines__row">
      <dt>{label}</dt>
      <dd className="num">
        <span className="x">{value}</span>
        {unit && <span className="lines__unit">{unit}</span>}
      </dd>
    </div>
  );
}

/** Counts side by side, each with its number on top. */
function Columns({ columns }: { columns: { label: string; n: number; sub?: string }[] }) {
  const most = Math.max(...columns.map((c) => c.n), 1);
  return (
    <dl className="cols">
      {columns.map((c) => (
        <div key={c.label} className="cols__col">
          <dt className="cols__label num">{c.label}</dt>
          <dd className="cols__plot">
            <span className="cols__n x num">{c.n}</span>
            <span className="cols__bar" style={{ height: `${(c.n / most) * 100}%` }} aria-hidden />
          </dd>
          {c.sub && <dd className="cols__sub num">{c.sub}</dd>}
        </div>
      ))}
    </dl>
  );
}

function GameCard({ g }: { g: GameTotals }) {
  const n = (v: number | null, digits = 0) => (v === null ? '–' : digits ? fmt2(v) : String(Math.round(v)));
  const tiles: [string, string][] =
    g.mode === 'clock'
      ? [
          [n(g.best), 'Minste pijlen'],
          [n(g.average), 'Gemiddeld'],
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
                [g.best === null ? '–' : fmt2(g.best), 'Beste'],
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
        <h2 className="card__title x" id={`g-${g.mode}${g.variant ?? ''}`}>
          {MODE_NAME[g.mode]}
          {g.variant && (g.variant === 'double' ? ' · dubbels' : ' · triples')}
        </h2>
        <span className="card__side num">{g.played}× gespeeld</span>
      </div>
      <dl className={`figs${tiles.length === 3 ? ' figs--3' : ''}`}>
        {tiles.map(([value, label]) => (
          <Fig key={label} value={value} label={label} />
        ))}
      </dl>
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
  const top = [...finishes].sort((a, b) => b[1] - a[1] || b[0] - a[0]).slice(0, 6);
  return (
    <section className="card" aria-labelledby="fin-h">
      <div className="card__head">
        <h2 className="card__title x" id="fin-h">
          Finishes
        </h2>
        <span className="card__side num">{total}× uitgegooid</span>
      </div>
      <Columns columns={bands} />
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

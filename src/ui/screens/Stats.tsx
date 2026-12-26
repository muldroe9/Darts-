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
  versus,
  type GameTotals,
  type MyX01,
  type X01Totals,
} from '../../store/me';
import { doubleTotals } from '../../store/doubles';
import { AimArt, BotFace, ClockArt, TriArt } from '../components/Art';
import { Photo } from '../components/Photo';
import { RunUp } from '../components/Live';
import { useSeen } from '../useSeen';
import { isGameMode, TRAINING_MODES, type CricketMatch, type Match, type Prefs, type X01Match } from '../../store/storage';
import type { Goals } from '../../store/progress';
import { ProgressCard } from '../components/ProgressCard';
import { DoublesCard } from '../components/DoublesCard';
import { CardCourse, Cells, Columns, Split, StatTiles, WinCard, type Cell, type Stat } from '../components/StatBlocks';
import { diff, pointsOf, stepFor, type Trend } from '../course';
import { Segmented } from '../components/Controls';
import { BoltIcon, Chevron, CrownIcon, FinishIcon } from '../components/Icons';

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

const PAGE = 5;
const MORE = 25;
const DAY = 24 * 3600 * 1000;

/** Fewer matches than this on either side say nothing about getting better. */
const MIN_TREND = 3;

const when = (m: Match) => m.finishedAt ?? m.startedAt;

/** The day, and once it is not this year the month and year. */
const day = (t: number) => (new Date(t).getFullYear() === new Date().getFullYear() ? shortDate(t) : oldFmt.format(t));
const oldFmt = new Intl.DateTimeFormat('nl-NL', { month: 'short', year: 'numeric' });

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
  const gb = useMemo(() => (games ? gameTotals(before, prefs.name) : []), [games, before, prefs.name]);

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
    ...x.map((r) => [r.match.id, `3-darts gem. ${fmt2(r.stats.average)}`] as const),
    ...c.map((r) => [r.match.id, `${fmt2(r.mpr)} per ronde`] as const),
  ]);

  const whole = period === 'all';
  const than = (d: Trend | null) => d && { ...d, than: `t.o.v. ${period} dagen ervoor` };
  const perLeg = (n: number) => (xt.legs ? fmt2(n / xt.legs) : '–');
  const lineX = allX.filter((r) => inPeriod.has(r.match));
  const statsX = xStats(x01Lines(lineX, xt), xt, xb && x01Totals(sameStart(myX01(before, prefs.name), xt.start)), xb, whole);
  /** A record with the day it was set, that opens the match. */
  const record = (label: string, value: string, m: Match | null, unit?: string, icon?: ReactNode): Cell => ({
    icon,
    label,
    value,
    sub: m && [unit, day(when(m))].filter(Boolean).join(' · '),
    onOpen: m ? () => props.onOpen(m.id) : undefined,
  });

  return (
    <main className="screen screen--tabs screen--stats">
      <header className="page-head">
        <h1 className="page-head__title x">Statistieken</h1>
      </header>

      {history.length === 0 ? (
        <section className="blank blank--photo">
          <Photo of="x01" />
          <h2 className="blank__title x">Nog geen wedstrijden</h2>
          <p className="hint">Na je eerste wedstrijd zie je hier je 3-darts gemiddelde, je finishes en hoe je je ontwikkelt.</p>
          <button type="button" className="btn btn--volt press" onClick={props.onPlay}>
            Kies een spel
          </button>
        </section>
      ) : (
        <div className="stats-page">
          <div className="filters">
            <Segmented<Kind>
              label="Spel"
              tabs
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
              <section className="card hero hero--count" aria-label="Gespeeld">
                <Photo of={mode} />
                <div className="hero__top">
                  <h2 className="hero__name">
                    {
                      (mode === 'training' ? ['Training', 'Trainingen'] : ['Partyspel', 'Partyspellen'])[
                        list.length === 1 ? 0 : 1
                      ]
                    }
                  </h2>
                  <p className="hero__value x num">
                    <RunUp value={list.length} format={(n) => String(Math.round(n))} />
                  </p>
                </div>
              </section>
              {mode === 'training' && <DoublesCard doubles={doubles} />}
              <div className="pair pair--apart">
                {gt.map((g) => (
                  <GameCard
                    key={`${g.mode}${g.variant ?? ''}${period}`}
                    g={g}
                    stat={gameStat(
                      g,
                      gb.find((b) => b.mode === g.mode && b.variant === g.variant),
                      whole,
                    )}
                    onOpen={props.onOpen}
                  />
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
                rows={lineX}
                all={allX}
                whole={whole}
                at={at}
                valueOf={(rows) => x01Totals(rows).average}
                goal={prefs.goals.x01}
                onGoal={(x01) => props.onGoals({ ...prefs.goals, x01 })}
              />
              <StatTiles key={period} stats={statsX} />
              <div className="pair group">
                {xt.matches > 0 && <WinCard wins={xt.wins} matches={xt.matches} last={form(x)} />}
                {(xt.bestAverage !== null || xt.highestFinish > 0) && (
                  <section className="card gold" aria-labelledby="best-h">
                    <h2 className="card__title x" id="best-h">
                      Records
                    </h2>
                    <Cells
                      cells={[
                        record(
                          'Hoogste finish',
                          xt.highestFinish ? String(xt.highestFinish) : '–',
                          xt.recordIn.finish,
                          undefined,
                          <FinishIcon size={24} />,
                        ),
                        record(
                          xt.legStart ? `Beste leg ${xt.legStart}` : 'Beste leg',
                          xt.bestLeg !== null ? String(xt.bestLeg) : '–',
                          xt.recordIn.leg,
                          'pijlen',
                          <BoltIcon size={24} />,
                        ),
                        record(
                          'Beste 3-darts gem.',
                          xt.bestAverage !== null ? fmt2(xt.bestAverage) : '–',
                          xt.recordIn.average,
                          undefined,
                          <CrownIcon size={24} />,
                        ),
                      ]}
                    />
                  </section>
                )}
              </div>
              <div className="pair group">
                {xt.tries.size > 0 && <Finishes hits={xt.finishes} tries={xt.tries} />}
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
                    items={(
                      [
                        ['60–99', xt.s60],
                        ['100–139', xt.s100],
                        ['140–179', xt.s140],
                        ['180', xt.s180],
                      ] as const
                    ).map(([label, value]) => ({ label, value, sub: `${perLeg(value)}/leg` }))}
                  />
                </section>
              </div>
              <Opponents key={`x${period}`} list={list} prefs={prefs} onOpen={props.onOpen} />
            </>
          ) : (
            <>
              <ProgressCard
                key="cricket"
                kind="cricket"
                value={ct.mpr}
                trend={than(diff(ct.mpr, cb?.mpr, { digits: 2 }))}
                rows={allC.filter((r) => inPeriod.has(r.match))}
                all={allC}
                whole={whole}
                at={at}
                valueOf={(rows) => cricketTotals(rows).mpr}
                goal={prefs.goals.cricket}
                onGoal={(cricket) => props.onGoals({ ...prefs.goals, cricket })}
              />
              <div className="pair group">
                {ct.matches > 0 && <WinCard wins={ct.wins} matches={ct.matches} last={form(c)} />}
                {ct.topVisit > 0 && (
                  <section className="card gold" aria-labelledby="best-h">
                    <h2 className="card__title x" id="best-h">
                      Records
                    </h2>
                    <Cells
                      cells={[
                        record('Beste beurt', String(ct.topVisit), ct.topVisitIn, 'marks', <FinishIcon size={24} />),
                        record(
                          'Beste leg',
                          ct.bestLeg !== null ? String(ct.bestLeg) : '–',
                          ct.bestLegIn,
                          'rondes',
                          <BoltIcon size={24} />,
                        ),
                        record(
                          'Per ronde',
                          ct.bestMpr !== null ? fmt2(ct.bestMpr) : '–',
                          ct.bestIn,
                          undefined,
                          <CrownIcon size={24} />,
                        ),
                      ]}
                    />
                  </section>
                )}
              </div>
              {ct.rounds > 0 && (
                <section className="card group" aria-labelledby="visits-h">
                  <div className="card__head">
                    <h2 className="card__title x" id="visits-h">
                      Marks per beurt
                    </h2>
                    <span className="card__side num">
                      {ct.rounds} {ct.rounds === 1 ? 'beurt' : 'beurten'}
                    </span>
                  </div>
                  <Columns
                    items={['3–4', '5–6', '7–8', '9'].map((label, i) => ({
                      label,
                      value: ct.bands[i],
                      sub: fmtPct(ct.bands[i], ct.rounds),
                    }))}
                  />
                </section>
              )}
              <Opponents key={`c${period}`} list={list} prefs={prefs} onOpen={props.onOpen} />
            </>
          )}

          {list.length > 0 && (
            <section className="section" aria-labelledby="matches-h">
              <div className="card__head">
                <h2 className="card__title x" id="matches-h">
                  Wedstrijden
                </h2>
                {/* For the games the number leads the page. */}
                {!games && <span className="card__side num">{list.length} gespeeld</span>}
              </div>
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
                <button type="button" className="btn btn--staal press" onClick={() => setShown((n) => n + MORE)}>
                  Meer tonen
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

const at = (r: { match: Match }) => when(r.match);

/** The last matches that count as won or lost, oldest first. */
const form = (rows: { match: Match; won: boolean }[]) =>
  rows
    .filter((r) => versus(r.match))
    .slice(0, 5)
    .map((r) => r.won)
    .reverse();

const sameStart = (rows: MyX01[], start: number | null) => rows.filter((r) => r.match.config.start === start);

const oneDigit = (n: number) => n.toFixed(1).replace('.', ',');
const percent = (n: number) => `${Math.round(n)}%`;

/** With fewer darts at a double than this, a percentage is luck. */
const MIN_CHANCES = 3;

/** The course of each key figure. */
function x01Lines(rows: MyX01[], total: X01Totals) {
  return {
    nine: { rows, of: (r: MyX01[]) => x01Totals(r).firstNine },
    out: {
      rows,
      of: (r: MyX01[]) => {
        const t = x01Totals(r);
        return t.checkoutChances >= MIN_CHANCES ? checkoutPct(t) : null;
      },
    },
    // Legs from another start score would jump up and down for no reason.
    leg: { rows: sameStart(rows, total.start), of: (r: MyX01[]) => x01Totals(r).dartsPerLeg },
  };
}

/** The rows of key figures: the number, its course and what it did against the period before. */
function xStats(
  lines: ReturnType<typeof x01Lines>,
  now: X01Totals,
  thenSame: X01Totals | null,
  then: X01Totals | null,
  whole: boolean,
): Stat[] {
  const by = stepFor(lines.nine.rows, at, whole);
  const stat = (
    id: keyof typeof lines,
    label: string,
    value: number | null,
    was: number | null | undefined,
    minSpan: number,
    format: (n: number) => string,
    how: Parameters<typeof diff>[2] = {},
  ): Stat => {
    const points = pointsOf(lines[id].rows, at, lines[id].of, by);
    // Without a period before it: from the first week or month to the last.
    const course = by !== 'match' && points.length > 1 ? diff(points[points.length - 1].value, points[0].value, how) : null;
    return { id, label, value, points, by, trend: whole ? course : diff(value, was, how), less: how.less, minSpan, format };
  };
  return [
    stat('nine', 'Eerste 9', now.firstNine, then?.firstNine, 10, fmt2),
    stat('out', 'Uitgooi', checkoutPct(now), then && checkoutPct(then), 20, percent, { digits: 0, unit: '%' }),
    stat(
      'leg',
      now.legStart ? `Pijlen per leg ${now.legStart}` : 'Pijlen per leg',
      now.dartsPerLeg,
      thenSame?.dartsPerLeg,
      6,
      oneDigit,
      { less: true },
    ),
  ];
}

/** How many matches a row opens to; the rest are in the list below. */
const LAST = 5;

/** Won and lost against each other person, and against the bots together; a row opens for what is behind it. */
function Opponents({ list, prefs, onOpen }: { list: Match[]; prefs: Prefs; onOpen: (id: string) => void }) {
  const friends = useMemo(() => friendRecords(list, prefs.name), [list, prefs.name]);
  const levels = useMemo(() => levelRecords(botRecords(list, prefs.name).records), [list, prefs.name]);
  const [open, setOpen] = useState<string | null>(null);
  if (!friends.length && !levels.length) return null;
  const toggle = (key: string) => setOpen((o) => (o === key ? null : key));
  const bots = levels.reduce((n, l) => ({ won: n.won + l.won, lost: n.lost + l.lost }), { won: 0, lost: 0 });
  return (
    <section className="section" aria-labelledby="foes-h">
      <div className="card__head">
        <h2 className="card__title x" id="foes-h">
          Tegenstanders
        </h2>
      </div>
      <ul className="card botrec">
        {friends.map((f) => (
          <li key={f.name} className="botrec__level">
            <button type="button" className="botrec__row press" aria-expanded={open === f.name} onClick={() => toggle(f.name)}>
              <span className="botrec__face" aria-hidden>
                {initials(f.name)}
              </span>
              <span className="botrec__name">
                <span className="botrec__who">{f.name}</span>
                <span className="botrec__step num">
                  {list[0].mode === 'x01' ? '3-darts gem. ' : ''}
                  {fmt2(f.mine)} tegen {fmt2(f.theirs)}
                </span>
              </span>
              <Score r={f} />
              <Chevron size={16} />
              <Split won={f.won} lost={f.lost} />
            </button>
            {open === f.name && (
              <ul className="botrec__bots">
                {duels(list, prefs.name, f.name).map(({ match, me, won }) => {
                  const score = matchScore(match);
                  return (
                    <li key={match.id}>
                      <button type="button" className="botrec__bot press" onClick={() => onOpen(match.id)}>
                        <span className={`wl wl--${won ? 'won' : 'lost'} x`} aria-label={won ? 'Gewonnen' : 'Verloren'}>
                          {won ? 'W' : 'V'}
                        </span>
                        <span className="botrec__name num">{day(when(match))}</span>
                        <Score r={{ won: score[me], lost: score[1 - me] }} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
        {levels.length > 0 && (
          <li className="botrec__level">
            <button type="button" className="botrec__row press" aria-expanded={open === BOTS} onClick={() => toggle(BOTS)}>
              <span className="botrec__face tier-boss" aria-hidden>
                <BotFace bot={levels[levels.length - 1].bots[0][0]} size={22} />
              </span>
              <span className="botrec__name">
                Bots
                <span className="botrec__step num">{levels.length === 1 ? '1 niveau' : `${levels.length} niveaus`}</span>
              </span>
              <Score r={bots} />
              <Chevron size={16} />
              <Split won={bots.won} lost={bots.lost} />
            </button>
            {open === BOTS && (
              <ul className="botrec__bots">
                {levels.flatMap((l) =>
                  l.bots.map(([bot, r]) => (
                    <li key={bot} className="botrec__bot">
                      <span className={`botrec__face tier-${tier(bot)}`} aria-hidden>
                        <BotFace bot={bot} size={20} />
                      </span>
                      <span className="botrec__name">
                        {botName(bot, prefs.botNames)}
                        <span className="botrec__step num">3-darts gem. {BOT_LEVELS[l.level - 1].average}</span>
                      </span>
                      <Score r={r} />
                    </li>
                  )),
                )}
              </ul>
            )}
          </li>
        )}
      </ul>
    </section>
  );
}

/** Not a name anybody can type. */
const BOTS = '\0bots';

/** The last matches between the owner and one other person. */
function duels(list: Match[], name: string, other: string) {
  const out: { match: Match; me: number; won: boolean }[] = [];
  for (const match of list) {
    if (match.players.length !== 2 || match.bots?.some((b) => b !== null)) continue;
    const me = ownerIndex(match, name);
    const w = winnerOf(match);
    if (me === null || w === null || match.players[1 - me].trim().toLowerCase() !== other.toLowerCase()) continue;
    out.push({ match, me, won: w === me });
    if (out.length === LAST) break;
  }
  return out;
}

function Score({ r }: { r: { won: number; lost: number } }) {
  return (
    <span className="botrec__score x num">
      {r.won}–{r.lost}
    </span>
  );
}

/** The mark of each game, as on the home screen. */
const GAME_ART: Record<GameTotals['mode'], ReactNode> = {
  clock: <ClockArt />,
  bobs27: <span className="x">27</span>,
  checkout: <span className="x">121</span>,
  scoring: <span className="x">T20</span>,
  shanghai: <TriArt />,
  killer: <AimArt />,
};

/** The course of a game's result: the mean per week or month, or game by game. */
function gameStat(g: GameTotals, then: GameTotals | undefined, whole: boolean): Stat {
  const rows = g.results;
  const mean = (r: GameTotals['results']) => (r.length ? r.reduce((n, x) => n + x.value, 0) / r.length : null);
  const by = stepFor(rows, at, whole);
  const points = pointsOf(rows, at, mean, by);
  const less = g.mode === 'clock';
  const digits = g.mode === 'scoring' ? 1 : 0;
  const how = { digits, less };
  const compares = then && then.setup === g.setup && then.results.length >= MIN_TREND && rows.length >= MIN_TREND;
  const trend = !whole
    ? compares
      ? diff(g.average, then.average, how)
      : null
    : by !== 'match'
      ? diff(points[points.length - 1].value, points[0].value, how)
      : // Game by game the first and the last one say too little: the last few against the first few.
        rows.length >= 2 * MIN_TREND
        ? diff(mean(rows.slice(0, MIN_TREND)), mean(rows.slice(-MIN_TREND)), how)
        : null;
  return {
    id: g.mode + (g.variant ?? ''),
    label: MODE_NAME[g.mode],
    value: g.average,
    points,
    by,
    trend,
    less,
    minSpan: g.mode === 'bobs27' ? 60 : 10,
    format: g.mode === 'scoring' ? fmt2 : (n) => String(Math.round(n)),
  };
}

function GameCard({ g, stat, onOpen }: { g: GameTotals; stat: Stat; onOpen: (id: string) => void }) {
  const n = (v: number | null) => (v === null ? '–' : g.mode === 'scoring' ? fmt2(v) : String(Math.round(v)));
  const best = (label: string): Cell => ({
    label,
    value: n(g.best),
    best: g.best !== null,
    sub: g.bestIn && day(when(g.bestIn)),
    onOpen: g.bestIn ? () => onOpen(g.bestIn!.id) : undefined,
  });
  const mean: Cell = { label: g.mode === 'scoring' ? '3-darts gem.' : 'Gemiddeld', value: n(g.average) };
  const hit = (label: string): Cell => ({ label, value: fmtPct(g.hits, g.darts) });
  const cells: Cell[] = {
    clock: () => [best('Minste pijlen'), mean, hit('Raak')],
    bobs27: () => [best('Beste score'), mean, hit('Dubbels raak')],
    checkout: () => [best('Hoogste finish'), hit('Uitgegooid')],
    scoring: () => [best('Beste'), mean, { label: 'Hoogste beurt', value: g.top ? String(g.top) : '–' }],
    shanghai: () => [best('Hoogste'), mean, hit('Raak')],
    killer: () => [
      { label: 'Levens gepakt', value: String(g.hits) },
      { label: 'Pijlen', value: String(g.darts) },
    ],
  }[g.mode]();
  if (g.versus) cells.push({ label: 'Gewonnen', value: `${g.wins}/${g.versus}` });
  return (
    <section className="card game" aria-labelledby={`g-${g.mode}${g.variant ?? ''}`}>
      <div className="card__head">
        <span className="game__art" aria-hidden>
          {GAME_ART[g.mode]}
        </span>
        <h2 className="card__title x" id={`g-${g.mode}${g.variant ?? ''}`}>
          {MODE_NAME[g.mode]}
          {g.variant && (g.variant === 'double' ? ' · dubbels' : ' · triples')}
          {/* With other settings played as well: which ones these numbers are about. */}
          {g.mixed && g.mode !== 'checkout' && <span className="game__setup num">{g.setup}</span>}
        </h2>
        <span className="card__side num">{g.played}× gespeeld</span>
      </div>
      <Cells cells={cells} />
      <CardCourse stat={stat} />
    </section>
  );
}

const BANDS: [number, number, string][] = [
  // From 1 and up to 180: with straight out those can be taken out too.
  [1, 40, '2–40'],
  [41, 80, '41–80'],
  [81, 100, '81–100'],
  [101, 130, '101–130'],
  [131, 180, '131–170'],
];

/** How often a visit that starts on a finish ends with it, by range. */
function Finishes({ hits, tries }: { hits: Map<number, number>; tries: Map<number, number> }) {
  const seen = useSeen<HTMLDListElement>();
  const within = (of: Map<number, number>, lo: number, hi: number) =>
    [...of].filter(([f]) => f >= lo && f <= hi).reduce((n, [, c]) => n + c, 0);
  return (
    <section className="card" aria-labelledby="fin-h">
      <div className="card__head">
        <h2 className="card__title x" id="fin-h">
          Finishes
        </h2>
        <span className="card__side">uitgegooid per beurt</span>
      </div>
      <dl ref={seen.ref} className={`bands${seen.className}`}>
        {BANDS.map(([lo, hi, label]) => {
          const n = within(hits, lo, hi);
          const of = within(tries, lo, hi);
          return (
            <div key={label} className="bands__row num">
              <dt>{label}</dt>
              <dd className="meter" aria-hidden>
                <span style={{ width: `${of ? (n / of) * 100 : 0}%` }} />
              </dd>
              <dd className="bands__pct">{fmtPct(n, of)}</dd>
              <dd className="bands__of">{of ? `${n} van ${of}` : ''}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

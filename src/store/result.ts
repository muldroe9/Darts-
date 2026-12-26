import { formText } from '../game/bot';
import { marksPerRound } from '../game/cricket';
import { fmt2, fmtPct } from '../game/stats';
import { scoringAverage } from '../game/training';
import { botForm, isBot, matchScore, replay, winnerOf } from './match';
import { cricketTotals, gameTotals, myCricket, myX01, playerX01, setupOf, x01Totals } from './me';
import { rules } from './records';
import { isGameMode, type GameMode, type Match } from './storage';

/** One figure of a match, per player in the order they sat down. */
export interface Figure {
  label: string;
  values: string[];
  /** What stands behind the number: "2 van 5". */
  sub?: string[];
  /** The numbers to compare; none for a figure that is not better or worse. */
  n?: (number | null)[];
  /** Fewer is better. */
  low?: boolean;
  /** One of the figures that count: with bars in a duel. */
  main?: boolean;
}

export interface Figures {
  rows: Figure[];
  /** The line under a name in a ranking, and the rows that then need not be told again. */
  line: string[];
  told: string[];
  /** The row the headline is about when somebody plays alone. */
  lead: string;
  /** What the score of that ranking counts, where the headline does not say so. */
  unit: string;
}

const nums = (label: string, n: number[], more: Partial<Figure> = {}): Figure => ({ label, values: n.map(String), n, ...more });
/** A share, with what it is a share of. */
const share = (label: string, hits: number[], of: number[], sub = true): Figure => ({
  label,
  values: hits.map((h, i) => fmtPct(h, of[i])),
  n: hits.map((h, i) => (of[i] ? h / of[i] : null)),
  ...(sub ? { sub: hits.map((h, i) => (of[i] ? `${h} van ${of[i]}` : '')) } : {}),
  main: true,
});
/** Nothing yet is a dash and not a nought. */
const maybe = (label: string, n: (number | null)[], more: Partial<Figure> = {}): Figure => ({
  label,
  values: n.map((x) => (x ? String(x) : '–')),
  n: n.map((x) => x || null),
  ...more,
});
const twoDecimals = (label: string, n: number[]): Figure => ({ label, values: n.map(fmt2), n, main: true });
const plain = (label: string, values: (string | number)[]): Figure => ({ label, values: values.map(String) });

/** Everything there is to tell about a match, the figures that matter most first. */
export function figures(m: Match): Figures {
  const f = figuresOf(m);
  // How good a day a bot had stays a secret until the match is over.
  if (m.form && !m.stopped)
    f.rows.push(
      plain(
        'Vorm van de dag',
        m.players.map((_, i) => (isBot(m, i) ? formText(botForm(m, i)) : '–')),
      ),
    );
  return f;
}

function figuresOf(m: Match): Figures {
  const each = <T>(f: (i: number) => T) => m.players.map((_, i) => f(i));
  switch (m.mode) {
    case 'x01': {
      const st = each((i) => playerX01(m, i));
      return {
        rows: [
          twoDecimals(
            '3-darts gem.',
            st.map((x) => x.average),
          ),
          twoDecimals(
            'Eerste 9',
            st.map((x) => x.firstNine),
          ),
          share(
            'Uitgooi',
            st.map((x) => x.checkoutHits),
            st.map((x) => x.checkoutChances),
          ),
          maybe(
            'Hoogste finish',
            st.map((x) => x.highestFinish),
            { main: true },
          ),
          nums(
            'Hoogste score',
            st.map((x) => x.highestScore),
            { main: true },
          ),
          maybe(
            'Beste leg',
            st.map((x) => x.bestLeg),
            { low: true },
          ),
          nums(
            '100–139',
            st.map((x) => x.s100),
          ),
          nums(
            '140–179',
            st.map((x) => x.s140),
          ),
          nums(
            '180',
            st.map((x) => x.s180),
          ),
        ],
        line: st.map((x) => `3-darts gem. ${fmt2(x.average)}`),
        told: ['3-darts gem.'],
        lead: '3-darts gem.',
        unit: '',
      };
    }
    case 'cricket': {
      const s = replay(m);
      const mpr = each((i) => marksPerRound(s, i));
      return {
        rows: [
          twoDecimals('Marks per ronde', mpr),
          nums('Marks', s.totalMarks, { main: true }),
          nums(
            'Beste beurt',
            s.visitMarks.map((v) => Math.max(0, ...v)),
            { main: true },
          ),
        ],
        line: mpr.map((x) => `${fmt2(x)} marks per ronde`),
        told: ['Marks per ronde'],
        lead: 'Marks per ronde',
        unit: '',
      };
    }
    case 'clock': {
      const s = replay(m);
      return {
        rows: [nums('Nummers rond', s.target, { main: true }), share('Raak', s.hits, s.darts, false), plain('Pijlen', s.darts)],
        line: s.darts.map((d) => `${d} pijlen`),
        told: ['Nummers rond', 'Pijlen'],
        lead: 'Pijlen',
        unit: 'rond',
      };
    }
    case 'bobs27': {
      const s = replay(m);
      return {
        rows: [
          nums('Score', s.score, { main: true }),
          share('Dubbels raak', s.hits, s.thrown),
          plain(
            'Uitgespeeld',
            s.out.map((o) => (o || m.stopped ? 'nee' : 'ja')),
          ),
        ],
        line: s.hits.map((h, i) => `${h} van ${s.thrown[i]} raak`),
        told: ['Score'],
        lead: 'Score',
        unit: '',
      };
    }
    case 'checkout': {
      const s = replay(m);
      return {
        rows: [
          maybe('Hoogste finish', s.best, { main: true }),
          share('Uitgegooid', s.outs, s.attempts),
          nums('Eindigde op', s.target),
          plain(
            'Pijlen',
            s.visits.map((v) => v * 3),
          ),
        ],
        line: s.best.map((b) => (b ? `hoogste finish ${b}` : 'geen finish')),
        told: ['Hoogste finish'],
        lead: 'Hoogste finish',
        unit: 'uit',
      };
    }
    case 'scoring': {
      const s = replay(m);
      const avg = each((i) => scoringAverage(s, i));
      return {
        rows: [
          twoDecimals('3-darts gem.', avg),
          nums('Totaal', s.total, { main: true }),
          nums('Beste beurt', s.top, { main: true }),
          nums('60–99', s.s60),
          nums('100–139', s.s100),
          nums('140–179', s.s140),
          nums('180', s.s180),
        ],
        line: avg.map((x) => `3-darts gem. ${fmt2(x)}`),
        told: ['3-darts gem.', 'Totaal'],
        lead: '3-darts gem.',
        unit: '',
      };
    }
    case 'shanghai': {
      const s = replay(m);
      return {
        rows: [nums('Punten', s.points, { main: true }), share('Raak', s.hits, s.darts, false), plain('Pijlen', s.darts)],
        line: s.hits.map((h, i) => `${fmtPct(h, s.darts[i])} raak`),
        told: ['Punten', 'Raak', 'Pijlen'],
        lead: 'Punten',
        unit: '',
      };
    }
    case 'killer': {
      const s = replay(m);
      return {
        rows: [
          nums(
            'Levens over',
            s.lives.map((l) => Math.max(0, l)),
            { main: true },
          ),
          nums('Levens gepakt', s.taken, { main: true }),
          plain('Nummer', m.config.numbers),
          plain('Pijlen', s.darts),
        ],
        line: s.taken.map((t) => `${t} ${t === 1 ? 'leven' : 'levens'} gepakt`),
        told: ['Levens over', 'Levens gepakt'],
        lead: 'Levens over',
        unit: 'over',
      };
    }
  }
}

/** Which of two did better at a figure: 0, 1, or null when equal or not to compare. */
export function better(f: Figure, a: number, b: number): 0 | 1 | null {
  const [x, y] = [f.n?.[a] ?? null, f.n?.[b] ?? null];
  if (x === y) return null;
  if (x === null || y === null) return x === null ? 1 : 0;
  return x > y === !f.low ? 0 : 1;
}

export interface LegWon {
  player: number;
  /** Darts in X01, rounds in Cricket. */
  took: number;
}

export function legsOf(m: Match): LegWon[] {
  if (m.mode === 'x01') {
    const s = replay(m);
    return s.legWinners.map((player, leg) => ({
      player,
      took: s.history.filter((t) => t.leg === leg && t.player === player).reduce((n, t) => n + t.darts, 0),
    }));
  }
  if (m.mode === 'cricket') {
    const s = replay(m);
    return s.legWinners.map((player, leg) => ({ player, took: s.legVisits[leg] }));
  }
  return [];
}

export interface Placed {
  player: number;
  place: number;
  score: number;
}

/** The final order: the winner, then by score. The same score is the same place. */
export function ranking(m: Match): Placed[] {
  const winner = winnerOf(m);
  const score = matchScore(m).map((x) => (m.mode === 'killer' ? Math.max(0, x) : x));
  const rest = score.filter((_, i) => i !== winner);
  const place = (i: number) => (i === winner ? 1 : (winner === null ? 1 : 2) + rest.filter((x) => x > score[i]).length);
  return m.players
    .map((_, player) => ({ player, place: place(player), score: score[player] }))
    .sort((a, b) => a.place - b.place || a.player - b.player);
}

export interface Self {
  now: number;
  average: number;
  best: number;
  /** Better than ever before. */
  record: boolean;
  /** Rond de klok: the fewest darts. */
  low: boolean;
  /** Averages have decimals, counts do not. */
  decimals: boolean;
}

const when = (m: Match) => m.finishedAt ?? Infinity;
/** Fewer than this and there is no usual result to hold it against. */
const MIN_BEFORE = 2;

/** A finished game against what the owner did before in the same game with the same settings. */
export function againstSelf(history: Match[], m: Match, name: string): Self | null {
  if (m.stopped) return null;
  const alike = (x: Match) => {
    if (x.mode === 'x01' && m.mode === 'x01') return rules(x) === rules(m);
    if (x.mode === 'cricket' && m.mode === 'cricket') return x.config.variant === m.config.variant;
    if (x.mode === 'clock' && m.mode === 'clock' && x.config.hit !== m.config.hit) return false;
    return isGame(x) && isGame(m) && x.mode === m.mode && setupOf(x) === setupOf(m);
  };
  const before = history.filter((x) => x.id !== m.id && !x.stopped && when(x) < when(m) && alike(x));
  const [now, past] = [summary([m], name), summary(before, name)];
  if (!now || !past || past.count < MIN_BEFORE) return null;
  const low = m.mode === 'clock';
  return {
    now: now.best,
    average: past.average,
    best: past.best,
    record: low ? now.best < past.best : now.best > past.best,
    low,
    decimals: m.mode === 'x01' || m.mode === 'cricket' || m.mode === 'scoring',
  };
}

const isGame = (m: Match): m is Extract<Match, { mode: GameMode }> => isGameMode(m.mode);

/** The average and the best of matches that are alike. */
function summary(matches: Match[], name: string): { average: number; best: number; count: number } | null {
  const mode = matches[0]?.mode;
  let of: { average: number | null; best: number | null; count: number };
  if (mode === undefined || mode === 'killer') return null;
  if (mode === 'x01') {
    const rows = myX01(matches, name);
    const t = x01Totals(rows);
    of = { average: t.average, best: t.bestAverage, count: rows.length };
  } else if (mode === 'cricket') {
    const rows = myCricket(matches, name);
    const t = cricketTotals(rows);
    of = { average: t.mpr, best: t.bestMpr, count: rows.length };
  } else {
    const t = gameTotals(matches, name)[0];
    // 121 without a single finish: the best is nothing, and that is a result too.
    of = { average: t?.average ?? null, best: t?.best ?? (mode === 'checkout' && t ? 0 : null), count: t?.results.length ?? 0 };
  }
  return of.average === null || of.best === null ? null : { average: of.average, best: of.best, count: of.count };
}

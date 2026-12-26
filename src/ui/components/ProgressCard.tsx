import { useState } from 'react';
import { fmt2 } from '../../game/stats';
import { shortDate } from '../../store/match';
import { FORM, perStep, reached, type Goal, type Step } from '../../store/progress';
import { AvgChart, type Point } from './AvgChart';
import { BoardArt } from './Art';
import { Segmented, Sheet, Stepper } from './Controls';

type By = 'match' | Step;

/** With fewer weeks or months than this a line per match says more. */
const ENOUGH = 3;

const monthYear = new Intl.DateTimeFormat('nl-NL', { month: 'short', year: 'numeric' });
const month = new Intl.DateTimeFormat('nl-NL', { month: 'short' });
const count = (n: number) => `${n} ${n === 1 ? 'wedstrijd' : 'wedstrijden'}`;

/** What differs between X01 and Cricket: the name of the number and the size of a step. */
const KINDS = {
  x01: { name: 'Gemiddelde', minSpan: 10, unit: 1, max: 120, ahead: 5, digits: 1 },
  cricket: { name: 'Marks per ronde', minSpan: 1, unit: 0.1, max: 70, ahead: 3, digits: 2 },
} as const;

/** The number the screen is about: how high it is, how it went, and the goal the owner set. */
export function ProgressCard<T>(props: {
  kind: keyof typeof KINDS;
  /** Over all matches in the chosen period. */
  value: number | null;
  /** Against the period before. */
  trend: { text: string; up: boolean; than: string } | null;
  /** The owner's matches in the chosen period, newest first. */
  rows: T[];
  /** All of them: the goal does not change with the period. */
  all: T[];
  /** The whole history is shown, so weeks and months make sense. */
  whole: boolean;
  at: (r: T) => number;
  valueOf: (rows: T[]) => number | null;
  goal: Goal | undefined;
  onGoal: (g: Goal | undefined) => void;
}) {
  const { rows, at, valueOf, goal } = props;
  const k = KINDS[props.kind];
  const weeks = props.whole ? perStep(rows, at, valueOf, 'week') : [];
  const months = props.whole ? perStep(rows, at, valueOf, 'month') : [];
  const [picked, setPicked] = useState<By | null>(null);
  const [editing, setEditing] = useState(false);

  const by: By = !props.whole
    ? 'match'
    : (picked ?? (months.length >= ENOUGH ? 'month' : weeks.length >= ENOUGH ? 'week' : 'match'));
  const buckets = by === 'month' ? months : weeks;
  const points: Point[] =
    by === 'match'
      ? rows
          .slice(0, 20)
          .reverse()
          .map((r, i) => ({ id: String(i), pos: i, value: valueOf([r]) ?? 0, label: shortDate(at(r)) }))
      : buckets.map((b) => ({
          id: String(b.pos),
          pos: b.pos,
          value: b.value,
          label: by === 'month' ? monthYear.format(b.start) : shortDate(b.start.getTime()),
          note: `${by === 'week' ? 'week van ' : ''}${by === 'month' ? monthYear.format(b.start) : shortDate(b.start.getTime())} · ${count(b.matches)}`,
        }));

  const pickable = props.whole && rows.length > 1;

  // The number for the goal: the last matches together, so one night does not make or break it.
  const last = props.all.slice(0, FORM);
  const now = valueOf(last);

  let side = '';
  if (points.length > 1) {
    if (by === 'match') side = rows.length > points.length ? `laatste ${points.length}` : '';
    else {
      const d = Number((points[points.length - 1].value - points[0].value).toFixed(k.digits));
      const from = by === 'month' ? month.format(buckets[0].start) : shortDate(buckets[0].start.getTime());
      side = `${d > 0 ? '+' : d < 0 ? '−' : ''}${text(Math.abs(d), k.digits)} sinds ${from}`;
    }
  }

  return (
    <section className="card hero" aria-labelledby="chart-h">
      <BoardArt className="hero__art" color="#ccff33" />
      <div className="hero__top">
        <h2 className="label" id="chart-h">
          {k.name}
        </h2>
        <p className="hero__value x num">{props.value === null ? '–' : fmt2(props.value)}</p>
        {props.trend && (
          <p className="hero__trend num">
            <span className={`delta${props.trend.up ? ' delta--up' : ''}`}>{props.trend.text}</span> {props.trend.than}
          </p>
        )}
      </div>
      <div className="hero__chart">
        {(side || pickable) && (
          <div className="hero__bar">
            <span className="card__side num">{side}</span>
            {pickable && (
              <Segmented<By>
                label="Per"
                quiet
                value={by}
                options={[
                  { value: 'match', label: 'Wedstrijd' },
                  { value: 'week', label: 'Week' },
                  { value: 'month', label: 'Maand' },
                ]}
                onChange={setPicked}
              />
            )}
          </div>
        )}
        {points.length > 1 ? (
          <AvgChart
            key={by}
            points={points}
            name={k.name}
            per={by === 'match' ? 'wedstrijd' : by === 'week' ? 'week' : 'maand'}
            minSpan={k.minSpan}
            goal={goal?.value}
          />
        ) : (
          <p className="hint" style={{ margin: 0 }}>
            {by === 'match'
              ? 'Na twee wedstrijden zie je hier hoe je je ontwikkelt.'
              : `Zodra je in een tweede ${by === 'week' ? 'week' : 'maand'} speelt, zie je hier je lijn.`}
          </p>
        )}
      </div>

      {now !== null && (
        <div className="goal">
          {goal ? (
            <>
              <div className="goal__row">
                <span className="goal__text">
                  <span className="goal__title x num">
                    Doel {goalText(goal.value)}
                    {now >= goal.value && ' gehaald'}
                  </span>
                  <span className="goal__sub num">
                    {now >= goal.value ? 'Laatste' : `Nog ${text(gap(goal.value - now, k.digits), k.digits)} · laatste`}{' '}
                    {last.length === 1 ? 'wedstrijd' : last.length}: {fmt2(now)}
                  </span>
                </span>
                <button
                  type="button"
                  className={`btn goal__btn press ${now >= goal.value ? 'btn--volt' : 'btn--staal'}`}
                  onClick={() => setEditing(true)}
                >
                  {now >= goal.value ? 'Nieuw doel' : 'Aanpassen'}
                </button>
              </div>
              <span className="goal__track goal__bar" aria-hidden>
                <span style={{ width: `${reached(goal, now) * 100}%` }} />
              </span>
            </>
          ) : (
            <button type="button" className="btn btn--staal press" onClick={() => setEditing(true)}>
              Kies een doel
            </button>
          )}
        </div>
      )}

      {editing && now !== null && (
        <GoalSheet
          name={k.name}
          unit={k.unit}
          max={k.max}
          ahead={k.ahead}
          now={now}
          goal={goal}
          onClose={() => setEditing(false)}
          onSave={(value) => {
            props.onGoal(value === null ? undefined : { value, from: goal && goal.value > now ? Math.min(goal.from, now) : now });
            setEditing(false);
          }}
        />
      )}
    </section>
  );
}

const text = (n: number, digits: number) => n.toFixed(digits).replace('.', ',');
/** Rounded up: never "nog 0,0" while the goal is not reached. */
const gap = (n: number, digits: number) => Math.ceil(n * 10 ** digits - 1e-9) / 10 ** digits;
/** Goals are whole averages, or tenths of marks. */
const goalText = (n: number) => (Number.isInteger(n) ? String(n) : text(n, 1));

function GoalSheet(props: {
  name: string;
  unit: number;
  max: number;
  ahead: number;
  now: number;
  goal: Goal | undefined;
  onClose: () => void;
  onSave: (value: number | null) => void;
}) {
  // Counted in steps, so tenths stay exact. A goal lies above where you are.
  const min = Math.min(props.max, Math.floor(props.now / props.unit + 1e-9) + 1);
  const [n, setN] = useState(() => {
    const was = props.goal ? Math.round(props.goal.value / props.unit) : 0;
    return was >= min ? was : Math.min(props.max, min - 1 + props.ahead);
  });
  const value = props.unit === 1 ? n : n / 10;
  return (
    <Sheet title="Jouw doel" onClose={props.onClose}>
      <Stepper
        title={props.name}
        sub={`Nu ${fmt2(props.now)}`}
        value={n}
        min={min}
        max={props.max}
        format={() => goalText(value)}
        onChange={setN}
      />
      <button type="button" className="btn btn--volt press" onClick={() => props.onSave(value)}>
        Opslaan
      </button>
      {props.goal && (
        <button type="button" className="btn press" onClick={() => props.onSave(null)}>
          Doel weghalen
        </button>
      )}
    </Sheet>
  );
}

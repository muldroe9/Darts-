import { useState } from 'react';
import { fmt2 } from '../../game/stats';
import { FORM, type Goal } from '../../store/progress';
import { diff, pointsOf, stepFor, type Trend } from '../course';
import { AvgChart } from './AvgChart';
import { Sheet, Stepper } from './Controls';
import { Chevron } from './Icons';
import { RunUp } from './Live';
import { Photo } from './Photo';
import { Delta } from './StatBlocks';

/** What differs between X01 and Cricket: the name of the number and the size of a step. */
const KINDS = {
  x01: { name: '3-darts gemiddelde', minSpan: 10, unit: 1, max: 120, ahead: 5, digits: 1 },
  cricket: { name: 'Marks per ronde', minSpan: 1, unit: 0.1, max: 70, ahead: 3, digits: 2 },
} as const;

/** The number the screen is about: how high it is, how it went, and the goal the owner set. */
export function ProgressCard<T>(props: {
  kind: keyof typeof KINDS;
  /** Over all matches in the chosen period. */
  value: number | null;
  /** Against the period before. */
  trend: Trend | null;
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
  const [editing, setEditing] = useState(false);
  const by = stepFor(rows, at, props.whole);
  const points = pointsOf(rows, at, valueOf, by);

  // The number for the goal: the last matches together, so one night does not make or break it.
  const last = props.all.slice(0, FORM);
  const now = valueOf(last);

  // Over the whole history there is no period before it: then it is how far the line went.
  const since =
    by !== 'match' && points.length > 1 ? diff(points[points.length - 1].value, points[0].value, { digits: k.digits }) : null;
  const trend = props.trend ?? (since && { ...since, than: `sinds ${points[0].label}` });
  const value = props.value === null ? '–' : fmt2(props.value);

  return (
    <section className="card hero" aria-labelledby="chart-h">
      <Photo of={props.kind} />
      <div className="hero__top">
        <h2 className="hero__name" id="chart-h">
          {k.name}
        </h2>
        <p className={`hero__value x num${value.length > 5 ? ' hero__value--long' : ''}`}>
          {props.value === null ? value : <RunUp value={props.value} format={fmt2} />}
        </p>
        {trend && /[1-9]/.test(trend.text) && (
          <p className="hero__trend num">
            <Delta trend={trend} />
            {trend.than}
          </p>
        )}
      </div>
      <div className="hero__chart">
        {points.length > 1 ? (
          <AvgChart
            points={points}
            name={k.name}
            per={by === 'match' ? 'wedstrijd' : by === 'week' ? 'week' : 'maand'}
            minSpan={k.minSpan}
            goal={goal?.value}
          />
        ) : (
          <p className="hint" style={{ margin: 0 }}>
            Na twee wedstrijden zie je hier hoe je je ontwikkelt.
          </p>
        )}
      </div>

      {now !== null && (
        <button type="button" className="goal press" onClick={() => setEditing(true)}>
          <span className="goal__text num">
            {goal ? (
              <>
                <span>
                  Laatste {last.length === 1 ? 'wedstrijd' : last.length}: <b>{fmt2(now)}</b>
                </span>
                <span className="goal__sub">
                  {now >= goal.value
                    ? 'doel gehaald'
                    : `nog ${text(gap(goal.value - now, k.digits), k.digits)} tot ${goalText(goal.value)}`}
                </span>
              </>
            ) : (
              <b>Kies een doel</b>
            )}
          </span>
          <Chevron size={16} />
          {goal && (
            <span className="goal__bar" aria-hidden>
              <span style={{ width: `${reached(goal, now) * 100}%` }} />
            </span>
          )}
        </button>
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

/** How far along, from where they stood when they set the goal. */
const reached = (g: Goal, now: number) =>
  now >= g.value ? 1 : Math.max(0.03, Math.min(1, (now - g.from) / (g.value - g.from || 1)));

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

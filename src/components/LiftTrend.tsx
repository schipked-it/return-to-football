import { formatKg, formatLoad, type Lift } from '../data/lifts';
import { dayNumber, TRACKING_START, weekNumber } from '../lib/log';
import { nextTarget, projection, type HistoryPoint } from '../lib/progression';
import { addDays, formatShortDate } from '../lib/runRamp';
import { useElementWidth } from '../lib/useElementWidth';

const repsLabel = (lift: Lift, reps: number) => `${reps}${lift.perLeg ? ' a leg' : ''}`;

function niceStep(range: number) {
  if (range <= 8) return 2.5;
  if (range <= 20) return 5;
  if (range <= 50) return 10;
  return 20;
}

/** One lift: what you've logged (solid) and where it goes if every week goes to plan (dashed). */
export function LiftTrend({ lift, history }: { lift: Lift; history: HistoryPoint[] }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(340);
  const last = history[history.length - 1];
  const target = nextTarget(lift, last.entry);
  const plan = projection(lift, history);
  const end = plan[plan.length - 1];

  const height = 176;
  const m = { top: 24, right: 40, bottom: 28, left: 40 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;

  const allKg = [...history.map((p) => p.top.kg), ...plan.map((p) => p.kg)];
  const lo = Math.min(...allKg);
  const hi = Math.max(...allKg);
  const tick = niceStep(Math.max(hi - lo, 2.5));
  const yMin = Math.max(0, Math.floor((lo - tick / 2) / tick) * tick);
  const yMax = Math.ceil((hi + tick / 2) / tick) * tick;
  const ticks: number[] = [];
  for (let t = yMin; t <= yMax + 1e-9; t += tick) ticks.push(Math.round(t * 100) / 100);

  const firstDay = dayNumber(history[0].date) - 2;
  const lastDay = dayNumber(end ? end.date : last.date) + 2;
  const x = (date: Date) => m.left + ((dayNumber(date) - firstDay) / Math.max(1, lastDay - firstDay)) * plotW;
  const y = (kg: number) => m.top + plotH - ((kg - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;

  // Week labels on Mondays, thinned so they never collide.
  const weekTicks: Date[] = [];
  const firstWeek = weekNumber(history[0].date);
  const lastWeek = weekNumber(end ? end.date : last.date);
  const every = Math.max(1, Math.ceil(((lastWeek - firstWeek + 1) * 44) / plotW));
  for (let w = firstWeek; w <= lastWeek; w += every) weekTicks.push(addDays(TRACKING_START, (w - 1) * 7));

  const actualPath = history.map((p, i) => `${i ? 'L' : 'M'} ${x(p.date)} ${y(p.top.kg)}`).join(' ');
  // The plan is a staircase: the weight holds while the reps climb, then steps up.
  let planPath = `M ${x(last.date)} ${y(last.top.kg)}`;
  for (const p of plan) planPath += ` H ${x(p.date)} V ${y(p.kg)}`;

  const unitShort = lift.unit === 'kg added' ? 'kg added' : lift.unit === 'kg each' ? 'kg each' : 'kg';
  const summary = `${lift.name}: logged ${formatLoad(lift, last.top.kg)} on ${formatShortDate(last.date)}.${
    end ? ` If every week goes to plan, ${formatLoad(lift, end.kg)} by ${formatShortDate(end.date)}.` : ''
  }`;

  return (
    <article className="panel trend">
      <header className="trend-head">
        <h3>{lift.name}</h3>
        <p>
          Last: {formatLoad(lift, last.top.kg)} × {repsLabel(lift, last.top.reps)}
          {last.entry.sets.length > 1 && `, ${last.entry.sets.length} sets`}
        </p>
      </header>
      <div ref={ref} className="chart trend-chart">
        <svg width={width} height={height} role="img" aria-label={summary}>
          {ticks.map((t) => (
            <g key={t} className="grid">
              <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} />
              <text x={m.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central">
                {formatKg(t)}
              </text>
            </g>
          ))}
          <text className="trend-unit" x={m.left - 8} y={m.top - 12} textAnchor="end">
            {unitShort}
          </text>
          {weekTicks.map((date) => (
            <text
              key={date.getTime()}
              className="bar-date"
              x={Math.max(m.left, x(date))}
              y={height - 6}
              textAnchor="start"
            >
              Wk {weekNumber(date)}
            </text>
          ))}

          <path className="line-plan" d={planPath} />
          {plan.map((p) => (
            <circle key={p.date.getTime()} className="pt-plan" cx={x(p.date)} cy={y(p.kg)} r={3.5}>
              <title>
                {formatShortDate(p.date)}: {formatLoad(lift, p.kg)} × {repsLabel(lift, p.reps)}
              </title>
            </circle>
          ))}
          {end && (
            <text className="trend-end" x={x(end.date) + 7} y={y(end.kg)} dominantBaseline="central">
              {formatKg(end.kg)}
            </text>
          )}

          <path className="line-actual" d={actualPath} />
          {history.map((p) => (
            <circle
              key={p.session.id}
              className={p.entry.pain ? 'pt-actual pt-pain' : 'pt-actual'}
              cx={x(p.date)}
              cy={y(p.top.kg)}
              r={5}
            >
              <title>
                {formatShortDate(p.date)}: {formatLoad(lift, p.top.kg)} × {repsLabel(lift, p.top.reps)}
                {p.entry.pain ? ', something hurt' : ''}
              </title>
            </circle>
          ))}
          {/* Keep the label clear of the dashed line: below it when the plan steps up. */}
          <text
            className="trend-value"
            x={x(last.date)}
            y={y(last.top.kg) + (plan[0] && plan[0].kg > last.top.kg ? 20 : -12)}
            textAnchor="middle"
          >
            {formatKg(last.top.kg)}
          </text>
        </svg>
      </div>
      {target && (
        <p className={`trend-next trend-${target.kind}`}>
          <strong>
            Next: {formatLoad(lift, target.kg)} × {repsLabel(lift, target.reps)}
          </strong>{' '}
          {target.why}
        </p>
      )}
    </article>
  );
}

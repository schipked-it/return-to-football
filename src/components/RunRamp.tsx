import { useState } from 'react';
import { markerArrow } from '../lib/marker';
import {
  classifySpike,
  formatKm,
  formatPercent,
  formatShortDate,
  nextCeiling,
  START_KM,
  TARGET_KM,
  type RampStep,
} from '../lib/runRamp';
import { useElementWidth } from '../lib/useElementWidth';

const stepLabel = (step: RampStep) => (step.index === 0 ? 'Now' : formatShortDate(step.date));

const stepDescription = (step: RampStep, previous?: RampStep) =>
  step.increase === null || !previous
    ? `Now: ${formatKm(step.km)} km, the starting point`
    : `${formatShortDate(step.date)}: up to ${formatKm(step.km)} km, ${formatPercent(step.increase)} more than ${formatKm(previous.km)} km`;

/** One long run a week, each bar capped at +10% on the last. */
export function RunRampChart({ ramp }: { ramp: RampStep[] }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(640);
  const [active, setActive] = useState<number | null>(null);

  const height = 300;
  const m = { top: 46, right: 10, bottom: 38, left: 44 };
  const plotW = width - m.left - m.right;
  const plotH = height - m.top - m.bottom;
  const yMax = 11;
  const y = (km: number) => m.top + plotH - (km / yMax) * plotH;
  const band = plotW / ramp.length;
  const barW = Math.min(46, band * 0.58);
  const cx = (i: number) => m.left + band * (i + 0.5);
  const ticks = [0, 2, 4, 6, 8, 10];

  const barPath = (i: number, km: number) => {
    const x0 = cx(i) - barW / 2;
    const x1 = cx(i) + barW / 2;
    const top = y(km);
    const base = y(0);
    const r = Math.min(4, barW / 2);
    return `M ${x0} ${base} V ${top + r} Q ${x0} ${top} ${x0 + r} ${top} H ${x1 - r} Q ${x1} ${top} ${x1} ${top + r} V ${base} Z`;
  };

  // The original plan: 6 km straight to 10 km two weeks later.
  const oldIndex = Math.min(2, ramp.length - 1);
  const oldJump = TARGET_KM / START_KM - 1;
  const oldArrow = markerArrow(cx(0) + 4, y(START_KM) - 24, cx(oldIndex) - 3, y(TARGET_KM) + 5, 0.08, 9);

  const activeStep = active === null ? null : ramp[active];
  const tipLeft = activeStep ? Math.min(Math.max(cx(activeStep.index), 92), width - 92) : 0;

  return (
    <div ref={ref} className="chart">
      <svg width={width} height={height} role="img" aria-label="Long-run build-up from 6 km to 10 km over six weeks. The same numbers are in the table below.">
        {ticks.map((t) => (
          <g key={t} className="grid">
            <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} />
            <text x={m.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central">
              {t === 10 ? '10 km' : t}
            </text>
          </g>
        ))}

        {ramp.map((step, i) => (
          <g key={step.index} className={`bar${active === i ? ' is-active' : ''}`}>
            <path d={barPath(i, step.km)} />
            <text className="bar-value" x={cx(i)} y={y(step.km) - 8} textAnchor="middle">
              {formatKm(step.km)}
            </text>
            {band >= 64 || step.index === 0 ? (
              <text className="bar-date" x={cx(i)} y={height - m.bottom + 20} textAnchor="middle">
                {stepLabel(step)}
              </text>
            ) : (
              // Narrow screens: day over month so neighbouring dates don't collide.
              <text className="bar-date" x={cx(i)} y={height - m.bottom + 16} textAnchor="middle">
                <tspan x={cx(i)}>{step.date.getDate()}</tspan>
                <tspan x={cx(i)} dy={14}>
                  {step.date.toLocaleDateString('en-AU', { month: 'short' })}
                </tspan>
              </text>
            )}
          </g>
        ))}

        <g className="marker marker-dashed" aria-hidden="true">
          <path d={oldArrow.line} />
          <path d={oldArrow.head} />
          <line x1={cx(oldIndex) - barW / 2 - 4} x2={cx(oldIndex) + barW / 2 + 4} y1={y(TARGET_KM)} y2={y(TARGET_KM)} />
          <text className="marker-note" x={cx(oldIndex)} y={y(TARGET_KM) - 12} textAnchor="middle">
            Old plan: 10 km, +{formatPercent(oldJump)}
          </text>
        </g>

        {ramp.map((step, i) => (
          <rect
            key={`hit-${step.index}`}
            className="bar-hit"
            x={cx(i) - band / 2}
            y={m.top}
            width={band}
            height={plotH}
            tabIndex={0}
            aria-label={stepDescription(step, ramp[i - 1])}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
            onClick={() => setActive((current) => (current === i ? null : i))}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
          />
        ))}
      </svg>
      {activeStep && (
        <div className="tooltip" style={{ left: tipLeft, top: y(activeStep.km) - 30 }} role="status">
          {stepDescription(activeStep, ramp[activeStep.index - 1])}
        </div>
      )}
    </div>
  );
}

export function RampTable({ ramp }: { ramp: RampStep[] }) {
  return (
    <details className="table-view">
      <summary>Show the build-up as a table</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">Long run</th>
            <th scope="col">Distance</th>
            <th scope="col">Increase</th>
          </tr>
        </thead>
        <tbody>
          {ramp.map((step) => (
            <tr key={step.index}>
              <td>{step.index === 0 ? 'Now' : `Sunday ${formatShortDate(step.date)}`}</td>
              <td>{formatKm(step.km)} km</td>
              <td>{step.increase === null ? 'Start' : `+${formatPercent(step.increase)}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Check any planned run against the 10% rule. */
export function SpikeCalculator() {
  const [longest, setLongest] = useState('6.0');
  const [planned, setPlanned] = useState('10');
  const longestKm = Number.parseFloat(longest);
  const plannedKm = Number.parseFloat(planned);
  const result = classifySpike(longestKm, plannedKm);
  const ceiling = longestKm > 0 ? nextCeiling(longestKm) : null;
  const safe = result?.band === 'none';

  return (
    <div className="panel calc">
      <h3>Check a run before you do it</h3>
      <div className="calc-fields">
        <label>
          <span>Longest run in the last 30 days</span>
          <span className="input-unit">
            <input type="number" inputMode="decimal" min="0" step="0.1" value={longest} onChange={(e) => setLongest(e.target.value)} />
            km
          </span>
        </label>
        <label>
          <span>Run you’re planning</span>
          <span className="input-unit">
            <input type="number" inputMode="decimal" min="0" step="0.1" value={planned} onChange={(e) => setPlanned(e.target.value)} />
            km
          </span>
        </label>
      </div>
      <div className="calc-result" aria-live="polite">
        {ceiling !== null && (
          <p className="calc-ceiling">
            Your next run can be up to <strong>{formatKm(ceiling)} km</strong>.
          </p>
        )}
        {result ? (
          <p className={safe ? 'verdict verdict-ok' : 'verdict verdict-warn'}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              {safe ? <path d="M4 10.5 8.2 14.5 16 5.5" /> : <path d="M10 3.5 18 17H2L10 3.5Z M10 8.5V12 M10 14.6V14.7" />}
            </svg>
            <span>
              {formatKm(plannedKm)} km is {result.increase >= 0 ? `${formatPercent(result.increase)} more` : `${formatPercent(-result.increase)} less`} than{' '}
              {formatKm(longestKm)} km. {result.summary}
            </span>
          </p>
        ) : (
          <p className="verdict">Enter both distances in km, above zero.</p>
        )}
      </div>
    </div>
  );
}

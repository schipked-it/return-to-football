import type { Ladder } from '../data/program';
import { markerArrow } from '../lib/marker';
import { useElementWidth } from '../lib/useElementWidth';

/** A four-step staircase: start at the bottom, climb when the rules say so. */
function LadderDiagram({ ladder }: { ladder: Ladder }) {
  const [ref, width] = useElementWidth<HTMLDivElement>(340);
  const rowH = 42;
  const barH = 34;
  const pad = 26;
  const indent = Math.max(14, Math.min(30, (width - pad) * 0.07));
  const top = 4;
  const height = top + rowH * 4;

  const rowTop = (step: number) => top + (3 - step) * rowH;
  const mid = (step: number) => rowTop(step) + barH / 2;
  const climb = markerArrow(pad - 14, mid(0) + 8, pad + indent * 3 - 12, mid(3) - 4, -0.04, 8);

  return (
    <div ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${ladder.name} ladder, from step 1 to step 4: ${ladder.steps.join(', ')}`}
      >
        {ladder.steps.map((label, step) => {
          const x = pad + step * indent;
          const isStart = step === 0;
          return (
            <g key={label} className={isStart ? 'rung rung-start' : 'rung'}>
              <rect x={x} y={rowTop(step)} width={width - x - 1} height={barH} rx={6} />
              <text className="rung-num" x={x + 14} y={mid(step)} dominantBaseline="central" textAnchor="middle">
                {step + 1}
              </text>
              <text className="rung-label" x={x + 30} y={mid(step)} dominantBaseline="central">
                {label}
              </text>
              {isStart && (
                <text className="rung-start-tag" x={width - 12} y={mid(step)} dominantBaseline="central" textAnchor="end">
                  Start here
                </text>
              )}
            </g>
          );
        })}
        <g className="marker" aria-hidden="true">
          <path d={climb.line} />
          <path d={climb.head} />
        </g>
      </svg>
    </div>
  );
}

export function Ladders({ ladders }: { ladders: Ladder[] }) {
  return (
    <div className="ladders">
      {ladders.map((ladder) => (
        <figure key={ladder.id} id={`ladder-${ladder.id}`} className="ladder">
          <h3>{ladder.name}</h3>
          <LadderDiagram ladder={ladder} />
          <figcaption>{ladder.note}</figcaption>
        </figure>
      ))}
    </div>
  );
}

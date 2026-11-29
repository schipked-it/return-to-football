import type { KeyboardEvent } from 'react';
import type { Day, DayKind } from '../data/program';
import { markerArrow } from '../lib/marker';
import { useElementWidth } from '../lib/useElementWidth';

interface Props {
  days: Day[];
  selected: number;
  today: number;
  onSelect: (index: number) => void;
}

const LETTER: Record<DayKind, string> = { gymA: 'A', gymB: 'B', easy: 'E', short: 'S', long: 'L', rest: '' };

const family = (kind: DayKind) =>
  kind === 'gymA' || kind === 'gymB' ? 'gym' : kind === 'rest' ? 'rest' : 'run';

/** The week as magnets on a tactics board. Each magnet selects its day. */
export function WeekBoard({ days, selected, today, onSelect }: Props) {
  const [ref, width] = useElementWidth<HTMLDivElement>(640);
  const col = width / days.length;
  const r = Math.max(15, Math.min(26, col * 0.34));
  const cx = (i: number) => col * (i + 0.5);

  const cy = 26 + r;
  const dayY = cy + r + 22;
  const labelY = dayY + 18;
  const arrowY = labelY + 12;
  const noteY = arrowY + 40;
  const height = noteY + 12;

  // Wednesday's Nordics make Thursday a rest day; draw that like a coach would.
  const nordicDay = days.findIndex((d) => d.kind === 'gymB');
  const arrow = nordicDay >= 0 && nordicDay < days.length - 1
    ? markerArrow(cx(nordicDay), arrowY, cx(nordicDay + 1) - 6, arrowY + 2, 0.42, 8)
    : null;

  const onKey = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(index);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = (index + (event.key === 'ArrowRight' ? 1 : days.length - 1)) % days.length;
      onSelect(next);
      const target = (event.currentTarget.parentNode as SVGElement | null)?.querySelectorAll<SVGGElement>('.board-day')[next];
      target?.focus();
    }
  };

  return (
    <div ref={ref} className="board">
      <svg width={width} height={height} role="group" aria-label="This week’s plan. Choose a day to see its session.">
        {days.map((day, i) => {
          const kind = family(day.kind);
          return (
            <g
              key={day.short}
              className={`board-day${i === selected ? ' is-selected' : ''}`}
              role="button"
              tabIndex={i === selected ? 0 : -1}
              aria-pressed={i === selected}
              aria-label={`${day.long}: ${day.title}${i === today ? ' (today)' : ''}`}
              onClick={() => onSelect(i)}
              onKeyDown={(event) => onKey(event, i)}
              style={{ ['--i' as string]: i }}
            >
              <rect className="board-hit" x={col * i + 2} y={2} width={col - 4} height={labelY + 10} rx={8} />
              {i === today && (
                <text className="board-today" x={cx(i)} y={14} textAnchor="middle">
                  Today
                </text>
              )}
              <circle className="board-ring" cx={cx(i)} cy={cy} r={r + 5} />
              <g className="magnet-drop">
                <circle className={`magnet magnet-${kind}`} cx={cx(i)} cy={cy} r={r} />
                {kind !== 'rest' && (
                  <circle className="magnet-shine" cx={cx(i) - r * 0.3} cy={cy - r * 0.32} r={r * 0.32} />
                )}
                <text className={`magnet-letter magnet-letter-${kind}`} x={cx(i)} y={cy} textAnchor="middle" dominantBaseline="central" style={{ fontSize: r * 1.05 }}>
                  {LETTER[day.kind]}
                </text>
              </g>
              <text className="board-dayname" x={cx(i)} y={dayY} textAnchor="middle">
                {day.short}
              </text>
              <text className="board-label" x={cx(i)} y={labelY} textAnchor="middle">
                {day.label}
              </text>
            </g>
          );
        })}
        {arrow && (
          <g className="marker" aria-hidden="true">
            <path d={arrow.line} />
            <path d={arrow.head} />
            <text className="marker-note" x={(cx(nordicDay) + cx(nordicDay + 1)) / 2} y={noteY} textAnchor="middle">
              Sore from Nordics, so no run
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export function BoardLegend() {
  return (
    <ul className="legend" aria-label="Key">
      <li>
        <span className="swatch swatch-gym" aria-hidden="true" /> Gym
      </li>
      <li>
        <span className="swatch swatch-run" aria-hidden="true" /> Run
      </li>
      <li>
        <span className="swatch swatch-rest" aria-hidden="true" /> Rest
      </li>
    </ul>
  );
}

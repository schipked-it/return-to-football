import { GROUND } from './rig';

export function Ground() {
  return <line className="fig-ground" x1={-40} x2={200} y1={GROUND} y2={GROUND} />;
}

/** A flat bench: padded top from x1 to x2 at height y. */
export function Bench({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  return (
    <g className="fig-kit">
      <line x1={x1 + 6} x2={x1 + 6} y1={y + 4} y2={GROUND} />
      <line x1={x2 - 6} x2={x2 - 6} y1={y + 4} y2={GROUND} />
      <rect className="fig-pad" x={x1} y={y} width={x2 - x1} height={5} rx={2} />
    </g>
  );
}

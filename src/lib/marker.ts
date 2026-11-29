// Whiteboard-marker strokes for the diagrams: a gently bowed line and an open
// arrowhead that follows the curve's final direction.

export interface MarkerArrow {
  line: string;
  head: string;
}

export function markerArrow(x1: number, y1: number, x2: number, y2: number, bend = 0.12, headSize = 9): MarkerArrow {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  // Control point: the midpoint pushed sideways by a fraction of the length.
  const cx = (x1 + x2) / 2 - (dy / length) * length * bend;
  const cy = (y1 + y2) / 2 + (dx / length) * length * bend;
  const line = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;

  // A quadratic curve leaves the control point heading straight for the end.
  const angle = Math.atan2(y2 - cy, x2 - cx);
  const spread = Math.PI / 7;
  const ax = x2 - headSize * Math.cos(angle - spread);
  const ay = y2 - headSize * Math.sin(angle - spread);
  const bx = x2 - headSize * Math.cos(angle + spread);
  const by = y2 - headSize * Math.sin(angle + spread);
  const head = `M ${ax} ${ay} L ${x2} ${y2} L ${bx} ${by}`;

  return { line, head };
}

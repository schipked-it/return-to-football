import { useMemo } from 'react';
import { usePrefersReducedMotion } from '../lib/usePrefersReducedMotion';
import { frameFor, pinned, sampleLoop, solvePose, SEG, type Joints, type Vec } from './rig';
import type { FigureDef, PropSpec, SegmentName } from './types';

type Seg = [SegmentName, keyof Joints, keyof Joints, 'near' | 'far' | 'torso'];

const FAR: Seg[] = [
  ['thighF', 'hip', 'kneeF', 'far'],
  ['shinF', 'kneeF', 'ankleF', 'far'],
  ['footF', 'ankleF', 'toeF', 'far'],
  ['upperArmF', 'shoulder', 'elbowF', 'far'],
  ['forearmF', 'elbowF', 'handF', 'far'],
];
const TORSO: Seg[] = [['torso', 'hip', 'shoulder', 'torso']];
const NEAR: Seg[] = [
  ['thighN', 'hip', 'kneeN', 'near'],
  ['shinN', 'kneeN', 'ankleN', 'near'],
  ['footN', 'ankleN', 'toeN', 'near'],
  ['upperArmN', 'shoulder', 'elbowN', 'near'],
  ['forearmN', 'elbowN', 'handN', 'near'],
];

const point = (j: Joints, name: keyof Joints): Vec | null => j[name] as Vec | null;

interface Props {
  def: FigureDef;
  animate?: boolean;
  /** Show a specific key pose, still. Overrides animate. */
  poseIndex?: number;
  className?: string;
}

/** An exercise drawn as a marker figure; animated with SMIL so it costs no JS per frame. */
export function ExerciseFigure({ def, animate = false, poseIndex, className }: Props) {
  const reduced = usePrefersReducedMotion();
  const moving = animate && !reduced && poseIndex === undefined && def.keys.length > 1;

  // Frame from the whole loop so the still and moving versions line up exactly.
  const loop = useMemo(() => sampleLoop(def.keys, def.anchor, 6), [def]);
  const viewBox = useMemo(() => frameFor(loop.frames, def.grounded ?? true, def.include).map((n) => n.toFixed(1)).join(' '), [loop, def]);

  const { frames, duration } = useMemo(() => {
    if (moving) return sampleLoop(def.keys, def.anchor);
    const key = def.keys[poseIndex ?? def.still] ?? def.keys[0];
    return { frames: [pinned(solvePose(key.pose), def.anchor)], duration: 0 };
  }, [def, moving, poseIndex]);

  const first = frames[0];
  const dur = `${duration.toFixed(2)}s`;
  const series = (fn: (j: Joints) => number) => frames.map((f) => fn(f).toFixed(1)).join(';');
  const anim = (attr: string, fn: (j: Joints) => number) =>
    moving ? <animate attributeName={attr} values={series(fn)} dur={dur} repeatCount="indefinite" /> : null;

  const focus = new Set(def.focus);

  const segment = ([name, from, to, side]: Seg) => {
    if (!point(first, from) || !point(first, to)) return null;
    const p = (j: Joints, n: keyof Joints) => point(j, n) ?? point(j, from)!;
    const tone = focus.has(name) ? (side === 'far' ? 'focus-far' : 'focus') : side;
    return (
      <line
        key={name}
        className={`fig-seg fig-${tone}${name === 'torso' ? ' fig-torso' : ''}`}
        x1={p(first, from)[0]}
        y1={p(first, from)[1]}
        x2={p(first, to)[0]}
        y2={p(first, to)[1]}
      >
        {anim('x1', (j) => p(j, from)[0])}
        {anim('y1', (j) => p(j, from)[1])}
        {anim('x2', (j) => p(j, to)[0])}
        {anim('y2', (j) => p(j, to)[1])}
      </line>
    );
  };

  const prop = (spec: PropSpec, i: number) => {
    const at = first[spec.hand];
    if (spec.kind === 'cable') {
      return (
        <line key={`prop-${i}`} className="fig-cable" x1={spec.from[0]} y1={spec.from[1]} x2={at[0]} y2={at[1]}>
          {anim('x2', (j) => j[spec.hand][0])}
          {anim('y2', (j) => j[spec.hand][1])}
        </line>
      );
    }
    const move = moving ? (
      <animateTransform
        attributeName="transform"
        type="translate"
        values={frames.map((f) => `${f[spec.hand][0].toFixed(1)} ${f[spec.hand][1].toFixed(1)}`).join(';')}
        dur={dur}
        repeatCount="indefinite"
      />
    ) : null;
    return (
      <g key={`prop-${i}`} className="fig-weight" transform={`translate(${at[0]} ${at[1]})`}>
        {spec.kind === 'dumbbell' ? (
          <>
            <circle r={4.6} />
            <circle r={1.6} className="fig-weight-hub" />
          </>
        ) : (
          <>
            <rect x={-1.6} y={-7} width={3.2} height={14} rx={1.2} />
            <rect x={-4.5} y={-9} width={9} height={4.2} rx={1.4} />
            <rect x={-4.5} y={4.8} width={9} height={4.2} rx={1.4} />
          </>
        )}
        {move}
      </g>
    );
  };

  const farProps = (def.props ?? []).filter((p) => p.hand === 'handF');
  const nearProps = (def.props ?? []).filter((p) => p.hand === 'handN');

  return (
    <svg
      viewBox={viewBox}
      className={`figure${className ? ` ${className}` : ''}`}
      role="img"
      aria-label={`${def.name}${moving ? ', animated' : ''}`}
    >
      <g className="fig-scenery">{def.scenery}</g>
      {FAR.map(segment)}
      {farProps.map(prop)}
      {TORSO.map(segment)}
      {def.focusHip && (
        <circle className="fig-hip" cx={first.hip[0]} cy={first.hip[1]} r={4.8}>
          {anim('cx', (j) => j.hip[0])}
          {anim('cy', (j) => j.hip[1])}
        </circle>
      )}
      <circle className="fig-head" cx={first.head[0]} cy={first.head[1]} r={SEG.headR}>
        {anim('cx', (j) => j.head[0])}
        {anim('cy', (j) => j.head[1])}
      </circle>
      {NEAR.map(segment)}
      {nearProps.map(prop)}
    </svg>
  );
}

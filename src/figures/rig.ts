// A small 2D figure rig for exercise diagrams.
//
// Angles are in degrees, measured from straight down and turning towards the
// direction the figure faces (+x): 0 = down, 90 = forward, 180 = up, -90 = back.
// Limbs are posed either by absolute segment angles (forward kinematics) or by
// a target for the hand/ankle with a bend direction (two-bone inverse
// kinematics), which keeps planted feet and gripping hands still while the
// body moves.

export type Vec = [number, number];

/** Canvas is 160 × 120; the floor sits at this y. */
export const GROUND = 108;

export const SEG = {
  torso: 30,
  neck: 10,
  headR: 6.5,
  upperArm: 16,
  forearm: 15,
  thigh: 24,
  shin: 23,
  foot: 8,
};

export type LimbSpec =
  | { kind: 'fk'; a: number; b: number; end?: number | null }
  | { kind: 'ik'; to: Vec; bend: 1 | -1; rel?: 'shoulder' | 'hip'; end?: number | null };

/** Limb by segment angles. */
export const fk = (a: number, b: number, end?: number | null): LimbSpec => ({ kind: 'fk', a, b, end });

/** Limb by end target. bend 1 puts the middle joint on the "facing" side of the line. */
export const ik = (to: Vec, bend: 1 | -1 = 1, end?: number | null, rel?: 'shoulder' | 'hip'): LimbSpec => ({
  kind: 'ik',
  to,
  bend,
  end,
  rel,
});

export interface Pose {
  hip: Vec;
  torso: number;
  /** Head tilt relative to the torso line. */
  head?: number;
  armN: LimbSpec;
  armF: LimbSpec;
  legN: LimbSpec;
  legF: LimbSpec;
}

export interface Joints {
  hip: Vec;
  shoulder: Vec;
  head: Vec;
  elbowN: Vec;
  handN: Vec;
  elbowF: Vec;
  handF: Vec;
  kneeN: Vec;
  ankleN: Vec;
  toeN: Vec | null;
  kneeF: Vec;
  ankleF: Vec;
  toeF: Vec | null;
}

export type JointName = Exclude<keyof Joints, 'toeN' | 'toeF'>;

export interface Key {
  pose: Pose;
  /** Seconds held at this pose. */
  hold?: number;
  /** Seconds spent moving from this pose to the next. */
  move?: number;
}

const rad = (deg: number) => (deg * Math.PI) / 180;
export const dir = (deg: number): Vec => [Math.sin(rad(deg)), Math.cos(rad(deg))];
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k];
const angleOf = (from: Vec, to: Vec) => (Math.atan2(to[0] - from[0], to[1] - from[1]) * 180) / Math.PI;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpVec = (a: Vec, b: Vec, t: number): Vec => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const lerpAngle = (a: number, b: number, t: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;

function solveIK(base: Vec, target: Vec, l1: number, l2: number, bend: 1 | -1) {
  const dx = target[0] - base[0];
  const dy = target[1] - base[1];
  const d = Math.hypot(dx, dy) || 0.001;
  const ux = dx / d;
  const uy = dy / d;
  const reach = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, d));
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const mid: Vec = [base[0] + ux * along + uy * bend * h, base[1] + uy * along - ux * bend * h];
  const end: Vec = [base[0] + ux * reach, base[1] + uy * reach];
  return { mid, end };
}

function resolveLimb(base: Vec, spec: LimbSpec, l1: number, l2: number, anchors: Record<'shoulder' | 'hip', Vec>) {
  if (spec.kind === 'fk') {
    const mid = add(base, dir(spec.a), l1);
    return { mid, end: add(mid, dir(spec.b), l2) };
  }
  const target = spec.rel ? add(anchors[spec.rel], spec.to) : spec.to;
  return solveIK(base, target, l1, l2, spec.bend);
}

export function solvePose(pose: Pose): Joints {
  const { hip } = pose;
  const shoulder = add(hip, dir(pose.torso), SEG.torso);
  const head = add(shoulder, dir(pose.torso + (pose.head ?? 0)), SEG.neck);
  const anchors = { shoulder, hip };
  const armN = resolveLimb(shoulder, pose.armN, SEG.upperArm, SEG.forearm, anchors);
  const armF = resolveLimb(shoulder, pose.armF, SEG.upperArm, SEG.forearm, anchors);
  const legN = resolveLimb(hip, pose.legN, SEG.thigh, SEG.shin, anchors);
  const legF = resolveLimb(hip, pose.legF, SEG.thigh, SEG.shin, anchors);
  const toe = (ankle: Vec, spec: LimbSpec) => {
    const end = spec.end === undefined ? 78 : spec.end;
    return end === null ? null : add(ankle, dir(end), SEG.foot);
  };
  return {
    hip,
    shoulder,
    head,
    elbowN: armN.mid,
    handN: armN.end,
    elbowF: armF.mid,
    handF: armF.end,
    kneeN: legN.mid,
    ankleN: legN.end,
    toeN: toe(legN.end, pose.legN),
    kneeF: legF.mid,
    ankleF: legF.end,
    toeF: toe(legF.end, pose.legF),
  };
}

/** Express a solved limb as angles so it can be blended with an angle-posed limb. */
function asFk(base: Vec, mid: Vec, end: Vec, spec: LimbSpec): LimbSpec {
  return fk(angleOf(base, mid), angleOf(mid, end), spec.end);
}

function lerpLimb(a: LimbSpec, b: LimbSpec, t: number, ja: [Vec, Vec, Vec], jb: [Vec, Vec, Vec]): LimbSpec {
  if (a.kind === 'ik' && b.kind === 'ik' && a.rel === b.rel) {
    return ik(lerpVec(a.to, b.to, t), t < 0.5 ? a.bend : b.bend, lerpEnd(a.end, b.end, t), a.rel);
  }
  const fa = a.kind === 'fk' ? a : asFk(...ja, a);
  const fb = b.kind === 'fk' ? b : asFk(...jb, b);
  if (fa.kind !== 'fk' || fb.kind !== 'fk') return fa;
  return fk(lerpAngle(fa.a, fb.a, t), lerpAngle(fa.b, fb.b, t), lerpEnd(fa.end, fb.end, t));
}

function lerpEnd(a: number | null | undefined, b: number | null | undefined, t: number) {
  if (a === null || b === null) return t < 0.5 ? a : b;
  return lerpAngle(a ?? 78, b ?? 78, t);
}

export function blendPose(a: Pose, b: Pose, t: number): Pose {
  const ja = solvePose(a);
  const jb = solvePose(b);
  return {
    hip: lerpVec(a.hip, b.hip, t),
    torso: lerpAngle(a.torso, b.torso, t),
    head: lerp(a.head ?? 0, b.head ?? 0, t),
    armN: lerpLimb(a.armN, b.armN, t, [ja.shoulder, ja.elbowN, ja.handN], [jb.shoulder, jb.elbowN, jb.handN]),
    armF: lerpLimb(a.armF, b.armF, t, [ja.shoulder, ja.elbowF, ja.handF], [jb.shoulder, jb.elbowF, jb.handF]),
    legN: lerpLimb(a.legN, b.legN, t, [ja.hip, ja.kneeN, ja.ankleN], [jb.hip, jb.kneeN, jb.ankleN]),
    legF: lerpLimb(a.legF, b.legF, t, [ja.hip, ja.kneeF, ja.ankleF], [jb.hip, jb.kneeF, jb.ankleF]),
  };
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function translate(j: Joints, by: Vec): Joints {
  const move = (v: Vec): Vec => add(v, by);
  return {
    hip: move(j.hip),
    shoulder: move(j.shoulder),
    head: move(j.head),
    elbowN: move(j.elbowN),
    handN: move(j.handN),
    elbowF: move(j.elbowF),
    handF: move(j.handF),
    kneeN: move(j.kneeN),
    ankleN: move(j.ankleN),
    toeN: j.toeN && move(j.toeN),
    kneeF: move(j.kneeF),
    ankleF: move(j.ankleF),
    toeF: j.toeF && move(j.toeF),
  };
}

export interface Anchor {
  joint: JointName;
  at: Vec;
}

export function pinned(j: Joints, anchor?: Anchor): Joints {
  if (!anchor) return j;
  const current = j[anchor.joint];
  return translate(j, [anchor.at[0] - current[0], anchor.at[1] - current[1]]);
}

/** Sample a looping keyframe sequence into evenly spaced frames. */
export function sampleLoop(keys: Key[], anchor?: Anchor, fps = 15): { frames: Joints[]; duration: number } {
  const spans = keys.map((k) => ({ hold: k.hold ?? 0.5, move: k.move ?? 1 }));
  const duration = spans.reduce((sum, s) => sum + s.hold + s.move, 0);
  const count = Math.max(2, Math.round(duration * fps));
  const frames: Joints[] = [];
  for (let i = 0; i <= count; i++) {
    let time = (i / count) * duration;
    let index = 0;
    while (index < keys.length - 1 && time > spans[index].hold + spans[index].move) {
      time -= spans[index].hold + spans[index].move;
      index += 1;
    }
    const current = keys[index].pose;
    const next = keys[(index + 1) % keys.length].pose;
    const t = time <= spans[index].hold ? 0 : ease(Math.min(1, (time - spans[index].hold) / spans[index].move));
    frames.push(pinned(solvePose(t === 0 ? current : blendPose(current, next, t)), anchor));
  }
  return { frames, duration };
}

/** A 4:3 viewBox that fits every frame of the figure, so the figure fills small thumbnails. */
export function frameFor(frames: Joints[], grounded: boolean, include: Vec[] = [], pad = 9): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const j of frames) {
    for (const value of Object.values(j) as (Vec | null)[]) {
      if (!value) continue;
      minX = Math.min(minX, value[0]);
      maxX = Math.max(maxX, value[0]);
      minY = Math.min(minY, value[1]);
      maxY = Math.max(maxY, value[1]);
    }
    minY = Math.min(minY, j.head[1] - SEG.headR);
  }
  for (const [x, y] of include) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  minX -= pad;
  maxX += pad;
  minY -= pad;
  maxY = grounded ? Math.max(maxY + 4, GROUND + 5) : maxY + pad;
  let w = maxX - minX;
  let h = maxY - minY;
  if (w / h < 4 / 3) {
    const extra = (h * 4) / 3 - w;
    minX -= extra / 2;
    w = (h * 4) / 3;
  } else {
    const extra = (w * 3) / 4 - h;
    minY -= extra; // grow upwards so the floor stays at the bottom edge
    h = (w * 3) / 4;
  }
  return [minX, minY, w, h];
}

// Every exercise figure: keyframes, equipment and the muscles to highlight.
// Canvas is 160 × 120, ground at y = 108, figures face right.

import { Bench, Ground } from './scenery';
import { fk, GROUND, ik, type Pose } from './rig';
import type { FigureDef } from './types';

const standingArms = { armN: fk(6, 14), armF: fk(-4, 4) };

// ---------- Legs ----------

const splitTop: Pose = {
  hip: [80, 64],
  torso: 180,
  ...standingArms,
  legN: ik([104, 104], 1, 80),
  legF: ik([54, 99], 1, 40),
};

export const splitSquat: FigureDef = {
  name: 'Split squat',
  keys: [
    { pose: splitTop, hold: 0.4, move: 1.3 },
    { pose: { ...splitTop, hip: [78, 87] }, hold: 0.4, move: 1.1 },
  ],
  still: 1,
  focus: ['thighN'],
  scenery: <Ground />,
};

const rdlTop: Pose = {
  hip: [76, 58],
  torso: 180,
  armN: fk(0, 0),
  armF: fk(-2, -2),
  legN: ik([80, 104], 1),
  legF: ik([77, 104], 1),
};

export const rdl: FigureDef = {
  name: 'Dumbbell Romanian deadlift',
  keys: [
    { pose: rdlTop, hold: 0.4, move: 1.4 },
    { pose: { ...rdlTop, hip: [64, 62], torso: 102, head: -6, armN: fk(2, 2), armF: fk(-1, -1) }, hold: 0.3, move: 1.1 },
  ],
  still: 1,
  focus: ['thighN', 'thighF'],
  focusHip: true,
  scenery: <Ground />,
  props: [
    { kind: 'dumbbell', hand: 'handF' },
    { kind: 'dumbbell', hand: 'handN' },
  ],
};

const gobletTop: Pose = {
  hip: [74, 58],
  torso: 178,
  armN: ik([9, 13], -1, null, 'shoulder'),
  armF: ik([7, 13], -1, null, 'shoulder'),
  legN: ik([84, 104], 1),
  legF: ik([81, 104], 1),
};

export const gobletSquat: FigureDef = {
  name: 'Goblet box squat',
  keys: [
    { pose: gobletTop, hold: 0.4, move: 1.4 },
    { pose: { ...gobletTop, hip: [61, 80], torso: 158 }, hold: 0.4, move: 1.1 },
  ],
  still: 1,
  focus: ['thighN', 'thighF'],
  scenery: (
    <>
      <Ground />
      <rect className="fig-box" x={40} y={85} width={26} height={GROUND - 85} rx={2} />
    </>
  ),
  props: [{ kind: 'goblet', hand: 'handN' }],
};

const thrustBottom: Pose = {
  hip: [72, 95],
  torso: -133.7,
  head: -25,
  armN: fk(-95, -95),
  armF: fk(-92, -92),
  legN: ik([103, 104], 1),
  legF: ik([100, 104], 1),
};

export const hipThrust: FigureDef = {
  name: 'Hip thrust',
  keys: [
    { pose: thrustBottom, hold: 0.3, move: 1.0 },
    { pose: { ...thrustBottom, hip: [80, 72], torso: -90, head: -35 }, hold: 0.8, move: 1.3 },
  ],
  still: 1,
  focus: ['thighN'],
  focusHip: true,
  include: [[30, 78]],
  scenery: (
    <>
      <Ground />
      <Bench x1={10} x2={52} y={77} />
    </>
  ),
};

const nordicArms = { armN: fk(28, 150), armF: fk(24, 146) };
const nordicLegs = (thigh: number) => ({ legN: fk(thigh, -90, -60), legF: fk(thigh, -90, -60) });

export const nordic: FigureDef = {
  name: 'Nordic hamstring curl',
  keys: [
    { pose: { hip: [60, 77], torso: 180, ...nordicArms, ...nordicLegs(0) }, hold: 0.5, move: 2.6 },
    { pose: { hip: [60, 77], torso: 108, head: 8, armN: fk(40, 70), armF: fk(36, 66), ...nordicLegs(-72) }, hold: 0, move: 0.4 },
    {
      pose: {
        hip: [60, 77],
        torso: 96,
        head: 10,
        armN: ik([7, 9], -1, null, 'shoulder'),
        armF: ik([5, 9], -1, null, 'shoulder'),
        ...nordicLegs(-84),
      },
      hold: 0.4,
      move: 1.2,
    },
  ],
  still: 1,
  anchor: { joint: 'kneeN', at: [58, 101] },
  include: [[26, 92]],
  focus: ['thighN', 'thighF'],
  scenery: (
    <>
      <Ground />
      <rect className="fig-box" x={44} y={103} width={28} height={5} rx={1.5} />
      <circle className="fig-roller" cx={30} cy={95} r={5} />
      <line className="fig-kit-line" x1={30} x2={30} y1={100} y2={GROUND} />
    </>
  ),
};

// Side-lying moves are drawn from the front, so the body runs left to right.
export const copenhagen: FigureDef = {
  name: 'Copenhagen plank',
  keys: [
    {
      pose: {
        hip: [70, 98],
        torso: -104.8,
        armN: fk(-25, -90),
        armF: fk(76, 76),
        legN: fk(128.9, 90, null),
        legF: fk(88, 90, null),
      },
      hold: 0.6,
      move: 1.0,
    },
    {
      pose: {
        hip: [64.8, 85.7],
        torso: -83.7,
        armN: fk(0, -90),
        armF: fk(96, 96),
        legN: fk(96.5, 90, null),
        legF: fk(75, 90, null),
      },
      hold: 2.0,
      move: 1.0,
    },
  ],
  still: 1,
  anchor: { joint: 'elbowN', at: [35, 105] },
  focus: ['thighN'],
  scenery: (
    <>
      <Ground />
      <Bench x1={80} x2={150} y={86} />
    </>
  ),
};

// ---------- Upper ----------

const pullTop: Pose = {
  hip: [73.8, 57.3],
  torso: 168,
  head: 8,
  armN: ik([90, 8], -1, null),
  armF: ik([88, 8], -1, null),
  legN: fk(16, -34, 24),
  legF: fk(12, -28, 24),
};

export const pullUp: FigureDef = {
  name: 'Pull-up',
  keys: [
    { pose: pullTop, hold: 0.4, move: 1.5 },
    { pose: { ...pullTop, hip: [82.9, 65.9], torso: 176, head: 0 }, hold: 0.4, move: 1.1 },
  ],
  still: 0,
  grounded: false,
  focus: ['upperArmN', 'torso'],
  scenery: (
    <g className="fig-kit">
      <line x1={50} x2={120} y1={6} y2={6} className="fig-bar" />
    </g>
  ),
};

const inclineBottom: Pose = {
  hip: [66, 78],
  torso: -145,
  head: -8,
  armN: ik([58, 55], -1, null),
  armF: ik([56, 55], -1, null),
  legN: ik([98, 104], 1),
  legF: ik([95, 104], 1),
};

export const inclineBench: FigureDef = {
  name: 'Incline bench press',
  keys: [
    { pose: inclineBottom, hold: 0.3, move: 1.0 },
    { pose: { ...inclineBottom, armN: ik([57, 23], -1, null), armF: ik([55, 23], -1, null) }, hold: 0.3, move: 1.4 },
  ],
  still: 1,
  focus: ['upperArmN', 'torso'],
  scenery: (
    <>
      <Ground />
      <g className="fig-kit">
        <line x1={50} x2={50} y1={62} y2={GROUND} />
        <line x1={72} x2={72} y1={86} y2={GROUND} />
        <line className="fig-pad-line" x1={61} y1={82} x2={35} y2={45} />
        <line className="fig-pad-line" x1={56} y1={85} x2={82} y2={85} />
      </g>
    </>
  ),
  props: [
    { kind: 'dumbbell', hand: 'handF' },
    { kind: 'dumbbell', hand: 'handN' },
  ],
};

const rowPull: Pose = {
  hip: [56, 80],
  torso: 182,
  armN: ik([66, 62], -1, null),
  armF: ik([64, 62], -1, null),
  legN: ik([101, 92], 1, 170),
  legF: ik([99, 93], 1, 170),
};

export const seatedRow: FigureDef = {
  name: 'Seated row',
  keys: [
    { pose: { ...rowPull, torso: 168, armN: ik([92, 60], -1, null), armF: ik([90, 60], -1, null) }, hold: 0.3, move: 1.0 },
    { pose: rowPull, hold: 0.6, move: 1.4 },
  ],
  still: 1,
  focus: ['upperArmN', 'torso'],
  include: [[132, 40]],
  scenery: (
    <>
      <Ground />
      <g className="fig-kit">
        <rect className="fig-box" x={36} y={85} width={36} height={5} rx={2} />
        <line x1={54} x2={54} y1={90} y2={GROUND} />
        <line x1={107} x2={110} y1={78} y2={GROUND} />
        <rect className="fig-box" x={126} y={22} width={10} height={GROUND - 22} rx={2} />
        <circle className="fig-pulley" cx={124} cy={62} r={3} />
      </g>
    </>
  ),
  props: [{ kind: 'cable', from: [124, 62], hand: 'handN' }],
};

const dipTop: Pose = {
  hip: [81.4, 53.9],
  torso: 175,
  armN: ik([86, 54], -1, null),
  armF: ik([84, 54], -1, null),
  legN: fk(12, -55, 30),
  legF: fk(8, -50, 30),
};

export const dips: FigureDef = {
  name: 'Dips',
  keys: [
    { pose: dipTop, hold: 0.4, move: 1.2 },
    { pose: { ...dipTop, hip: [69.7, 69.2], torso: 160, legN: fk(20, -45, 30), legF: fk(16, -40, 30) }, hold: 0.3, move: 1.0 },
  ],
  still: 1,
  focus: ['upperArmN', 'forearmN'],
  scenery: (
    <>
      <Ground />
      <g className="fig-kit">
        <line className="fig-bar" x1={62} x2={114} y1={56} y2={56} />
        <line x1={68} x2={68} y1={56} y2={GROUND} />
        <line x1={108} x2={108} y1={56} y2={GROUND} />
      </g>
    </>
  ),
};

// ---------- Core ----------

const tabletop: Pose = {
  hip: [92, 101],
  torso: -90,
  armN: fk(180, 180),
  armF: fk(176, 176),
  legN: fk(180, 90, 150),
  legF: fk(176, 90, 150),
};

export const deadBug: FigureDef = {
  name: 'Dead bug',
  keys: [
    { pose: tabletop, hold: 0.3, move: 1.0 },
    { pose: { ...tabletop, armN: fk(-96, -96), legF: fk(96, 96, 170) }, hold: 0.5, move: 1.0 },
    { pose: tabletop, hold: 0.3, move: 1.0 },
    { pose: { ...tabletop, armF: fk(-96, -96), legN: fk(96, 96, 170) }, hold: 0.5, move: 1.0 },
  ],
  still: 1,
  focus: ['torso'],
  scenery: <Ground />,
};

export const sidePlank: FigureDef = {
  name: 'Side plank',
  keys: [
    {
      pose: { hip: [64, 101], torso: -113, armN: fk(-5, 90), armF: fk(150, 150), legN: ik([114, 104], 1, null), legF: ik([114, 101], 1, null) },
      hold: 0.6,
      move: 1.0,
    },
    {
      pose: { hip: [64.5, 94.5], torso: -100.6, armN: fk(0, 90), armF: fk(180, 180), legN: ik([114, 104], 1, null), legF: ik([114, 101], 1, null) },
      hold: 2.2,
      move: 1.0,
    },
  ],
  still: 1,
  anchor: { joint: 'elbowN', at: [35, 105] },
  focus: ['torso'],
  scenery: <Ground />,
};

export const plank: FigureDef = {
  name: 'Plank',
  keys: [
    {
      pose: { hip: [62.4, 92.7], torso: 99, head: -4, armN: fk(0, 90), armF: fk(-4, 88), legN: ik([17, 100], 1, 30), legF: ik([15, 99], 1, 30) },
    },
  ],
  still: 0,
  focus: ['torso'],
  scenery: <Ground />,
};

const pallofStart: Pose = {
  hip: [80, 62],
  torso: 180,
  armN: ik([8, 10], -1, null, 'shoulder'),
  armF: ik([6, 10], -1, null, 'shoulder'),
  legN: ik([84, 104], 1),
  legF: ik([77, 104], 1),
};

export const pallof: FigureDef = {
  name: 'Pallof press',
  keys: [
    { pose: pallofStart, hold: 0.4, move: 0.8 },
    { pose: { ...pallofStart, armN: ik([29, 6], -1, null, 'shoulder'), armF: ik([27, 6], -1, null, 'shoulder') }, hold: 1.2, move: 0.8 },
  ],
  still: 1,
  focus: ['torso'],
  scenery: (
    <>
      <Ground />
      <g className="fig-kit fig-behind">
        <rect className="fig-box" x={66} y={18} width={12} height={GROUND - 18} rx={2} />
        <circle className="fig-pulley" cx={72} cy={42} r={3} />
      </g>
    </>
  ),
  props: [{ kind: 'cable', from: [72, 42], hand: 'handN' }],
};

// ---------- Warm-up ----------

const bridgeDown: Pose = {
  hip: [70, 101],
  torso: -90,
  armN: fk(90, 90),
  armF: fk(88, 88),
  legN: ik([96, 104], 1),
  legF: ik([93, 104], 1),
};

export const gluteBridge: FigureDef = {
  name: 'Glute bridge',
  keys: [
    { pose: bridgeDown, hold: 0.3, move: 0.9 },
    { pose: { ...bridgeDown, hip: [66, 85], torso: -58.4, head: -32 }, hold: 0.6, move: 0.9 },
  ],
  still: 1,
  focus: ['thighN'],
  focusHip: true,
  scenery: <Ground />,
};

const swing: Pose = {
  hip: [78, 58],
  torso: 180,
  armN: ik([118, 46], -1, null),
  armF: fk(-6, 4),
  legN: fk(38, 30),
  legF: ik([78, 106], 1),
};

export const legSwing: FigureDef = {
  name: 'Leg swings',
  keys: [
    { pose: swing, hold: 0.1, move: 0.7 },
    { pose: { ...swing, legN: fk(-32, -40) }, hold: 0.1, move: 0.7 },
  ],
  still: 0,
  focus: ['thighN'],
  include: [[124, 50]],
  scenery: (
    <>
      <Ground />
      <line className="fig-wall" x1={122} x2={122} y1={14} y2={GROUND} />
    </>
  ),
};

/** Exercise id (from program.ts) to its figure. */
export const figures: Record<string, FigureDef> = {
  'warmup-bridge': gluteBridge,
  'warmup-swings': legSwing,
  'a-split': splitSquat,
  'a-rdl': rdl,
  'a-copenhagen': copenhagen,
  'a-pullup': pullUp,
  'a-incline': inclineBench,
  'a-deadbug': deadBug,
  'a-sideplank': sidePlank,
  'b-goblet': gobletSquat,
  'b-thrust': hipThrust,
  'b-nordic': nordic,
  'b-row': seatedRow,
  'b-dips': dips,
  'b-pallof': pallof,
  'b-plank': plank,
};

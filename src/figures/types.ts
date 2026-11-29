import type { ReactNode } from 'react';
import type { Anchor, Key, Vec } from './rig';

export type SegmentName =
  | 'torso'
  | 'thighN'
  | 'shinN'
  | 'footN'
  | 'thighF'
  | 'shinF'
  | 'footF'
  | 'upperArmN'
  | 'forearmN'
  | 'upperArmF'
  | 'forearmF';

export type Hand = 'handN' | 'handF';

export type PropSpec =
  | { kind: 'dumbbell'; hand: Hand }
  | { kind: 'goblet'; hand: Hand }
  | { kind: 'cable'; from: Vec; hand: Hand };

export interface FigureDef {
  name: string;
  keys: Key[];
  /** Which key to show when the figure is still. */
  still: number;
  anchor?: Anchor;
  /** Segments drawn in blue: the main muscles working. */
  focus: SegmentName[];
  /** Draw a blue dot at the hip for glute-led moves. */
  focusHip?: boolean;
  /** Keep the ground line in frame (false for hanging moves). */
  grounded?: boolean;
  /** Extra points (equipment) to keep in frame. */
  include?: Vec[];
  scenery?: ReactNode;
  props?: PropSpec[];
}

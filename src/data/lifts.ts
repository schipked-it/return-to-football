// What the training log tracks for each exercise, and how each one progresses.
// Ids match the exercises in program.ts; extras are lifts done on top of the plan.

import { sessions, type Session } from './program';
import type { SoreArea } from '../lib/log';

/**
 * load:  weight and reps per set (pull-ups and dips log the weight added to bodyweight).
 * check: done, cut short or skipped only (warm-ups, holds, core, Nordics).
 */
export type Measure = 'load' | 'check';

export interface Lift {
  id: string;
  name: string;
  measure: Measure;
  /** How the weight is counted, shown next to the number. */
  unit?: 'kg each' | 'kg' | 'kg added';
  sets?: number;
  /** Rep range for double progression: build reps to the top, then add weight. */
  reps?: [number, number];
  /** The smallest weight jump. */
  step?: number;
  perLeg?: boolean;
  extra?: boolean;
  /** Areas that, if still sore, mean repeating last time instead of adding. */
  sore?: SoreArea[];
}

const load = (
  id: string,
  name: string,
  unit: Lift['unit'],
  reps: [number, number],
  opts: Partial<Lift> = {},
): Lift => ({ id, name, measure: 'load', unit, sets: 3, reps, step: 2.5, ...opts });

const tracked: Lift[] = [
  load('a-split', 'Split squat', 'kg each', [8, 10], {
    perLeg: true,
    sore: ['quads', 'glutes', 'groin-left', 'groin-right'],
  }),
  load('a-rdl', 'Dumbbell Romanian deadlift', 'kg each', [8, 10], { sore: ['hamstrings', 'glutes', 'back'] }),
  load('a-pullup', 'Pull-ups', 'kg added', [6, 10], { sore: ['upper'] }),
  load('a-incline', 'Incline press', 'kg each', [8, 10], { sore: ['upper'] }),
  load('b-goblet', 'Goblet box squat', 'kg', [8, 10], { sore: ['quads', 'glutes', 'groin-left', 'groin-right'] }),
  load('b-thrust', 'Hip thrust', 'kg', [8, 10], { sore: ['glutes', 'hamstrings'] }),
  load('b-row', 'Seated row', 'kg', [8, 10], { sore: ['upper'] }),
  load('b-dips', 'Dips', 'kg added', [6, 10], { sore: ['upper'] }),
  load('x-cs-row', 'Chest-supported T-bar row', 'kg', [8, 10], { extra: true, sore: ['upper', 'back'] }),
];

const byId = new Map<string, Lift>(tracked.map((lift) => [lift.id, lift]));

// Everything else in the plan is logged as done / cut short / skipped.
for (const session of Object.values(sessions)) {
  for (const block of session.blocks) {
    for (const exercise of block.exercises) {
      if (!byId.has(exercise.id)) byId.set(exercise.id, { id: exercise.id, name: exercise.name, measure: 'check' });
    }
  }
}

export const lifts = byId;
export const extras = tracked.filter((lift) => lift.extra);
export const loadLifts = tracked;

export function liftFor(id: string): Lift {
  return byId.get(id) ?? { id, name: id, measure: 'check' };
}

/** The exercises of a gym session in order, warm-up first. */
export function sessionExerciseIds(session: Session): string[] {
  return session.blocks.flatMap((block) => block.exercises.map((exercise) => exercise.id));
}

export const formatKg = (kg: number) => (Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace(/\.0$/, ''));

/** "15 kg each", "+2.5 kg", "bodyweight" */
export function formatLoad(lift: Lift, kg: number): string {
  if (lift.unit === 'kg added') return kg > 0 ? `+${formatKg(kg)} kg` : 'bodyweight';
  return `${formatKg(kg)} ${lift.unit ?? 'kg'}`;
}

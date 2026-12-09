// What the training log tracks for each exercise, and how each one progresses.
// Ids match the exercises in program.ts; extras are lifts done on top of the plan.

import { ladders, sessions, type Exercise, type Ladder, type Session } from './program';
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
  /** Most the AI coach may start this lift at before there's any history. */
  firstMax?: number;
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
    firstMax: 12.5,
  }),
  load('a-rdl', 'Dumbbell Romanian deadlift', 'kg each', [8, 10], {
    sore: ['hamstrings', 'glutes', 'back'],
    firstMax: 12.5,
  }),
  load('a-pullup', 'Pull-ups', 'kg added', [6, 10], { sore: ['upper'], firstMax: 0 }),
  load('a-incline', 'Incline press', 'kg each', [8, 10], { sore: ['upper'], firstMax: 25 }),
  load('b-goblet', 'Goblet box squat', 'kg', [8, 10], {
    sore: ['quads', 'glutes', 'groin-left', 'groin-right'],
    firstMax: 20,
  }),
  load('b-thrust', 'Hip thrust', 'kg', [8, 10], { sore: ['glutes', 'hamstrings'], firstMax: 40 }),
  load('b-row', 'Seated row', 'kg', [8, 10], { sore: ['upper'], firstMax: 50 }),
  load('b-dips', 'Dips', 'kg added', [6, 10], { sore: ['upper'], firstMax: 0 }),
  load('x-cs-row', 'Chest-supported T-bar row', 'kg', [8, 10], {
    extra: true,
    sore: ['upper', 'back'],
    firstMax: 50,
  }),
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

const exercisesById = new Map<string, Exercise>(
  Object.values(sessions).flatMap((session) =>
    session.blocks.flatMap((block) => block.exercises.map((e) => [e.id, e])),
  ),
);

/** The plan's entry for an exercise, if it's in Gym A or Gym B. */
export const exerciseFor = (id: string): Exercise | undefined => exercisesById.get(id);

/** The progression ladder an exercise climbs, if any. */
export function ladderFor(id: string): Ladder | null {
  const ladderId = exercisesById.get(id)?.ladder;
  return ladderId ? (ladders.find((l) => l.id === ladderId) ?? null) : null;
}

/** "Step 2: Split squat + dumbbells, 12.5 kg each × 8 a leg" — what a target asks for, in words. */
export function describeTarget(
  lift: Lift,
  target: { kg: number; reps: number; step?: number; skip?: boolean },
): string {
  if (target.skip) return 'Skip it next time';
  const parts: string[] = [];
  const ladder = ladderFor(lift.id);
  if (target.step && ladder) parts.push(`Step ${target.step}: ${ladder.steps[target.step - 1]}`);
  if (lift.measure === 'load')
    parts.push(`${formatLoad(lift, target.kg)} × ${target.reps}${lift.perLeg ? ' a leg' : ''}`);
  return parts.join(', ');
}

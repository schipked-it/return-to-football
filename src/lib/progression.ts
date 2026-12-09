// Double progression: build each lift's reps to the top of its range, then add
// the smallest weight jump and start again at the bottom. If something hurt,
// back off one jump instead.

import { week } from '../data/program';
import { ladderFor, liftFor, formatKg, type Lift } from '../data/lifts';
import { addDays } from './runRamp';
import {
  areaName,
  isoDate,
  parseIso,
  type CheckIn,
  type CoachTarget,
  type LogDoc,
  type LogEntry,
  type LoggedSession,
  type LoggedSet,
  type SoreArea,
} from './log';

export interface HistoryPoint {
  date: Date;
  session: LoggedSession;
  entry: LogEntry;
  top: LoggedSet;
}

export type TargetKind = 'up' | 'reps' | 'hold' | 'back';

export interface Target {
  kg: number;
  reps: number;
  sets: number;
  kind: TargetKind;
  why: string;
  /** Set by the AI coach rather than the rules. */
  coach?: boolean;
  /** Ladder step to use, 1–4. */
  step?: number;
  /** Sit this one out next time. */
  skip?: boolean;
}

export interface ProjectedPoint {
  date: Date;
  kg: number;
  reps: number;
}

/** Heaviest set, then the most reps at that weight. */
export function topSet(sets: LoggedSet[]): LoggedSet {
  return sets.reduce(
    (best, set) => (set.kg > best.kg || (set.kg === best.kg && set.reps > best.reps) ? set : best),
    sets[0],
  );
}

/** Every logged session of a lift that has sets in it, oldest first. */
export function historyFor(doc: LogDoc, liftId: string): HistoryPoint[] {
  const points: HistoryPoint[] = [];
  for (const session of doc.sessions) {
    const entry = session.entries.find((e) => e.exerciseId === liftId);
    if (!entry || entry.status === 'skipped' || entry.sets.length === 0) continue;
    points.push({ date: parseIso(session.date), session, entry, top: topSet(entry.sets) });
  }
  return points.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export function nextTarget(lift: Lift, last: LogEntry): Target | null {
  if (lift.measure !== 'load' || last.sets.length === 0) return null;
  const [low, high] = lift.reps ?? [8, 10];
  const step = lift.step ?? 2.5;
  const sets = lift.sets ?? 3;
  const top = topSet(last.sets);
  const atTop = last.sets.filter((s) => s.kg === top.kg);
  const fewest = Math.min(...atTop.map((s) => s.reps));
  const leg = lift.perLeg ? ' a leg' : '';

  if (last.pain) {
    return {
      kg: Math.max(0, top.kg - step),
      reps: low,
      sets,
      kind: 'back',
      why: `Something hurt last time. Back off ${formatKg(step)} kg and build up again once it’s pain-free.`,
    };
  }
  if (last.status === 'cut') {
    return { kg: top.kg, reps: low, sets, kind: 'hold', why: 'Cut short last time. Same weight, all the sets.' };
  }
  if (atTop.length >= sets && fewest >= high) {
    return {
      kg: top.kg + step,
      reps: low,
      sets,
      kind: 'up',
      why: `Every set hit ${high}${leg}. Add ${formatKg(step)} kg and drop back to ${low}.`,
    };
  }
  const reps = Math.min(high, Math.max(low, fewest + 1));
  return { kg: top.kg, reps, sets, kind: 'reps', why: `Same weight. Aim for ${reps}${leg} on every set.` };
}

/** What the rules alone say: double progression, backing off for pain, holding for soreness. */
export function ruleTargetFor(doc: LogDoc, liftId: string, on?: Date): Target | null {
  const history = historyFor(doc, liftId);
  const last = history[history.length - 1];
  if (!last) return null;
  const lift = liftFor(liftId);
  const target = nextTarget(lift, last.entry);
  return target && on ? withSoreness(target, lift, last.entry, checkInFor(doc, on)) : target;
}

/**
 * The next target: the AI coach's if it has one for this exercise that's still
 * current, kept within safe limits, otherwise the rules'.
 */
export function targetFor(doc: LogDoc, liftId: string, on?: Date): Target | null {
  const rule = ruleTargetFor(doc, liftId, on);
  const advice = coachTargetFor(doc, liftId);
  if (!advice) return rule;
  const lift = liftFor(liftId);
  const history = historyFor(doc, liftId);
  return applyCoach(lift, rule, advice, history[history.length - 1]?.entry ?? null, lastStepFor(doc, liftId));
}

/** The coach's advice for an exercise, unless it's been logged since the coach last ran. */
export function coachTargetFor(doc: LogDoc, exerciseId: string): CoachTarget | null {
  const plan = doc.coach;
  const advice = plan?.targets.find((t) => t.exerciseId === exerciseId);
  if (!plan || !advice) return null;
  const seen = new Set(plan.sessionIds);
  const loggedSince = doc.sessions.some(
    (s) => !seen.has(s.id) && s.entries.some((e) => e.exerciseId === exerciseId && e.status !== 'skipped'),
  );
  return loggedSince ? null : advice;
}

/** The ladder step last logged for an exercise. */
export function lastStepFor(doc: LogDoc, exerciseId: string): number | null {
  for (let i = doc.sessions.length - 1; i >= 0; i -= 1) {
    const entry = doc.sessions[i].entries.find((e) => e.exerciseId === exerciseId && e.status !== 'skipped');
    if (entry?.step) return entry.step;
  }
  return null;
}

function clampStep(step: number, last: number | null): { step: number; capped: boolean } {
  const ceiling = last ? Math.min(4, last + 1) : 2;
  const clamped = Math.max(1, Math.min(ceiling, Math.round(step)));
  return { step: clamped, capped: clamped !== step };
}

/**
 * Turn the coach's advice into a target, capped so it can never add more than
 * one weight jump over last time (or start a new lift heavier than `firstMax`).
 */
export function applyCoach(
  lift: Lift,
  rule: Target | null,
  advice: CoachTarget,
  last: LogEntry | null,
  lastStep: number | null,
): Target | null {
  // Exercises without weights only take a ladder step or a skip from the coach.
  if (lift.measure !== 'load' && !(advice.step && ladderFor(lift.id)) && !advice.skip) return rule;
  const [low, high] = lift.reps ?? [8, 10];
  const jump = lift.step ?? 2.5;
  const top = last && last.sets.length > 0 ? topSet(last.sets) : null;
  let capped = false;

  const ceilingKg = top ? top.kg + jump : (lift.firstMax ?? 0);
  let kg = advice.kg ?? rule?.kg ?? (lift.measure === 'load' ? null : 0);
  if (kg === null) return rule;
  if (kg > ceilingKg) {
    kg = ceilingKg;
    capped = true;
  }
  kg = Math.max(0, Math.round(kg / 0.25) * 0.25);

  const reps = Math.max(1, Math.min(high + 2, Math.round(advice.reps ?? rule?.reps ?? low)));
  const sets = Math.max(1, Math.min((lift.sets ?? 3) + 1, Math.round(advice.sets ?? rule?.sets ?? lift.sets ?? 3)));
  const step = advice.step && ladderFor(lift.id) ? clampStep(advice.step, lastStep) : null;
  const stepCapped = step?.capped ?? false;

  let kind: TargetKind = 'hold';
  if (advice.skip) kind = 'back';
  else if (top) {
    const fewest = Math.min(...last!.sets.filter((s) => s.kg === top.kg).map((s) => s.reps));
    if (kg > top.kg) kind = 'up';
    else if (kg < top.kg || (step && lastStep && step.step < lastStep)) kind = 'back';
    else if (reps > fewest) kind = 'reps';
  }

  return {
    kg,
    reps,
    sets,
    kind,
    why: `${advice.why}${capped ? ' (Capped at one weight jump above last time.)' : ''}${
      stepCapped ? ' (Capped at one ladder step up.)' : ''
    }`,
    coach: true,
    ...(step ? { step: step.step } : {}),
    ...(advice.skip ? { skip: true } : {}),
  };
}

/** The check-in for a day, or failing that the day before. */
export function checkInFor(doc: LogDoc, on: Date): CheckIn | null {
  const checkins = doc.checkins ?? [];
  return (
    checkins.find((c) => c.date === isoDate(on)) ?? checkins.find((c) => c.date === isoDate(addDays(on, -1))) ?? null
  );
}

/** Areas rated Sore or Very, worst first. */
export function soreAreas(checkIn: CheckIn | null, within?: SoreArea[]): SoreArea[] {
  if (!checkIn) return [];
  return (Object.entries(checkIn.soreness) as [SoreArea, number][])
    .filter(([area, level]) => level >= 2 && (!within || within.includes(area)))
    .sort((a, b) => b[1] - a[1])
    .map(([area]) => area);
}

export function listAreas(areas: SoreArea[]): string {
  const names = areas.map((a) => areaName(a).toLowerCase());
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : (names[0] ?? '');
}

/**
 * Soreness isn't injury, but don't add load on top of it: if the muscles a lift
 * uses are still Sore or Very, repeat last time instead of progressing.
 */
export function withSoreness(target: Target, lift: Lift, last: LogEntry, checkIn: CheckIn | null): Target {
  if (target.kind === 'back' || target.kind === 'hold') return target;
  const sore = soreAreas(checkIn, lift.sore);
  if (sore.length === 0) return target;
  const top = topSet(last.sets);
  const fewest = Math.min(...last.sets.filter((s) => s.kg === top.kg).map((s) => s.reps));
  const very = sore.some((area) => checkIn?.soreness[area] === 3);
  const names = listAreas(sore);
  return {
    ...target,
    kg: top.kg,
    reps: fewest,
    kind: 'hold',
    why: `${names[0].toUpperCase()}${names.slice(1)} still sore. Repeat last time instead of adding.${
      very ? ' If it’s still very sore after the warm-up, go lighter.' : ''
    }`,
  };
}

/** The next plan day for this session after `after` (Gym A: Mon, Fri; Gym B: Wed). */
export function nextSessionDate(sessionId: 'A' | 'B', after: Date): Date {
  const kind = sessionId === 'A' ? 'gymA' : 'gymB';
  for (let i = 1; i <= 7; i += 1) {
    const date = addDays(after, i);
    if (week[(date.getDay() + 6) % 7].kind === kind) return date;
  }
  return addDays(after, 7);
}

/**
 * Where the lift goes if every week goes to plan: one step of double
 * progression a week (Friday's Gym A is optional, so a week is the unit).
 */
export function projection(lift: Lift, history: HistoryPoint[], weeks = 8, from?: Target | null): ProjectedPoint[] {
  const last = history[history.length - 1];
  if (!last) return [];
  const first = from && !from.skip ? from : nextTarget(lift, last.entry);
  if (!first) return [];
  const [low, high] = lift.reps ?? [8, 10];
  const step = lift.step ?? 2.5;
  const start = nextSessionDate(last.session.sessionId, last.date);

  const points: ProjectedPoint[] = [{ date: start, kg: first.kg, reps: first.reps }];
  let { kg, reps } = first;
  for (let i = 1; i < weeks; i += 1) {
    if (reps < high) reps += 1;
    else {
      kg += step;
      reps = low;
    }
    points.push({ date: addDays(start, 7 * i), kg, reps });
  }
  return points;
}

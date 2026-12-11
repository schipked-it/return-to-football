// What the AI coach gets to read: the plan, each exercise's rules, what the
// rules alone would set next, and the recent log. The server adds the coaching
// instructions; this is just the data.

import { dropBack, emergency, moveUp, sessions, stopAndCheck, week } from '../data/program';
import { extras, ladderFor, liftFor } from '../data/lifts';
import { addDaysIso, isoDate, type LogDoc } from './log';
import { buildRamp } from './runRamp';
import { lastStepFor, ruleTargetFor } from './progression';

export function buildCoachContext(doc: LogDoc, today: Date) {
  const todayIso = isoDate(today);
  const sessionsSince = addDaysIso(todayIso, -56);
  const checkinsSince = addDaysIso(todayIso, -28);

  const planned = (['A', 'B'] as const).flatMap((sessionId) =>
    sessions[sessionId].blocks.flatMap((block) =>
      block.exercises.map((exercise) => ({ exercise, sessionId, block: block.title })),
    ),
  );
  const extraLifts = extras.map((lift) => ({
    exercise: { id: lift.id, name: lift.name, dose: '', cue: undefined },
    sessionId: 'extra' as const,
    block: 'Extra (not in the plan)',
  }));

  const lifts = [...planned, ...extraLifts].map(({ exercise, sessionId, block }) => {
    const lift = liftFor(exercise.id);
    const ladder = ladderFor(exercise.id);
    return {
      id: exercise.id,
      name: exercise.name,
      session: sessionId,
      block,
      plannedDose: exercise.dose || undefined,
      cue: exercise.cue,
      measure: lift.measure,
      ...(lift.measure === 'load'
        ? {
            unit: lift.unit,
            sets: lift.sets,
            repRange: lift.reps,
            weightJumpKg: lift.step,
            perLeg: lift.perLeg ?? false,
            startingMaxKg: lift.firstMax,
            usesAreas: lift.sore,
          }
        : {}),
      ...(ladder
        ? { ladder: { steps: ladder.steps, note: ladder.note }, lastLadderStep: lastStepFor(doc, exercise.id) }
        : {}),
    };
  });

  const ruleTargets = Object.fromEntries(
    lifts
      .map((l) => [l.id, ruleTargetFor(doc, l.id, today)] as const)
      .filter(([, t]) => t !== null)
      .map(([id, t]) => [id, { kg: t!.kg, reps: t!.reps, sets: t!.sets, why: t!.why }]),
  );

  return {
    today: todayIso,
    weekday: today.toLocaleDateString('en-AU', { weekday: 'long' }),
    weekPlan: week.map((d) => ({ day: d.long, plan: d.title, detail: d.detail })),
    rules: { moveUpALadderStep: moveUp, dropBackALadderStep: dropBack, stopAndCheck, emergency },
    lifts,
    ruleTargets,
    sessions: doc.sessions
      .filter((s) => s.date >= sessionsSince)
      .map((s) => ({
        date: s.date,
        session: s.sessionId,
        note: s.note,
        entries: s.entries.map((e) => ({
          exercise: e.exerciseId,
          status: e.status,
          sets: e.sets.length ? e.sets : undefined,
          step: e.step,
          pain: e.pain,
          note: e.note,
        })),
      })),
    checkins: (doc.checkins ?? []).filter((c) => c.date >= checkinsSince),
    runs: (doc.runs ?? [])
      .filter((r) => r.date >= sessionsSince)
      .map((r) => ({
        date: r.date,
        km: r.km,
        minutes: r.seconds ? Math.round((r.seconds / 60) * 10) / 10 : undefined,
        paceMinPerKm: r.seconds ? Math.round((r.seconds / 60 / r.km) * 100) / 100 : undefined,
        type: r.kind,
        effort: r.effort,
        pain: r.pain,
        note: r.note,
      })),
    // The Sunday long runs on the +10% a week build-up, from two weeks back to three ahead.
    plannedLongRuns: buildRamp()
      .filter((step) => {
        const iso = isoDate(step.date);
        return iso >= addDaysIso(todayIso, -14) && iso <= addDaysIso(todayIso, 21);
      })
      .map((step) => ({ date: isoDate(step.date), km: step.km })),
  };
}

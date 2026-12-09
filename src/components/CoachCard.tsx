import { useState } from 'react';
import { sessions } from '../data/program';
import { describeTarget, extras, liftFor } from '../data/lifts';
import { useLog } from '../lib/logContext';
import { coachTargetFor, targetFor } from '../lib/progression';

const ORDER = [
  ...sessions.A.blocks.flatMap((b) => b.exercises.map((e) => e.id)),
  ...sessions.B.blocks.flatMap((b) => b.exercises.map((e) => e.id)),
  ...extras.map((l) => l.id),
];

function modelName(id: string) {
  const name = id.split('/').pop() ?? id;
  return name
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** The AI coach's latest read of the log and the targets it set. */
export function CoachCard() {
  const log = useLog();
  const [today] = useState(() => new Date());
  const plan = log.doc.coach;

  const targets = (plan?.targets ?? [])
    .filter((t) => coachTargetFor(log.doc, t.exerciseId))
    .sort((a, b) => ORDER.indexOf(a.exerciseId) - ORDER.indexOf(b.exerciseId))
    .map((t) => ({ lift: liftFor(t.exerciseId), target: targetFor(log.doc, t.exerciseId, today) }))
    .filter((t) => t.target);

  const canAsk = log.connected && log.claimed && !log.coaching;
  const updated = plan
    ? new Date(plan.createdAt).toLocaleString('en-AU', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : null;

  return (
    <section className="panel coach" aria-labelledby="coach-title" aria-busy={log.coaching}>
      <div className="coach-head">
        <h3 id="coach-title">Coach</h3>
        {log.coaching && (
          <p className="coach-status" role="status">
            <span className="coach-dot" aria-hidden="true" /> Reviewing your log…
          </p>
        )}
      </div>

      {plan?.flags.map((flag) => (
        <p key={flag} className="notice notice-alert" role="alert">
          {flag}
        </p>
      ))}

      {plan ? (
        <>
          <p className="coach-summary">{plan.summary}</p>
          {targets.length > 0 && (
            <ul className="coach-targets">
              {targets.map(({ lift, target }) => (
                <li key={lift.id} className={`trend-${target!.kind}`}>
                  <strong>{lift.name}:</strong> {describeTarget(lift, target!)}.{' '}
                  <span className="coach-why">{target!.why}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="coach-meta">
            {updated} · {modelName(plan.model)}. It can’t add more than one weight jump or ladder step at a time, and
            the plan’s stop rules still come first.
          </p>
        </>
      ) : (
        <p className="coach-summary">
          After each save, an AI coach reads your notes, soreness and weights and sets your next targets. It can’t add
          more than one weight jump or ladder step at a time.
          {!log.claimed && ' It starts after your first save.'}
        </p>
      )}

      {log.coachError && (
        <p className="logger-error" role="alert">
          {log.coachError}
        </p>
      )}

      {log.claimed && (
        <div className="logger-actions">
          <button type="button" className="btn btn-small" onClick={() => void log.runCoach()} disabled={!canAsk}>
            {plan ? 'Ask the coach again' : 'Ask the coach now'}
          </button>
        </div>
      )}
    </section>
  );
}

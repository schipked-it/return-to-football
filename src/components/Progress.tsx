import { useState } from 'react';
import { sessions } from '../data/program';
import { formatLoad, ladderFor, liftFor, loadLifts } from '../data/lifts';
import { isoDate, parseIso, shortDate, weekNumber, type LoggedSession } from '../lib/log';
import { useLog } from '../lib/logContext';
import { historyFor, targetFor } from '../lib/progression';
import { LiftTrend } from './LiftTrend';
import { SessionLogger } from './SessionLogger';
import { CheckInForm, RecoveryGrid } from './Soreness';
import { CoachCard } from './CoachCard';
import { Runs } from './Runs';

export function Progress() {
  const log = useLog();
  const [editing, setEditing] = useState<LoggedSession | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [message, setMessage] = useState('');

  const [today] = useState(() => new Date());
  const thisWeek = Math.max(1, weekNumber(today));
  const [checkDate, setCheckDate] = useState(() => isoDate(today));
  const [checkKey, setCheckKey] = useState(0);
  const [checkMessage, setCheckMessage] = useState('');
  const trends = loadLifts
    .map((lift) => ({ lift, history: historyFor(log.doc, lift.id) }))
    .filter((t) => t.history.length > 0);
  const recent = [...log.doc.sessions].reverse();

  const done = (text: string) => {
    setEditing(null);
    setFormKey((k) => k + 1);
    setMessage(text);
  };

  const edit = (session: LoggedSession) => {
    setEditing(session);
    setMessage('');
    document.getElementById('log-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <p className="intro">
        Week {thisWeek} of tracking, {log.doc.sessions.length} {log.doc.sessions.length === 1 ? 'session' : 'sessions'}{' '}
        logged. Each lift builds its reps to the top of the range, then adds the smallest jump and starts again. If
        something hurt, the next target backs off a jump; if the muscles it uses are still sore, it repeats last time.
        After each save, an AI coach reads your notes and can adjust those targets. The dashed line is where each lift
        goes if every week goes to plan; real life will be lumpier.
      </p>

      {!log.loading && !log.claimed && log.connected && (
        <p className="notice">
          Monday’s session and Wednesday’s soreness are filled in but not saved yet. They go into the database with your
          first save.
        </p>
      )}

      <CoachCard />

      <h3 className="subhead">Soreness</h3>
      <p className="session-hint">
        A quick check-in on days after training. Normal soreness peaks one to three days after a session and fades
        evenly on both sides. A sharp spot, or one side much worse than the other, is more likely a strain: note it, and
        flag “Something hurt” on the lifts that bother it.
      </p>
      <RecoveryGrid
        doc={log.doc}
        today={today}
        selected={checkDate}
        onPick={(d) => {
          setCheckDate(d);
          setCheckMessage('');
        }}
      />
      {checkMessage && (
        <p className="notice notice-ok" role="status">
          {checkMessage}
        </p>
      )}
      <CheckInForm
        key={`${checkDate}-${checkKey}-${log.loading ? 'loading' : 'ready'}`}
        date={checkDate}
        onDate={(d) => {
          setCheckDate(d);
          setCheckMessage('');
        }}
        onSaved={(text) => {
          setCheckKey((k) => k + 1);
          setCheckMessage(text);
        }}
      />

      <h3 className="subhead">Runs</h3>
      <Runs />

      <h3 className="subhead">Lifts</h3>

      {trends.length > 0 && (
        <ul className="trend-legend" aria-label="Chart key">
          <li>
            <svg width="14" height="14" aria-hidden="true">
              <circle className="pt-actual" cx="7" cy="7" r="5" />
            </svg>
            Logged (heaviest set)
          </li>
          <li>
            <svg width="14" height="14" aria-hidden="true">
              <circle className="pt-actual pt-pain" cx="7" cy="7" r="5" />
            </svg>
            Something hurt
          </li>
          <li>
            <svg width="26" height="14" aria-hidden="true">
              <path className="line-plan" d="M 1 7 H 25" />
              <circle className="pt-plan" cx="13" cy="7" r="3.5" />
            </svg>
            If every week goes to plan
          </li>
        </ul>
      )}
      <div className="trend-grid">
        {trends.map(({ lift, history }) => (
          <LiftTrend key={lift.id} lift={lift} history={history} target={targetFor(log.doc, lift.id, today)} />
        ))}
      </div>

      <div id="log-form" className="log-anchor">
        {message && (
          <p className="notice notice-ok" role="status">
            {message}
          </p>
        )}
        <SessionLogger
          key={`${editing?.id ?? 'new'}-${formKey}-${log.loading ? 'loading' : 'ready'}`}
          editing={editing}
          onDone={done}
        />
      </div>

      <h3 className="subhead">Logged sessions</h3>
      <ol className="log-history">
        {recent.map((session) => (
          <HistoryItem key={session.id} session={session} onEdit={() => edit(session)} />
        ))}
      </ol>
    </>
  );
}

function HistoryItem({ session, onEdit }: { session: LoggedSession; onEdit: () => void }) {
  const date = parseIso(session.date);
  const loaded = session.entries.filter((e) => liftFor(e.exerciseId).measure === 'load' && e.sets.length > 0);
  const checks = session.entries.filter((e) => liftFor(e.exerciseId).measure !== 'load');
  const names = (status: string) =>
    checks
      .filter((e) => e.status === status)
      .map((e) => {
        const ladder = ladderFor(e.exerciseId);
        const name = liftFor(e.exerciseId).name;
        return e.step && ladder ? `${name} (${ladder.steps[e.step - 1]})` : name;
      })
      .join(', ');
  const skipped = session.entries.filter((e) => e.status === 'skipped' && liftFor(e.exerciseId).measure === 'load');

  return (
    <li>
      <div className="hist-head">
        <p>
          <strong>{shortDate(date)}</strong> {sessions[session.sessionId].name} · Week {weekNumber(date)}
        </p>
        <button type="button" className="btn btn-small" onClick={onEdit}>
          Edit
        </button>
      </div>
      <ul className="hist-lifts">
        {loaded.map((entry) => {
          const lift = liftFor(entry.exerciseId);
          const same = entry.sets.every((s) => s.kg === entry.sets[0].kg && s.reps === entry.sets[0].reps);
          const sets = same
            ? `${entry.sets.length} × ${entry.sets[0].reps}${lift.perLeg ? ' a leg' : ''} at ${formatLoad(lift, entry.sets[0].kg)}`
            : entry.sets.map((s) => `${s.reps} at ${formatLoad(lift, s.kg)}`).join(', ');
          return (
            <li key={entry.exerciseId}>
              <span className="hist-name">{lift.name}</span> {sets}
              {entry.step && ladderFor(entry.exerciseId) && (
                <span className="tag">{ladderFor(entry.exerciseId)!.steps[entry.step - 1]}</span>
              )}
              {entry.status === 'cut' && <span className="tag">cut short</span>}
              {entry.pain && <span className="tag tag-pain">hurt</span>}
              {entry.note && <span className="hist-note">{entry.note}</span>}
            </li>
          );
        })}
      </ul>
      {names('done') && <p className="hist-checks">Done: {names('done')}.</p>}
      {names('cut') && <p className="hist-checks">Cut short: {names('cut')}.</p>}
      {(names('skipped') || skipped.length > 0) && (
        <p className="hist-checks">
          Skipped: {[names('skipped'), ...skipped.map((e) => liftFor(e.exerciseId).name)].filter(Boolean).join(', ')}.
        </p>
      )}
      {session.note && <p className="hist-note">{session.note}</p>}
    </li>
  );
}

import { useState, type FormEvent } from 'react';
import { isoDate, newId, parseIso, shortDate, type RunEffort, type RunKind, type RunLog } from '../lib/log';
import { useLog } from '../lib/logContext';
import { RUN_KIND_NAMES, formatPace, formatTime, plannedKind, sortRuns, weekSummary } from '../lib/runs';
import { formatKm } from '../lib/runRamp';

const KINDS: RunKind[] = ['easy', 'long', 'short', 'other'];
const EFFORTS: { id: RunEffort; name: string }[] = [
  { id: 'easy', name: 'Easy' },
  { id: 'steady', name: 'Steady' },
  { id: 'hard', name: 'Hard' },
];

/** This week's running, the run form, and recent runs. */
export function Runs() {
  const log = useLog();
  const [today] = useState(() => new Date());
  const [editing, setEditing] = useState<RunLog | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [message, setMessage] = useState('');
  const summary = weekSummary(log.doc, today);
  const recent = sortRuns(log.doc.runs ?? [])
    .reverse()
    .slice(0, 10);

  const done = (text: string) => {
    setEditing(null);
    setFormKey((k) => k + 1);
    setMessage(text);
  };

  return (
    <>
      <p className="run-summary">
        This week: <strong>{formatKm(summary.totalKm)} km</strong> over {summary.count}{' '}
        {summary.count === 1 ? 'run' : 'runs'}.
        {summary.plannedLongKm !== null && (
          <> Sunday’s long run on the build-up is {formatKm(summary.plannedLongKm)} km.</>
        )}
        {summary.longest30 &&
          (summary.fullMonth ? (
            <>
              {' '}
              Your longest run in the last 30 days is {formatKm(summary.longest30.km)} km, so keep the next one under{' '}
              {formatKm(summary.longest30.ceiling)} km.
            </>
          ) : (
            <> Longest logged so far: {formatKm(summary.longest30.km)} km.</>
          ))}
      </p>

      {message && (
        <p className="notice notice-ok" role="status">
          {message}
        </p>
      )}
      <RunForm
        key={`${editing?.id ?? 'new'}-${formKey}-${log.loading ? 'loading' : 'ready'}`}
        editing={editing}
        onDone={done}
      />

      {recent.length > 0 && (
        <ol className="run-list">
          {recent.map((run) => (
            <li key={run.id}>
              <div>
                <strong>{shortDate(parseIso(run.date))}</strong> · {formatKm(run.km)} km
                {run.seconds ? (
                  <>
                    {' '}
                    in {formatTime(run.seconds)} ({formatPace(run.seconds, run.km)})
                  </>
                ) : null}
                <span className="tag">{RUN_KIND_NAMES[run.kind]}</span>
                {run.effort && <span className="tag">{EFFORTS.find((e) => e.id === run.effort)?.name}</span>}
                {run.pain && <span className="tag tag-pain">hurt</span>}
                {run.note && <span className="hist-note">{run.note}</span>}
              </div>
              <button
                type="button"
                className="btn btn-small"
                onClick={() => {
                  setEditing(run);
                  setMessage('');
                }}
              >
                Edit
              </button>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function RunForm({ editing, onDone }: { editing: RunLog | null; onDone: (message: string) => void }) {
  const log = useLog();
  const [todayIso] = useState(() => isoDate(new Date()));
  const [date, setDate] = useState(editing?.date ?? todayIso);
  const [km, setKm] = useState(editing ? String(editing.km) : '');
  const [minutes, setMinutes] = useState(editing?.seconds ? String(Math.floor(editing.seconds / 60)) : '');
  const [seconds, setSeconds] = useState(editing?.seconds ? String(editing.seconds % 60) : '');
  const [kind, setKind] = useState<RunKind>(editing?.kind ?? plannedKind(parseIso(todayIso)));
  const [kindTouched, setKindTouched] = useState(Boolean(editing));
  const [effort, setEffort] = useState<RunEffort | undefined>(editing?.effort);
  const [pain, setPain] = useState(editing?.pain ?? false);
  const [note, setNote] = useState(editing?.note ?? '');
  const [passcode, setPasscode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    const distance = Number.parseFloat(km.replace(',', '.'));
    if (!Number.isFinite(distance) || distance <= 0) {
      setProblem('Add the distance in km.');
      return;
    }
    const mins = minutes.trim() ? Number.parseInt(minutes, 10) : 0;
    const secs = seconds.trim() ? Number.parseInt(seconds, 10) : 0;
    if (!Number.isFinite(mins) || !Number.isFinite(secs) || mins < 0 || secs < 0 || secs > 59) {
      setProblem('Time should be minutes and seconds, with seconds from 0 to 59.');
      return;
    }
    const total = mins * 60 + secs;
    const run: RunLog = {
      id: editing?.id ?? newId(),
      date,
      km: Math.round(distance * 100) / 100,
      ...(total > 0 ? { seconds: total } : {}),
      kind,
      ...(effort ? { effort } : {}),
      ...(pain ? { pain: true } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    const ok = await log.save(
      (doc) => ({ ...doc, runs: sortRuns([...(doc.runs ?? []).filter((r) => r.id !== run.id), run]) }),
      passcode,
    );
    setFailed(!ok);
    if (ok) onDone(editing ? 'Run updated.' : 'Run saved.');
  }

  async function remove() {
    if (!editing) return;
    const ok = await log.save(
      (doc) => ({ ...doc, runs: (doc.runs ?? []).filter((r) => r.id !== editing.id) }),
      passcode,
    );
    setFailed(!ok);
    if (ok) onDone('Run deleted.');
  }

  const showPasscode = (log.needsPasscode || !log.claimed) && log.connected;

  return (
    <form className="panel logger run-form" onSubmit={submit} aria-label={editing ? 'Edit run' : 'Log a run'}>
      <h3>{editing ? 'Edit run' : 'Log a run'}</h3>
      <div className="run-fields">
        <label>
          <span>Date</span>
          <input
            type="date"
            value={date}
            max={todayIso}
            required
            onChange={(e) => {
              setDate(e.target.value);
              if (!kindTouched && e.target.value) setKind(plannedKind(parseIso(e.target.value)));
            }}
          />
        </label>
        <label>
          <span>Distance</span>
          <span className="run-unit">
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={km}
              onChange={(e) => setKm(e.target.value)}
            />
            km
          </span>
        </label>
        <fieldset className="run-time">
          <legend>Time (optional)</legend>
          <span className="run-unit">
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              aria-label="Minutes"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
            />
            min
          </span>
          <span className="run-unit">
            <input
              type="number"
              inputMode="numeric"
              min="0"
              max="59"
              step="1"
              aria-label="Seconds"
              value={seconds}
              onChange={(e) => setSeconds(e.target.value)}
            />
            s
          </span>
        </fieldset>
      </div>

      <div className="run-choices">
        <span className="run-choice-label">Type</span>
        <div className="seg seg-small" role="group" aria-label="Type of run">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setKindTouched(true);
              }}
            >
              {RUN_KIND_NAMES[k]}
            </button>
          ))}
        </div>
        <span className="run-choice-label">Felt</span>
        <div className="seg seg-small" role="group" aria-label="How hard it felt">
          {EFFORTS.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-pressed={effort === e.id}
              onClick={() => setEffort((current) => (current === e.id ? undefined : e.id))}
            >
              {e.name}
            </button>
          ))}
        </div>
      </div>

      <div className="log-extras">
        <label className="log-pain">
          <input type="checkbox" checked={pain} onChange={(e) => setPain(e.target.checked)} />
          <span>Something hurt</span>
        </label>
        <input
          className="log-note"
          type="text"
          placeholder="Note"
          aria-label="Run note"
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {showPasscode && (
        <label className="logger-pass">
          <span>{log.claimed ? 'Your passcode. This device will remember it.' : 'Pick a passcode for saving.'}</span>
          <input
            type="password"
            autoComplete={log.claimed ? 'current-password' : 'new-password'}
            minLength={6}
            required
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
          />
        </label>
      )}

      {(problem || (failed && log.error)) && (
        <p className="logger-error" role="alert">
          {problem ?? log.error}
        </p>
      )}

      <div className="logger-actions">
        <button type="submit" className="btn btn-primary" disabled={log.saving || !log.connected}>
          {log.saving ? 'Saving…' : editing ? 'Save changes' : 'Save run'}
        </button>
        {editing && (
          <>
            <button type="button" className="btn" onClick={() => onDone('')} disabled={log.saving}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={log.saving}>
              Delete run
            </button>
          </>
        )}
      </div>
    </form>
  );
}

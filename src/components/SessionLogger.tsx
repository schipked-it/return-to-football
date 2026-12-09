import { useId, useMemo, useState, type FormEvent } from 'react';
import { sessions, week, type Session } from '../data/program';
import { describeTarget, extras, formatKg, ladderFor, liftFor, sessionExerciseIds, type Lift } from '../data/lifts';
import {
  isoDate,
  newId,
  parseIso,
  sortSessions,
  type EntryStatus,
  type LogDoc,
  type LogEntry,
  type LoggedSession,
} from '../lib/log';
import { useLog } from '../lib/logContext';
import { lastStepFor, targetFor, type Target } from '../lib/progression';

interface DraftSet {
  reps: string;
  kg: string;
}

interface Draft {
  status: EntryStatus;
  sets: DraftSet[];
  pain: boolean;
  note: string;
  /** Ladder step as typed, '' when not recorded. */
  step: string;
}

const STATUS_LABELS: [EntryStatus, string][] = [
  ['done', 'Done'],
  ['cut', 'Cut short'],
  ['skipped', 'Skipped'],
];

function defaultSessionFor(date: Date): Session['id'] {
  return week[(date.getDay() + 6) % 7].kind === 'gymB' ? 'B' : 'A';
}

function emptyDraft(lift: Lift, target: Target | null, lastStep: number | null): Draft {
  const sets: DraftSet[] =
    lift.measure === 'load'
      ? Array.from({ length: target?.sets ?? lift.sets ?? 3 }, () => ({
          reps: String(target?.reps ?? lift.reps?.[0] ?? 8),
          kg: target ? formatKg(target.kg) : lift.unit === 'kg added' ? '0' : '',
        }))
      : [];
  const step = target?.step ?? lastStep;
  return {
    status: target?.skip ? 'skipped' : 'done',
    sets,
    pain: false,
    note: '',
    step: ladderFor(lift.id) && step ? String(step) : '',
  };
}

function draftFromEntry(entry: LogEntry): Draft {
  return {
    status: entry.status,
    sets: entry.sets.map((s) => ({ reps: String(s.reps), kg: formatKg(s.kg) })),
    pain: entry.pain ?? false,
    note: entry.note ?? '',
    step: entry.step ? String(entry.step) : '',
  };
}

interface Props {
  /** A logged session to edit, or null to log a new one. */
  editing: LoggedSession | null;
  onDone: (message: string) => void;
}

/** Log a gym session: one row per exercise, pre-filled with each lift's next target. */
export function SessionLogger({ editing, onDone }: Props) {
  const log = useLog();
  const formId = useId();
  // Targets come from the sessions before this one, so editing doesn't chase itself.
  const targetDoc = useMemo<LogDoc>(
    () =>
      editing
        ? { ...log.doc, sessions: log.doc.sessions.filter((s) => s.id !== editing.id && s.date <= editing.date) }
        : log.doc,
    [log.doc, editing],
  );
  const [date, setDate] = useState(() => editing?.date ?? isoDate(new Date()));
  const targetOf = (id: string) => targetFor(targetDoc, id, parseIso(date));
  const blank = (id: string) => emptyDraft(liftFor(id), targetOf(id), lastStepFor(targetDoc, id));
  const [sessionId, setSessionId] = useState<Session['id']>(() => editing?.sessionId ?? defaultSessionFor(new Date()));
  const [note, setNote] = useState(editing?.note ?? '');
  const [passcode, setPasscode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const planIds = (id: Session['id']) => sessionExerciseIds(sessions[id]);
  const [extraIds, setExtraIds] = useState<string[]>(() =>
    editing ? editing.entries.map((e) => e.exerciseId).filter((id) => !planIds(editing.sessionId).includes(id)) : [],
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() => {
    if (editing) return Object.fromEntries(editing.entries.map((e) => [e.exerciseId, draftFromEntry(e)]));
    return Object.fromEntries(planIds(sessionId).map((id) => [id, blank(id)]));
  });

  // When the coach comes back with new targets, refill every row you haven't touched yet.
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const planStamp = log.doc.coach?.createdAt ?? '';
  const [seenStamp, setSeenStamp] = useState(planStamp);
  if (planStamp !== seenStamp) {
    setSeenStamp(planStamp);
    if (!editing) {
      setDrafts((d) =>
        Object.fromEntries(Object.entries(d).map(([id, draft]) => [id, touched.has(id) ? draft : blank(id)])),
      );
    }
  }

  const draftFor = (id: string) => drafts[id] ?? blank(id);
  const update = (id: string, change: Partial<Draft>) => {
    setTouched((t) => new Set(t).add(id));
    setDrafts((d) => ({ ...d, [id]: { ...draftFor(id), ...change } }));
  };

  const switchSession = (id: Session['id']) => {
    setSessionId(id);
    setDrafts((d) => {
      const next = { ...d };
      for (const exId of planIds(id)) next[exId] ??= blank(exId);
      return next;
    });
  };

  const addExtra = (id: string) => {
    if (!id || extraIds.includes(id)) return;
    setExtraIds((list) => [...list, id]);
    setDrafts((d) => ({ ...d, [id]: d[id] ?? blank(id) }));
  };

  function buildEntries(): LogEntry[] | string {
    const entries: LogEntry[] = [];
    for (const id of [...planIds(sessionId), ...extraIds]) {
      const lift = liftFor(id);
      const draft = draftFor(id);
      const entry: LogEntry = { exerciseId: id, status: draft.status, sets: [] };
      if (lift.measure === 'load' && draft.status !== 'skipped') {
        for (const set of draft.sets) {
          const reps = Number.parseInt(set.reps, 10);
          if (!Number.isFinite(reps) || reps <= 0) continue;
          const kgText = set.kg.trim() === '' && lift.unit === 'kg added' ? '0' : set.kg.replace(',', '.');
          const kg = Number.parseFloat(kgText);
          if (!Number.isFinite(kg) || kg < 0) return `Add the weight for ${lift.name}, or mark it skipped.`;
          entry.sets.push({ reps, kg });
        }
        if (entry.sets.length === 0) return `Add at least one set for ${lift.name}, or mark it skipped.`;
      }
      if (draft.pain && draft.status !== 'skipped') entry.pain = true;
      if (ladderFor(id) && draft.step && draft.status !== 'skipped') entry.step = Number(draft.step);
      if (draft.note.trim()) entry.note = draft.note.trim();
      entries.push(entry);
    }
    return entries;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    const entries = buildEntries();
    if (typeof entries === 'string') {
      setProblem(entries);
      return;
    }
    const session: LoggedSession = {
      id: editing?.id ?? newId(),
      date,
      sessionId,
      entries,
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    const ok = await log.save(
      (doc) => ({ ...doc, sessions: sortSessions([...doc.sessions.filter((s) => s.id !== session.id), session]) }),
      passcode,
    );
    setFailed(!ok);
    if (ok) onDone(editing ? 'Session updated.' : 'Session saved.');
  }

  async function remove() {
    if (!editing) return;
    const ok = await log.save(
      (doc) => ({ ...doc, sessions: doc.sessions.filter((s) => s.id !== editing.id) }),
      passcode,
    );
    setFailed(!ok);
    if (ok) onDone('Session deleted.');
  }

  const unusedExtras = extras.filter((lift) => !extraIds.includes(lift.id) && !planIds(sessionId).includes(lift.id));
  const showPasscode = log.needsPasscode || !log.claimed;
  const readOnly = !log.connected;

  return (
    <form className="panel logger" onSubmit={submit} aria-labelledby={`${formId}-title`}>
      <h3 id={`${formId}-title`}>{editing ? 'Edit session' : 'Log a session'}</h3>

      <div className="logger-top">
        <label>
          <span>Date</span>
          <input type="date" value={date} required onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="seg" role="group" aria-label="Session">
          {(['A', 'B'] as const).map((id) => (
            <button key={id} type="button" aria-pressed={sessionId === id} onClick={() => switchSession(id)}>
              {sessions[id].name}
            </button>
          ))}
        </div>
      </div>
      {date && (
        <p className="logger-week">
          {parseIso(date).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
      )}

      {sessions[sessionId].blocks.map((block) => (
        <fieldset key={block.id} className="log-block">
          <legend>{block.title}</legend>
          <ul>
            {block.exercises.map((exercise) => (
              <LogRow
                key={exercise.id}
                lift={liftFor(exercise.id)}
                target={targetOf(exercise.id)}
                draft={draftFor(exercise.id)}
                onChange={(c) => update(exercise.id, c)}
              />
            ))}
          </ul>
        </fieldset>
      ))}

      <fieldset className="log-block">
        <legend>Extras</legend>
        {extraIds.length > 0 && (
          <ul>
            {extraIds.map((id) => (
              <LogRow
                key={id}
                lift={liftFor(id)}
                target={targetOf(id)}
                draft={draftFor(id)}
                onChange={(c) => update(id, c)}
                onRemove={() => setExtraIds((list) => list.filter((x) => x !== id))}
              />
            ))}
          </ul>
        )}
        {unusedExtras.length > 0 && (
          <label className="log-add">
            <span>Add a lift that isn’t in the plan</span>
            <select value="" onChange={(e) => addExtra(e.target.value)}>
              <option value="">Choose…</option>
              {unusedExtras.map((lift) => (
                <option key={lift.id} value={lift.id}>
                  {lift.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>

      <label className="logger-note">
        <span>How did it go? (optional)</span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>

      {showPasscode && !readOnly && (
        <label className="logger-pass">
          <span>
            {log.claimed
              ? 'Your passcode. This device will remember it.'
              : 'Pick a passcode for saving, at least 6 characters. Anyone can read the log; only the passcode can change it. This device will remember it.'}
          </span>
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
      {readOnly && (
        <p className="logger-error" role="status">
          {log.loading
            ? 'Connecting to the log…'
            : 'Can’t reach the log right now, so saving is off. What you see is the last copy on this device.'}
        </p>
      )}

      <div className="logger-actions">
        <button type="submit" className="btn btn-primary" disabled={log.saving || readOnly}>
          {log.saving ? 'Saving…' : editing ? 'Save changes' : 'Save session'}
        </button>
        {editing && (
          <>
            <button type="button" className="btn" onClick={() => onDone('')} disabled={log.saving}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={remove} disabled={log.saving || readOnly}>
              Delete session
            </button>
          </>
        )}
      </div>
    </form>
  );
}

interface RowProps {
  lift: Lift;
  target: Target | null;
  draft: Draft;
  onChange: (change: Partial<Draft>) => void;
  onRemove?: () => void;
}

function LogRow({ lift, target, draft, onChange, onRemove }: RowProps) {
  const ladder = ladderFor(lift.id);
  const setSet = (i: number, change: Partial<DraftSet>) =>
    onChange({ sets: draft.sets.map((s, j) => (j === i ? { ...s, ...change } : s)) });
  const last = draft.sets[draft.sets.length - 1];

  return (
    <li className={`log-row log-${draft.status}`}>
      <div className="log-head">
        <span className="log-name">{lift.name}</span>
        <div className="seg seg-small" role="group" aria-label={`${lift.name}: how it went`}>
          {STATUS_LABELS.map(([status, label]) => (
            <button
              key={status}
              type="button"
              aria-pressed={draft.status === status}
              onClick={() => onChange({ status })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {target && (draft.status !== 'skipped' || target.skip) && (
        <p className={`log-target trend-${target.kind}`}>
          {target.coach && <span className="tag tag-coach">Coach</span>} {describeTarget(lift, target)}. {target.why}
        </p>
      )}

      {ladder && draft.status !== 'skipped' && (
        <label className="log-step">
          <span>Ladder step</span>
          <select value={draft.step} onChange={(e) => onChange({ step: e.target.value })}>
            <option value="">Not recorded</option>
            {ladder.steps.map((name, i) => (
              <option key={name} value={String(i + 1)}>
                {i + 1}. {name}
              </option>
            ))}
          </select>
        </label>
      )}

      {lift.measure === 'load' && draft.status !== 'skipped' && (
        <div className="log-sets">
          {draft.sets.map((set, i) => (
            <div key={i} className="log-set">
              <span className="log-set-num">Set {i + 1}</span>
              <label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={set.reps}
                  aria-label={`${lift.name} set ${i + 1} reps`}
                  onChange={(e) => setSet(i, { reps: e.target.value })}
                />
                <span>reps</span>
              </label>
              <span aria-hidden="true">×</span>
              <label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  value={set.kg}
                  aria-label={`${lift.name} set ${i + 1} weight, ${lift.unit}`}
                  onChange={(e) => setSet(i, { kg: e.target.value })}
                />
                <span>{lift.unit}</span>
              </label>
            </div>
          ))}
          <div className="log-set-tools">
            <button
              type="button"
              className="btn btn-small"
              onClick={() => onChange({ sets: [...draft.sets, last ? { ...last } : { reps: '8', kg: '' }] })}
              disabled={draft.sets.length >= 12}
            >
              Add a set
            </button>
            {draft.sets.length > 1 && (
              <button
                type="button"
                className="btn btn-small"
                onClick={() => onChange({ sets: draft.sets.slice(0, -1) })}
              >
                Remove last set
              </button>
            )}
          </div>
        </div>
      )}

      <div className="log-extras">
        {draft.status !== 'skipped' && (
          <label className="log-pain">
            <input type="checkbox" checked={draft.pain} onChange={(e) => onChange({ pain: e.target.checked })} />
            <span>Something hurt</span>
          </label>
        )}
        <input
          className="log-note"
          type="text"
          placeholder="Note"
          aria-label={`${lift.name} note`}
          maxLength={500}
          value={draft.note}
          onChange={(e) => onChange({ note: e.target.value })}
        />
        {onRemove && (
          <button type="button" className="btn btn-small" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
    </li>
  );
}

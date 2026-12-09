import { useState, type FormEvent } from 'react';
import {
  addDaysIso,
  isoDate,
  parseIso,
  shortDate,
  SORE_AREAS,
  SORE_LEVELS,
  TRACKING_START,
  type CheckIn,
  type LogDoc,
  type SoreArea,
  type SoreLevel,
} from '../lib/log';
import { useLog } from '../lib/logContext';

const levelName = (level: SoreLevel) => SORE_LEVELS[level].name;
const TRACKING_START_ISO = isoDate(TRACKING_START);

/** Days to show: last week and this week, Monday to Sunday, from when tracking started. */
function gridDays(today: Date): string[] {
  const monday = addDaysIso(isoDate(today), -((today.getDay() + 6) % 7));
  const first = addDaysIso(monday, -7);
  const start = first < TRACKING_START_ISO ? TRACKING_START_ISO : first;
  const end = addDaysIso(monday, 6);
  const days: string[] = [];
  for (let d = start; d <= end; d = addDaysIso(d, 1)) days.push(d);
  return days;
}

interface GridProps {
  doc: LogDoc;
  today: Date;
  selected: string;
  onPick: (date: string) => void;
}

/** Each area's soreness by day, with gym days marked, so you can watch it fade. */
export function RecoveryGrid({ doc, today, selected, onPick }: GridProps) {
  const days = gridDays(today);
  const todayIso = isoDate(today);
  const byDate = new Map((doc.checkins ?? []).map((c) => [c.date, c]));
  const gymByDate = new Map(doc.sessions.map((s) => [s.date, s.sessionId]));
  const rated = SORE_AREAS.filter((area) => days.some((d) => byDate.get(d)?.soreness[area.id] !== undefined));

  if (rated.length === 0) return <p className="recovery-empty">No check-ins in the last two weeks yet.</p>;

  return (
    <div className="recovery-wrap">
      <table className="recovery">
        <caption className="visually-hidden">Soreness by area and day</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Area</span>
            </th>
            {days.map((d) => {
              const date = parseIso(d);
              const future = d > todayIso;
              return (
                <th
                  key={d}
                  scope="col"
                  className={[d === todayIso && 'is-today', d === selected && 'is-selected', future && 'is-future']
                    .filter(Boolean)
                    .join(' ')}
                >
                  <button
                    type="button"
                    disabled={future}
                    aria-pressed={d === selected}
                    aria-label={`Check in for ${shortDate(date)}`}
                    onClick={() => onPick(d)}
                  >
                    <span>{date.toLocaleDateString('en-AU', { weekday: 'narrow' })}</span>
                    <span>{date.getDate()}</span>
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          <tr className="recovery-gym">
            <th scope="row">Gym</th>
            {days.map((d) => (
              <td key={d} className={d === selected ? 'is-selected' : undefined}>
                {gymByDate.get(d) && <span className="gym-chip">{gymByDate.get(d)}</span>}
              </td>
            ))}
          </tr>
          {rated.map((area) => (
            <tr key={area.id}>
              <th scope="row">{area.name}</th>
              {days.map((d) => {
                const level = byDate.get(d)?.soreness[area.id];
                return (
                  <td key={d} className={d === selected ? 'is-selected' : undefined}>
                    <span
                      className={`sore-cell ${level === undefined ? 'sore-unrated' : `sore-${level}`}`}
                      title={`${area.name}, ${shortDate(parseIso(d))}: ${level === undefined ? 'not rated' : levelName(level)}`}
                    >
                      <span className="visually-hidden">{level === undefined ? 'not rated' : levelName(level)}</span>
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="sore-key" aria-label="Key">
        {SORE_LEVELS.map(({ level, name, hint }) => (
          <li key={level}>
            <span className={`sore-cell sore-${level}`} aria-hidden="true" />
            <strong>{name}</strong> {level > 0 && <span>{hint.toLowerCase()}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface FormProps {
  date: string;
  onDate: (date: string) => void;
  onSaved: (message: string) => void;
}

/** Rate each area for one day. Tap a selected level again to leave that area unrated. */
export function CheckInForm({ date, onDate, onSaved }: FormProps) {
  const log = useLog();
  const existing = (log.doc.checkins ?? []).find((c) => c.date === date);
  const [levels, setLevels] = useState<CheckIn['soreness']>(() => existing?.soreness ?? {});
  const [note, setNote] = useState(existing?.note ?? '');
  const [passcode, setPasscode] = useState('');
  const [failed, setFailed] = useState(false);
  const [todayIso] = useState(() => isoDate(new Date()));

  const setLevel = (area: SoreArea, level: SoreLevel) =>
    setLevels((current) => {
      const next = { ...current };
      if (next[area] === level) delete next[area];
      else next[area] = level;
      return next;
    });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const empty = Object.keys(levels).length === 0 && !note.trim();
    const checkIn: CheckIn = { date, soreness: levels, ...(note.trim() ? { note: note.trim() } : {}) };
    const ok = await log.save((doc) => {
      const others = (doc.checkins ?? []).filter((c) => c.date !== date);
      const checkins = empty ? others : [...others, checkIn];
      return { ...doc, checkins: checkins.sort((a, b) => a.date.localeCompare(b.date)) };
    }, passcode);
    setFailed(!ok);
    if (ok) onSaved(empty ? 'Check-in cleared.' : 'Check-in saved.');
  }

  const showPasscode = (log.needsPasscode || !log.claimed) && log.connected;

  return (
    <form className="panel logger checkin" onSubmit={submit} aria-label="Soreness check-in">
      <div className="checkin-top">
        <label>
          <span>Day</span>
          <input type="date" value={date} max={todayIso} required onChange={(e) => onDate(e.target.value)} />
        </label>
        <p>{existing ? 'Already checked in. Change anything and save.' : 'How does everything feel today?'}</p>
      </div>
      <ul className="checkin-rows">
        {SORE_AREAS.map((area) => (
          <li key={area.id}>
            <span className="checkin-area">{area.name}</span>
            <div className="seg seg-small seg-sore" role="group" aria-label={`${area.name} soreness`}>
              {SORE_LEVELS.map(({ level, name, hint }) => (
                <button
                  key={level}
                  type="button"
                  className={`sore-btn-${level}`}
                  aria-pressed={levels[area.id] === level}
                  title={hint}
                  onClick={() => setLevel(area.id, level)}
                >
                  {name}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <label className="logger-note">
        <span>Anything else? (optional)</span>
        <input type="text" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {showPasscode && (
        <label className="logger-pass">
          <span>
            {log.claimed
              ? 'Your passcode. This device will remember it.'
              : 'Pick a passcode for saving, at least 6 characters. Anyone can read the log; only the passcode can change it.'}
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
      {failed && log.error && (
        <p className="logger-error" role="alert">
          {log.error}
        </p>
      )}
      <div className="logger-actions">
        <button type="submit" className="btn btn-primary" disabled={log.saving || !log.connected}>
          {log.saving ? 'Saving…' : existing ? 'Update check-in' : 'Save check-in'}
        </button>
      </div>
    </form>
  );
}

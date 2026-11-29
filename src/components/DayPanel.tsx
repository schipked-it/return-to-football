import { useEffect, useState } from 'react';
import { easyRun, rehabNote, sessions, shortRun, type Day, type Session } from '../data/program';
import { formatKm, formatPercent, stepForDate } from '../lib/runRamp';

interface Props {
  day: Day;
  date: Date;
  isToday: boolean;
}

const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const longDate = (date: Date) => date.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' });

export function DayPanel({ day, date, isToday }: Props) {
  return (
    <article className="panel day-panel" aria-live="polite">
      <header className="day-head">
        <h3>{day.title}</h3>
        <p>
          {day.long} {longDate(date)}
          {isToday && <span className="today-tag">Today</span>}
        </p>
      </header>
      <p className="day-detail">{day.detail}</p>
      <DayBody day={day} date={date} isToday={isToday} />
      <p className="rehab">{rehabNote}</p>
    </article>
  );
}

function DayBody({ day, date, isToday }: Props) {
  switch (day.kind) {
    case 'gymA':
      return <SessionList session={sessions.A} date={date} checkable={isToday} />;
    case 'gymB':
      return <SessionList session={sessions.B} date={date} checkable={isToday} />;
    case 'easy':
      return (
        <RunTarget figure={easyRun.duration} lines={[`Easy pace, ${easyRun.pace}.`, easyRun.latest]} />
      );
    case 'short':
      return <RunTarget figure={shortRun.duration} lines={[`Short and ${shortRun.pace}.`]} />;
    case 'long':
      return <LongRun date={date} />;
    case 'rest':
      return <RunTarget figure="Rehab only" lines={[]} />;
  }
}

function RunTarget({ figure, lines }: { figure: string; lines: string[] }) {
  return (
    <div className="run-target">
      <p className="run-figure">{figure}</p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function LongRun({ date }: { date: Date }) {
  const step = stepForDate(date);
  if (step === 'after') {
    return (
      <RunTarget
        figure="10 km"
        lines={['You’re at the target. Hold here, or keep building in steps of 10% or less.']}
      />
    );
  }
  if (step === 'before') {
    return <RunTarget figure="Up to 6 km" lines={['Build to 6 km before starting the ramp.']} />;
  }
  const lines =
    step.increase === null
      ? ['The starting point of the build-up.']
      : [`Up ${formatPercent(step.increase)} on last week’s long run, inside the 10% cap.`];
  return (
    <RunTarget figure={`Up to ${formatKm(step.km)} km`} lines={[...lines, 'Easy, conversational pace the whole way.']} />
  );
}

function useDoneList(date: Date) {
  const key = `rtf-done-${isoDate(date)}`;
  const [done, setDone] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(done));
    } catch {
      // Storage can be unavailable (private mode); ticks just won't persist.
    }
  }, [key, done]);

  const toggle = (id: string) => setDone((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  return [done, toggle] as const;
}

function SessionList({ session, date, checkable }: { session: Session; date: Date; checkable: boolean }) {
  const [done, toggle] = useDoneList(date);
  return (
    <div className="session">
      {checkable && <p className="session-hint">Tick exercises off as you go. Ticks are saved on this device for today.</p>}
      {session.blocks.map((block) => (
        <section key={block.id} className="block" aria-label={block.title}>
          <h4>
            {block.title} <span>{block.note}</span>
          </h4>
          <ul>
            {block.exercises.map((exercise) => {
              const isDone = done.includes(exercise.id);
              return (
                <li key={exercise.id} className={isDone ? 'is-done' : undefined}>
                  <div className="ex-line">
                    {checkable ? (
                      <label className="ex-name">
                        <input type="checkbox" checked={isDone} onChange={() => toggle(exercise.id)} />
                        <span>{exercise.name}</span>
                      </label>
                    ) : (
                      <span className="ex-name">{exercise.name}</span>
                    )}
                    <span className="ex-dose">{exercise.dose}</span>
                  </div>
                  {(exercise.cue || exercise.ladder) && (
                    <p className="ex-cue">
                      {exercise.cue}
                      {exercise.ladder && (
                        <>
                          {' '}
                          <a href={`#ladder-${exercise.ladder}`}>Start at step 1 of its ladder.</a>
                        </>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { BoardLegend, WeekBoard } from './components/WeekBoard';
import { DayPanel } from './components/DayPanel';
import { SessionFlow } from './components/SessionFlow';
import { LogProvider } from './components/LogProvider';
import { Progress } from './components/Progress';
import { Ladders } from './components/Ladders';
import { RampTable, RunRampChart, SpikeCalculator } from './components/RunRamp';
import { dropBack, dropped, emergency, food, ladders, moveUp, sources, stopAndCheck, week } from './data/program';
import { addDays, buildRamp, formatKm } from './lib/runRamp';

const sections = [
  { id: 'week', label: 'This week' },
  { id: 'progress', label: 'Progress' },
  { id: 'order', label: 'Session order' },
  { id: 'progressions', label: 'Progressions' },
  { id: 'running', label: 'Running' },
  { id: 'stop', label: 'When to stop' },
  { id: 'food', label: 'Food' },
  { id: 'sources', label: 'Sources' },
];

/** Today's position in a Monday-first week, and that week's Monday. */
function currentWeek() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIndex = (today.getDay() + 6) % 7;
  return { todayIndex, monday: addDays(today, -todayIndex) };
}

export default function App() {
  const [{ todayIndex, monday }] = useState(currentWeek);
  const [selected, setSelected] = useState(todayIndex);
  const ramp = useMemo(() => buildRamp(), []);
  const finish = ramp[ramp.length - 1];
  const selectedDate = addDays(monday, selected);

  return (
    <LogProvider>
      <div className="page">
        <header className="masthead">
          <h1>Back on the pitch</h1>
          <p className="lede">
            A strength and running plan for coming back from a broken leg, built around a lower back that doesn’t like
            heavy loading. Check each step with your physio, who knows the fracture details.
          </p>
          <nav aria-label="Sections">
            {sections.map((s) => (
              <a key={s.id} href={`#${s.id}`}>
                {s.label}
              </a>
            ))}
          </nav>
        </header>

        <main>
          <section id="week" aria-labelledby="week-title">
            <h2 id="week-title">This week</h2>
            <p className="intro">
              Up to three gym sessions, two or three runs, and physio rehab every day. Tap a day to see it.
            </p>
            <WeekBoard days={week} selected={selected} today={todayIndex} onSelect={setSelected} />
            <BoardLegend />
            <DayPanel key={selected} day={week[selected]} date={selectedDate} isToday={selected === todayIndex} />
          </section>

          <section id="progress" aria-labelledby="progress-title">
            <h2 id="progress-title">Progress</h2>
            <Progress />
          </section>

          <section id="order" aria-labelledby="order-title">
            <h2 id="order-title">How every gym session runs</h2>
            <p className="intro">
              Legs come first now. Hamstrings and groin are football’s classic injuries, and each has an exercise with
              strong evidence: programs with Nordics cut hamstring injuries by up to 51%, and Copenhagen planks cut
              groin problems by 41% in semi-pro players.
            </p>
            <SessionFlow />
            <h3 className="subhead">Dropped from the old routine</h3>
            <ul className="dropped">
              {dropped.map((d) => (
                <li key={d.name}>
                  <strong>{d.name}.</strong> {d.why}
                </li>
              ))}
            </ul>
          </section>

          <section id="progressions" aria-labelledby="progressions-title">
            <h2 id="progressions-title">Progressions</h2>
            <p className="intro">
              Everything starts on step 1. Romanian deadlifts and goblet squats progress by weight instead.
            </p>
            <dl className="rules">
              <div>
                <dt>Move up a step when</dt>
                <dd>{moveUp}</dd>
              </div>
              <div>
                <dt>Drop back a step when</dt>
                <dd>{dropBack}</dd>
              </div>
            </dl>
            <Ladders ladders={ladders} />
          </section>

          <section id="running" aria-labelledby="running-title">
            <h2 id="running-title">Running build-up</h2>
            <p className="intro">
              Each long run can be up to 10% longer than your longest run in the past 30 days. In a 2025 study of 5,200
              runners, injury rates rose once a single run went past that. One step each Sunday gets you to{' '}
              {Number.isInteger(finish.km) ? finish.km : formatKm(finish.km)} km by{' '}
              {finish.date.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' })}. Steady running is also kind
              to the back: runners in one study had healthier discs than non-runners.
            </p>
            <RunRampChart ramp={ramp} />
            <RampTable ramp={ramp} />
            <SpikeCalculator />
          </section>

          <section id="stop" aria-labelledby="stop-title">
            <h2 id="stop-title">When to stop</h2>
            <h3 className="subhead">Stop and check with your physio</h3>
            <ul className="plain">
              {stopAndCheck.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <div className="emergency" role="note">
              <h3>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10 2.5 18.5 17.5H1.5L10 2.5Z M10 8V12 M10 14.6V14.7" />
                </svg>
                Go to the emergency department the same day for
              </h3>
              <ul>
                {emergency.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </section>

          <section id="food" aria-labelledby="food-title">
            <h2 id="food-title">Food and weight</h2>
            <ul className="food">
              {food.map((f) => (
                <li key={f.head}>
                  <strong>{f.head}</strong> {f.body}
                </li>
              ))}
            </ul>
          </section>

          <section id="sources" aria-labelledby="sources-title">
            <h2 id="sources-title">Sources</h2>
            <ul className="sources">
              {sources.map((s) => (
                <li key={s.id}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.title}
                  </a>
                  <span>
                    {s.where}. {s.usedFor}.
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </main>

        <footer>
          <p>General guidance, not medical advice. Your physio and doctor have the final say.</p>
        </footer>
      </div>
    </LogProvider>
  );
}

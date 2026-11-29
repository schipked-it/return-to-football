const steps = [
  { title: 'Warm-up', body: '5–10 minutes. Bike or brisk walk, glute bridges, leg swings.' },
  { title: 'Legs', body: 'While you’re fresh. A squat, a hinge, then Nordics or Copenhagens.' },
  { title: 'Upper', body: 'Compound lifts only: pull-ups, presses, rows, dips.' },
  { title: 'Core', body: 'Exercises that resist movement: dead bugs, Pallof presses, planks.' },
];

/** The fixed order of every gym session, drawn as a numbered flow. */
export function SessionFlow() {
  return (
    <ol className="flow">
      {steps.map((step, i) => (
        <li key={step.title}>
          <span className="flow-num" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </div>
          {i < steps.length - 1 && (
            <svg className="flow-arrow" viewBox="0 0 40 24" aria-hidden="true">
              <path d="M 3 13 Q 18 7 34 12" />
              <path d="M 27 6 L 35 12 L 27 18" />
            </svg>
          )}
        </li>
      ))}
    </ol>
  );
}

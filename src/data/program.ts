// The plan itself: every number and cue on the site lives here, so changing
// the program means editing this file and nothing else.

export type DayKind = 'gymA' | 'gymB' | 'easy' | 'short' | 'long' | 'rest';

export type LadderId = 'split' | 'hipThrust' | 'nordic' | 'copenhagen';

export interface Exercise {
  id: string;
  name: string;
  dose: string;
  cue?: string;
  ladder?: LadderId;
}

export interface Block {
  id: 'warmup' | 'legs' | 'upper' | 'core';
  title: string;
  note: string;
  exercises: Exercise[];
}

export interface Session {
  id: 'A' | 'B';
  name: string;
  blocks: Block[];
}

export interface Day {
  short: string;
  long: string;
  kind: DayKind;
  label: string;
  title: string;
  detail: string;
}

export interface Ladder {
  id: LadderId;
  name: string;
  steps: [string, string, string, string];
  note: string;
}

export interface Source {
  id: string;
  title: string;
  where: string;
  url: string;
  usedFor: string;
}

const warmup: Block = {
  id: 'warmup',
  title: 'Warm-up',
  note: '5–10 minutes',
  exercises: [
    { id: 'warmup-bike', name: 'Bike or brisk walk', dose: '5 min' },
    { id: 'warmup-bridge', name: 'Glute bridges', dose: '10' },
    { id: 'warmup-swings', name: 'Leg swings', dose: '10 each way' },
  ],
};

export const sessions: Record<Session['id'], Session> = {
  A: {
    id: 'A',
    name: 'Gym A',
    blocks: [
      warmup,
      {
        id: 'legs',
        title: 'Legs',
        note: 'First, while you’re fresh',
        exercises: [
          {
            id: 'a-split',
            name: 'Split squat',
            dose: '3 × 8 each leg',
            cue: 'Torso tall, lower the back knee softly. Weaker leg first.',
            ladder: 'split',
          },
          {
            id: 'a-rdl',
            name: 'Dumbbell Romanian deadlift',
            dose: '3 × 8',
            cue: 'Push the hips back with a flat back and stop when the hamstrings are tight. Stand tall at the top without leaning back.',
          },
          {
            id: 'a-copenhagen',
            name: 'Copenhagen plank',
            dose: '3 × 15 s each side',
            cue: 'Hips in line with your shoulders.',
            ladder: 'copenhagen',
          },
        ],
      },
      {
        id: 'upper',
        title: 'Upper',
        note: 'Compound lifts only',
        exercises: [
          { id: 'a-pullup', name: 'Pull-ups', dose: '3 × 6–10', cue: 'Finish each set with 1–2 reps left.' },
          { id: 'a-incline', name: 'Incline bench press', dose: '3 × 8' },
        ],
      },
      {
        id: 'core',
        title: 'Core',
        note: 'Resist movement rather than create it',
        exercises: [
          { id: 'a-deadbug', name: 'Dead bug', dose: '3 × 8 each side', cue: 'Lower back stays pressed into the floor.' },
          { id: 'a-sideplank', name: 'Side plank', dose: '2 × 30 s each side' },
        ],
      },
    ],
  },
  B: {
    id: 'B',
    name: 'Gym B',
    blocks: [
      warmup,
      {
        id: 'legs',
        title: 'Legs',
        note: 'First, while you’re fresh',
        exercises: [
          {
            id: 'b-goblet',
            name: 'Goblet box squat',
            dose: '3 × 10',
            cue: 'Sit back to a box at knee height and stand tall. Lower the box, then lose it, then go heavier. No barbell on your back yet.',
          },
          {
            id: 'b-thrust',
            name: 'Hip thrust',
            dose: '3 × 10',
            cue: 'Ribs down, chin tucked. Finish with your glutes, not by arching your back.',
            ladder: 'hipThrust',
          },
          {
            id: 'b-nordic',
            name: 'Nordic hamstring curl',
            dose: '2 × 5 to start',
            cue: 'Lowering only: fall as slowly as you can, catch yourself, push back up with your hands.',
            ladder: 'nordic',
          },
        ],
      },
      {
        id: 'upper',
        title: 'Upper',
        note: 'Compound lifts only',
        exercises: [
          { id: 'b-row', name: 'Seated row', dose: '3 × 10' },
          { id: 'b-dips', name: 'Dips', dose: '3 × 6–10', cue: 'Skip them if your shoulders complain.' },
        ],
      },
      {
        id: 'core',
        title: 'Core',
        note: 'Resist movement rather than create it',
        exercises: [
          { id: 'b-pallof', name: 'Pallof press', dose: '3 × 10 each side', cue: 'Stand side-on to the cable and press straight out. Don’t let it twist you.' },
          { id: 'b-plank', name: 'Plank', dose: '2 × 30–45 s' },
        ],
      },
    ],
  },
};

// Monday first. Index 0 = Monday, 6 = Sunday.
export const week: Day[] = [
  {
    short: 'Mon',
    long: 'Monday',
    kind: 'gymA',
    label: 'Gym A',
    title: 'Gym A',
    detail: 'Split squats, Romanian deadlifts and Copenhagen planks, then pull-ups and incline bench.',
  },
  {
    short: 'Tue',
    long: 'Tuesday',
    kind: 'easy',
    label: 'Easy',
    title: 'Easy run',
    detail: 'Conversational pace. Keep it shorter than your long run.',
  },
  {
    short: 'Wed',
    long: 'Wednesday',
    kind: 'gymB',
    label: 'Gym B',
    title: 'Gym B',
    detail: 'Goblet box squats, hip thrusts and Nordics, then rows and dips.',
  },
  {
    short: 'Thu',
    long: 'Thursday',
    kind: 'rest',
    label: 'Rest',
    title: 'Rest',
    detail: 'Nordic soreness peaks a day or two later, so no run today.',
  },
  {
    short: 'Fri',
    long: 'Friday',
    kind: 'gymA',
    label: 'Gym A',
    title: 'Gym A',
    detail: 'Same as Monday. Drop it if the week is busy: two gym sessions is enough.',
  },
  {
    short: 'Sat',
    long: 'Saturday',
    kind: 'short',
    label: 'Short',
    title: 'Short run or rest',
    detail: 'Keep it short and easy, or skip it. Fresh legs for tomorrow.',
  },
  {
    short: 'Sun',
    long: 'Sunday',
    kind: 'long',
    label: 'Long',
    title: 'Long run',
    detail: 'This week’s step on the running build-up.',
  },
];

export const rehabNote =
  'Physio rehab every day, as prescribed: single-leg calf raises, step-ups, hops and acceleration work.';

export const easyRun = {
  duration: '30–40 min',
  pace: 'about 7:00–7:30 per km',
  latest: 'Latest 6 km: 43:24, or 7:13 per km.',
};

export const shortRun = { duration: '20–30 min', pace: 'easy, or rest' };

export const ladders: Ladder[] = [
  {
    id: 'split',
    name: 'Split squat',
    steps: ['Split squat', 'Split squat + dumbbells', 'Bulgarian split squat', 'Bulgarian + dumbbells'],
    note: 'Do your weaker leg first and match its reps on the stronger side.',
  },
  {
    id: 'hipThrust',
    name: 'Hip thrust',
    steps: ['Glute bridge', 'Hip thrust', 'Hip thrust + dumbbell', 'Hip thrust + barbell'],
    note: 'Ribs down at the top. Finish with your glutes, not your lower back.',
  },
  {
    id: 'nordic',
    name: 'Nordic hamstring curl',
    steps: ['Slider curls', 'Nordic 2 × 5', 'Nordic 3 × 6', 'Nordic 3 × 8'],
    note: 'Lowering only. The soreness is huge at first, so never the day before a run.',
  },
  {
    id: 'copenhagen',
    name: 'Copenhagen plank',
    steps: ['Knee on bench, 15 s', 'Knee on bench, 30 s', 'Foot on bench, 15 s', 'Foot on bench, 30 s'],
    note: 'Knee on the bench is the short lever. Foot on the bench is much harder.',
  },
];

export const moveUp =
  'Every set felt like you had two reps left, nothing hurts the next day, and both legs feel even.';
export const dropBack = 'Back pain flares for more than a day, or the pain down your leg comes back.';

export const stopAndCheck = [
  'Pain at the fracture site during or after a run, especially if it’s sharp, getting worse, or there at rest.',
  'Back pain that doesn’t settle after dropping back a step for a week.',
];

export const emergency = [
  'Numbness in the groin or saddle area',
  'New bladder or bowel problems',
  'A foot that starts to drag, or a leg that keeps getting weaker',
];

export const food = [
  {
    head: 'Food is the bigger lever.',
    body: 'Metabolism holds steady from 20 to 60. What changed is output: football training stopped while appetite didn’t. A modest daily deficit beats adding kilometres.',
  },
  {
    head: 'Protein, roughly 1.6–2 g per kg of bodyweight a day.',
    body: 'It keeps the muscle you’re rebuilding while the fat comes off.',
  },
  {
    head: 'Don’t eat back your runs.',
    body: 'Running costs about 1 kcal per kg of bodyweight per km. Treadmill calorie counts are guesses, especially when they aren’t reading your heart rate.',
  },
  {
    head: 'Track your waist, not just the scale.',
    body: 'Measure your waist weekly and use a weekly average for weight. Around 0.5–0.7 kg a week is a good pace.',
  },
];

export const dropped = [
  { name: 'Skull crushers', why: 'The time is better spent on legs.' },
  { name: 'Horizontal row', why: 'Overlaps with the seated row.' },
  {
    name: 'Crunches',
    why: 'Swapped for dead bugs and Pallof presses. Repeated loaded crunching isn’t ideal for a cranky lower back, though the evidence is mixed.',
  },
];

export const sources: Source[] = [
  {
    id: 'spikes',
    title: 'How much running is too much? Identifying high-risk running sessions in a 5200-person cohort study',
    where: 'British Journal of Sports Medicine, 2025',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110',
    usedFor: 'The 10% long-run rule and the spike bands',
  },
  {
    id: 'nordic',
    title: 'Including the Nordic hamstring exercise in injury prevention programmes halves the rate of hamstring injuries',
    where: 'British Journal of Sports Medicine, 2019',
    url: 'https://bjsm.bmj.com/content/early/2019/02/26/bjsports-2018-100045.long',
    usedFor: 'Why Nordics are in Gym B',
  },
  {
    id: 'copenhagen',
    title: 'The Adductor Strengthening Programme prevents groin problems among male football players',
    where: 'British Journal of Sports Medicine, 2019',
    url: 'https://researchprofiles.ku.dk/da/publications/the-adductor-strengthening-programme-prevents-groin-problems-amon/',
    usedFor: 'Why Copenhagen planks are in Gym A',
  },
  {
    id: 'discs',
    title: 'Running exercise strengthens the intervertebral disc',
    where: 'Scientific Reports, 2017',
    url: 'https://www.nature.com/articles/srep45975',
    usedFor: 'Why steady running suits the back',
  },
  {
    id: 'metabolism',
    title: 'Metabolism changes with age, just not when you might think',
    where: 'Duke University, on Pontzer et al., Science 2021',
    url: 'https://today.duke.edu/2021/08/metabolism-changes-age-just-not-when-you-might-think',
    usedFor: 'Why the weight is about output, not age',
  },
];

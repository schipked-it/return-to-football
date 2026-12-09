// The first logged session and soreness check-in. They're the starting log until
// the first save, when they go into the database along with whatever you've added.

import type { LogDoc } from '../lib/log';

const sets = (count: number, reps: number, kg: number) => Array.from({ length: count }, () => ({ reps, kg }));

export const seedLog: LogDoc = {
  version: 1,
  sessions: [
    {
      id: 'seed-2026-12-07-a',
      date: '2026-12-07',
      sessionId: 'A',
      note: 'Start of tracking. Left groin may be tweaked from the split squats.',
      entries: [
        { exerciseId: 'warmup-bike', status: 'done', sets: [], note: '5 min jog' },
        { exerciseId: 'warmup-bridge', status: 'done', sets: [] },
        { exerciseId: 'warmup-swings', status: 'done', sets: [] },
        {
          exerciseId: 'a-split',
          status: 'done',
          sets: sets(3, 10, 15),
          pain: true,
          step: 4,
          note: 'Bulgarian, rear foot about 60 cm up, going very deep. Brutal; left groin may be tweaked.',
        },
        {
          exerciseId: 'a-rdl',
          status: 'cut',
          sets: sets(1, 10, 12.5),
          pain: true,
          note: 'Stopped after one set, left groin slightly tender.',
        },
        { exerciseId: 'a-copenhagen', status: 'skipped', sets: [], note: 'Skipped for the groin.' },
        {
          exerciseId: 'a-pullup',
          status: 'done',
          sets: sets(3, 10, 0),
          note: 'Wide grip, chin over the bar, slow and controlled.',
        },
        { exerciseId: 'a-incline', status: 'done', sets: sets(3, 10, 30), note: 'Dumbbells.' },
        { exerciseId: 'x-cs-row', status: 'done', sets: sets(3, 10, 60) },
        { exerciseId: 'a-deadbug', status: 'skipped', sets: [], note: 'Skipped for the groin.' },
        { exerciseId: 'a-sideplank', status: 'done', sets: [] },
      ],
    },
  ],
  checkins: [
    {
      date: '2026-12-09',
      soreness: { 'groin-left': 3, 'groin-right': 3, hamstrings: 2 },
      note: 'Groin worst, then hamstrings. Feels like they’ve never been worked before.',
    },
  ],
};

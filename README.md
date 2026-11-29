# Back on the pitch

A personal strength and running plan for returning to football after a broken leg, built around a lower back that
doesn't like heavy loading. React + TypeScript + Vite, deployed on Vercel on every push to `main`.

Live: https://return-to-football.vercel.app

## What's on the page

- **This week**: the week as magnets on a tactics board. Tap a day to see its session; today's gym exercises can be
  ticked off (saved in `localStorage` for that date). Each exercise has a figure; tap it to watch the movement, with the
  main working muscles in blue.
- **Session order**: warm-up, legs, upper, core.
- **Progressions**: a four-step ladder for split squats, hip thrusts, Nordics and Copenhagen planks, plus the rules for
  moving up or dropping back.
- **Running build-up**: one long run a week, each capped at +10% on the last (6 → 10 km), with a spike checker.
- **When to stop**, **Food and weight**, **Sources**.

## Changing the plan

Everything lives in two files:

- `src/data/program.ts`: sessions, exercises, doses, cues, the week layout, ladders and copy.
- `src/figures/library.tsx`: the exercise figures (keyframe poses, equipment, highlighted muscles). The rig in
  `src/figures/rig.ts` handles the maths: angles for free limbs, targets for planted feet and gripping hands.
- `src/lib/runRamp.ts`: the start distance, target, start date and the 10% cap. The chart, table, day panel and
  calculator all derive from `buildRamp()`.

## Scripts

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check and build to dist/
npm run lint     # oxlint
```

General guidance, not medical advice.

# Back on the pitch

A personal strength and running plan for returning to football after a broken leg, built around a lower back that
doesn't like heavy loading. React + TypeScript + Vite, deployed on Vercel on every push to `main`.

Live: https://return-to-football.vercel.app

## What's on the page

- **This week**: the week as magnets on a tactics board. Tap a day to see its session; today's gym exercises can be
  ticked off (saved in `localStorage` for that date). Each exercise has a figure; tap it to watch the movement, with the
  main working muscles in blue.
- **Progress**: a training log saved to a database. Log each gym session (pre-filled with each lift's next target),
  see each lift's trend with a dashed projection, and edit or delete past sessions. A soreness check-in rates eight
  areas from None to Very each day, shown as a two-week recovery grid; lifts that use a Sore or Very area repeat last
  time instead of progressing. Today's exercises in **This week**
  show their next target too.
- **Session order**: warm-up, legs, upper, core.
- **Progressions**: a four-step ladder for split squats, hip thrusts, Nordics and Copenhagen planks, plus the rules for
  moving up or dropping back.
- **Running build-up**: one long run a week, each capped at +10% on the last (6 → 10 km), with a spike checker.
- **When to stop**, **Food and weight**, **Sources**.

## Changing the plan

Everything lives in a few files:

- `src/data/program.ts`: sessions, exercises, doses, cues, the week layout, ladders and copy.
- `src/figures/library.tsx`: the exercise figures (keyframe poses, equipment, highlighted muscles). The rig in
  `src/figures/rig.ts` handles the maths: angles for free limbs, targets for planted feet and gripping hands.
- `src/lib/runRamp.ts`: the start distance, target, start date and the 10% cap. The chart, table, day panel and
  calculator all derive from `buildRamp()`.

## Progress log

- Stored as one private JSON document in a Vercel Blob store (`return-to-football-log`, Sydney), read and written by
  `api/log.ts`. Production, preview and local dev use separate files (`production/log.json`, `preview/log.json`, …).
- Anyone can read the log; saving needs the passcode, which is chosen on the first save and stored only as a scrypt
  hash in `<env>/auth.json`. Forgot it? Delete that file from the Blob store in the Vercel dashboard and save again.
- Saves send the whole document with the last ETag, so two devices can't overwrite each other.
- **Runs.** Log each run with distance, optional time, type (easy, long, short, other) and how it felt. The Runs
  section shows this week's total, Sunday's planned long run from the +10% build-up, and (once there's a month of
  runs) the 10% ceiling from your longest recent run. Runs and the planned long runs go to the coach too.
- Soreness areas live in `SORE_AREAS` (`src/lib/log.ts`) and again in `api/log.ts`; change both together.
- `src/data/seedLog.ts` is week 1 (Mon 7 Dec 2026 session, Wed 9 Dec soreness). It shows until the first save, which writes it to the database.
- `src/data/lifts.ts` sets each lift's rep range and weight jump; `src/lib/progression.ts` turns the last session into
  the next target (reps to the top of the range, then add a jump; back off a jump if something hurt) and the projection.
- **AI coach.** After every save, the app sends the plan, each lift's rules, the rule-based targets and the last eight
  weeks of sessions and check-ins to `POST /api/log` (`action: 'coach'`). The function asks Claude Sonnet 5.5 for next
  session's targets and saves the plan into the log as `coach`. With `ANTHROPIC_API_KEY` set in the project's
  environment variables it calls Anthropic directly, which the Ultra plan's monthly API credits cover; without it, it
  goes through Vercel AI Gateway (OIDC, billed to the team's AI Gateway credits). About 3–4 US cents a run either way.
  The app applies the plan on top of the rules but caps it: at most one weight jump above last time, one ladder step
  up, and `firstMax` for lifts with no history (`applyCoach` in `src/lib/progression.ts`). A lift logged after the
  coach ran falls back to the rules until it runs again. The coaching instructions are `COACH_INSTRUCTIONS` in
  `api/log.ts`. `GET /api/log?check=coach` shows which provider it's using without calling the model.
- `npm run dev` has no API, so the log is read-only there; `vercel dev` runs the function too.

## Scripts

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check and build to dist/
npm run lint     # oxlint
```

General guidance, not medical advice.

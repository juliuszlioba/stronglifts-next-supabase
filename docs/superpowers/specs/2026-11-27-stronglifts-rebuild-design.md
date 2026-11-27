# Stronglifts 5×5 Tracker — Rebuild Design

Date: 2026-11-27
Status: draft for approval
Baseline: the old app's functionality spec,
[`old-app-functionality-v1.4.0.md`](old-app-functionality-v1.4.0.md)
(Convex). Everything below that isn't marked as a change keeps the old
behaviour described there.

## 1. Intent

A private app where one person logs StrongLifts 5×5 barbell workouts and
follows their progress. The old app works, but it looks dated and is awkward
on a desktop. The rebuild keeps the training rules and the fast in-gym
logging, and adds a proper desktop view for looking back after training.

The two ways it gets used:

- **In the gym, on a phone.** Tick sets quickly, maybe one-handed, maybe on a
  poor signal. Mobile-first, phone-width column.
- **After training, at a desk.** Answer "how did today go, and what should I
  do next?" and look at the trend for each lift. This needs a real wide
  layout, not a 512 px strip.

## 2. Goals, non-goals, anti-goals

**Goals**
- One combined **Progress** page that replaces the old Log and Chart pages.
  It leads with *Next workout* and *Last session*, then a chart per lift,
  then the history.
- The upcoming workout's weights can be adjusted **before** starting it, on
  any device, and the change shows up on every device.
- A workout that's half done survives a refresh, closing the tab, a bad
  signal, and switching devices.
- A modern, clean look that works well on both phone and desktop.
- All 64 existing sessions (15 Apr to 26 Nov 2026) are imported.

**Non-goals (not in this build)**
- Editing or deleting saved workouts (the old app didn't have this either).
- Multiple users or sign-up. There's one account.
- Logging actual reps per set: a set is either done or not done.
- Rest timer, warm-up sets, bodyweight tracking, pounds, a light theme,
  offline-first saving.

**Anti-goals (it fails if...)**
- Ticking a set feels laggy or depends on the network.
- A session is lost or saved twice (a double tap or a retry on Save).
- The desktop Progress page opens on spinners or blank cards.
- A weight the user set by hand gets silently overwritten by the
  auto-calculated plan.

## 3. Constraints

- The stack is already scaffolded: **Next.js 16.4** (App Router, `proxy.ts`
  in place of middleware), React 19.3, Tailwind 4, shadcn/ui in the
  **base-vega** style (it uses **Base UI**, not Radix), lucide icons,
  `@supabase/ssr` and supabase-js, the Supabase CLI for local development,
  and pnpm.
- Next 16 changed APIs from earlier versions. The builder reads
  `node_modules/next/dist/docs/` before writing Next code (see AGENTS.md).
- Units are kilograms only, and the UI is in English.
- Dark theme only: the `dark` class is always on, and the primary colour is
  lime from the existing `globals.css`.
- Not indexed by search engines (`robots` disallow all), with a PWA manifest
  (`display: standalone`, name "Stronglifts").

## 4. Approaches considered

1. **Server-first.** Every interaction, every set tick included, goes
   through a Server Action. It's simple, but ticking feels laggy on a gym
   signal. Rejected.
2. **Client SPA.** A browser app with supabase-js, a query cache and live
   sync. It's responsive, but means the most code, and the desktop page
   loads on spinners. Rejected.
3. **Hybrid. Chosen.**
   - The Progress page is a Server Component that reads Supabase on the
     server, so it arrives complete.
   - The workout screen is a client component. Its state lives locally and
     is mirrored to localStorage straight away and to a database `drafts`
     row after a short debounce.
   - Saving is one Postgres function call (RPC), so it's atomic.
   - Row-level security limits every table to the signed-in user.

## 5. Domain (unchanged from the old spec unless noted)

The exercise catalog lives in code, in this order, which is also the display
order everywhere:

| id | Name | Short | Sets×Reps | Increment | Workouts | Technique link |
|---|---|---|---|---|---|---|
| `squat` | Squat | SQ | 5×5 | 2.5 | A, B, C | https://stronglifts.com/squat/ |
| `benchPress` | Bench Press | BP | 5×5 | 2.5 | A, C | https://stronglifts.com/bench-press/ |
| `barbellRow` | Barbell Row | BR | 5×5 | 2.5 | A, C | https://stronglifts.com/barbell-row/ |
| `overheadPress` | Overhead Press | OP | 5×5 | 2.5 | B, C | https://stronglifts.com/overhead-press/ |
| `deadlift` | Deadlift | DL | 1×5 | 5 | B, C | https://stronglifts.com/deadlift/ |

Assistance exercises have no weight and no progression; only the number of
completed sets is recorded:

| id | Name | Sets×Reps | Workouts | Link |
|---|---|---|---|---|
| `pullup` | Pullup | 3×8 | A, C | https://stronglifts.com/pullup/ |
| `hangingKneeRaises` | Hanging Knee Raises | 3×8 | A, C | https://www.muscleandstrength.com/exercises/hanging-knee-raise.html |
| `barbellCurl` | Barbell Curl | 3×8 | B, C | https://www.muscleandstrength.com/exercises/standing-barbell-curl.html |
| `planks` | Planks | 3×8 | B, C | https://www.muscleandstrength.com/exercises/hover.html |

- Workout types: `workout_a` "Workout A", `workout_b` "Workout B", and
  `workout_c` "Custom", which includes every exercise.
- Weights are clamped to 0–500 kg. Adjust steps are ±2.5 and ±5. The bar
  weighs 20 kg and is used only for the plate drawing.
- Decision: `increase | keep | reduce`, labelled **Increase / Same /
  Decrease**. Colours: green for increase, amber-400 for keep, red-500 for
  reduce.
- **Next weight for a lift**: take the most recent session that contains
  that lift. Add the increment for increase, subtract it for reduce (never
  below 0), and keep it for keep. Clamp to 0–500. A lift with no history
  starts at 20 kg (*change*: the old app used 0, which isn't a real barbell
  weight).
- **Next workout type** (*change*): the opposite of the most recent **A or B**
  session; custom sessions are skipped. With no A/B history it's A. The old
  app fell back to A after any custom session.
- **Plates:** `perSide = (weight − 20) / 2`, filled greedily from
  [20, 15, 10, 5, 2.5, 1.25]. Colours: 20 blue (tallest), 15 yellow,
  10 green, 5 orange, 2.5 red, 1.25 violet (smallest). Nothing is drawn at
  20 kg or less, and any leftover that plates can't make is ignored.

## 6. Data (Supabase Postgres)

- `workouts`: `id uuid pk` (generated by the client, which makes saving
  idempotent), `user_id uuid → auth.users`, `day date` (the browser's local
  calendar date), `workout_type text check in (a/b/c ids)`, `created_at`.
  Index on `(user_id, day desc)`. More than one session on the same day is
  allowed.
- `workout_exercises`: `workout_id → workouts on delete cascade`,
  `exercise_id text` (checked against the catalog ids), `weight_kg
  numeric(5,2) null` (null for assistance), `sets_done smallint`,
  `sets_total smallint`, `decision text null` (null for assistance).
  Primary key `(workout_id, exercise_id)`.
- `drafts`: `user_id pk`, `data jsonb`, `updated_at timestamptz`. There's at
  most one row: the planned or in-progress workout.
- RLS on all three tables: `user_id = auth.uid()`. For
  `workout_exercises`, access goes through its parent workout.
- `save_workout(p_id uuid, p_day date, p_type text, p_exercises jsonb)`:
  a `security invoker` function that, in one transaction, inserts the
  workout (`on conflict (id) do nothing`), inserts its exercises, and
  deletes the draft. A retry with the same id is a no-op that still
  reports success.
- **Lifts with 0 sets done are still saved** (weight, 0 sets, decision), as
  before.

### Seed and import

- A script converts the Convex `workouts.jsonl` export into rows:
  - `<id>` → `sets_done`
  - `<id>_wgt` → `weight_kg`
  - `<id>_status` → `decision`, with a missing status counting as `keep`
  - assistance `<id>` → a row with a null weight
  - `sets_total` from the catalog
  - `_creationTime` → `created_at`

  The jsonl is copied into the repo at `supabase/data/workouts.jsonl`.
- It generates `supabase/seed.sql` for local development. That file also
  creates the local login user (`me@example.com` / `password`, local only)
  and inserts all 64 sessions for that user.
- The same script with `--user-id <uuid>` generates a one-off SQL file to
  paste into the production SQL editor, after the real user has been
  created in the Supabase dashboard.

## 7. Draft and sync

The draft holds:
- the workout type
- whether assistance exercises are shown
- per main lift: the weight, an array of done booleans, and the decision
  override
- per assistance exercise: the done booleans
- `weightsEdited` (which lifts the user changed by hand)
- `updatedAt`

- **No draft row:** the Next card and the workout screen show the
  **computed plan** (next type and next weights from history).
- **Adjusting a weight** on the Next card or the workout screen creates or
  updates the draft. From then on the draft wins over the computed plan
  (anti-goal: never overwrite a hand-set weight).
- **"In progress"** means the draft has at least one ticked set. In that
  case the Next card says "Workout in progress" with a **Continue** button
  instead of **Start**.
- **On the workout screen:**
  - Every change is applied locally and written to localStorage at once.
  - It's pushed to `drafts` with a debounce of about 800 ms, and flushed on
    `visibilitychange`/`pagehide`.
  - On load, local and server copies are compared and the one with the
    newer `updatedAt` wins.
  - If a push fails, it retries quietly in the background, and a small
    "not synced" dot is shown. It never blocks ticking.
- **How live the sync is** (builder's call, settled): there's no Realtime.
  An open workout screen pulls the server draft again on load and on window
  focus or `visibilitychange` to visible. It takes the server copy only if
  it's newer **and** there are no unpushed local changes. Otherwise the
  local copy is pushed. The whole draft is last-write-wins, with no merge
  field by field: one person rarely edits on two devices at the same
  moment.
- **Bad signal:** if the phone's draft never reached the server, the
  desktop shows the last pushed draft, or the computed plan. That's
  accepted. The phone pushes as soon as it reconnects (`online` event).
- **Discard workout** (with a confirm step) deletes the draft locally and on
  the server, and the plan goes back to the computed one.
- A successful save clears both.

## 8. Screens

### Login `/login`
- Logo and the heading "Login".
- Email and password fields, and a **Sign in** button that shows a spinner
  and "Signing in…" while it works.
- An error appears under the form.
- On success it goes to `/`.
- `proxy.ts` sends every other route to `/login` when there's no session
  (already scaffolded). It also sends a signed-in user from `/login` to `/`.

### App shell
- A header with the logo ("Stronglifts", dumbbell icon), a **Progress**
  link, and a primary **Start workout** / **Continue** button.
- On a phone the same thing is a compact top bar.
- A sign-out item.

### Progress `/` (layout A, "stacked")

Width: up to about 1200 px on a desktop, full width with a 16 px gutter on a
phone.

1. **Top row**: two cards side by side on a desktop. On a phone they stack
   with **Next first**.
   - **Next workout card**:
     - Shows "Next · Workout A".
     - One line per lift in that type, showing its planned weight. Tapping a
       weight opens the **Adjust Weight** dialog (below).
     - A primary **Start Workout A** button (or **Continue** when in
       progress) that goes to `/workout`.
     - A "Reset to plan" link appears when the draft differs from the
       computed plan.
   - **Last session card**:
     - Shows "Last session · Thu, Nov 26 · Workout B".
     - Per lift: the name, the weight coloured by decision, "4/5 sets", and
       a decision pill.
     - The assistance exercises done go on one muted line, e.g.
       "Barbell Curl 3/3 · Planks 2/3".
2. **Lift charts**:
   - A range switch: **1M / 3M (default) / All**. The range is measured back
     from the most recent workout, as before.
   - One card per main lift that has data in the range: 5 across on a
     desktop, 2 on a tablet, 1–2 on a phone.
   - Each card:
     - the name and the current weight, large and green
     - "±delta kg" plus a caption ("past month" / "past 3 months" /
       "since start")
     - "next **w** kg", from the same plan as the Next card
     - a step-after area chart with a gradient fill and a dot on the
       latest point. Y-axis: 3–4 round ticks. The step is the smallest of
       [2.5, 5, 10, 20, 25, 50, 100] that gives 3 or fewer intervals over
       the span (minimum span 5), with the ends rounded outwards. X-axis:
       real time, with only the first and last date ticks. A single point
       is stretched over one day.
     - a hover/tap tooltip: the date, "w kg · sets/max sets"
     - an accessible label: "{Lift}: {first} kg to {current} kg"
   - **Drop markers** (*change*): a red ▼ on every session whose weight is
     lower than that lift's previous session. The old app marked only
     sessions after a `reduce`, which misses resets after a break, as seen
     in the real data. Legend: "▼ Weight drop".
3. **History table**:
   - Columns: Date | Type | SQ | BP | BR | OP | DL | Acc.
   - Each lift cell shows the weight coloured by decision, or "–".
   - Acc shows a green "+" if any assistance exercise was done.
   - Newest first, 20 rows, and **Load more** (spinner while loading) loads
     the next 20.
   - Clicking a row opens the **Session dialog**:
     - the long date
     - per lift: "w kg · 4/5 sets" and the decision
     - the assistance exercises as "3/3 sets" (*change*: the old dialog said
       "reps")

**States:**
- Empty (no workouts): a welcome card with **Start Workout A** at 20 kg
  everywhere.
- A range that has no data hides the charts and shows "No data in this
  range".

### Workout `/workout` (phone-first, max 512 px column on every screen)

Behaviour matches the old `/training/new` screen except for these changes:

- **Header**: "{short local date} Training", rendered on the client only.
- **Top controls**:
  - a type selector **A | B | Custom** that always has exactly one selected
  - an **Assistance** toggle, off by default
  - switching type keeps the ticks and weights of every exercise
- **Main lift row**:
  - a weight button that opens the Adjust Weight dialog, then "**w**kg",
    the name, and an ⓘ link to the technique page
  - one toggle per set, labelled "5"
  - a master toggle "{n}×5" (pressed when all sets are done; tapping it
    clears all or fills all)
- **Assistance row**: the name, the ⓘ link, and 3 toggles labelled "8".
- **Adjust Weight dialog**:
  - "Adjust weight for {lift}"
  - the plate drawing
  - **−5 | −2.5 | w kg | +2.5 | +5**
  - changes apply immediately, and **Done** closes it
  - the same component is used on the Progress Next card
- **Finish** opens the **Summary dialog**:
  - one entry per visible main lift: "w kg × done/total sets" and a
    **Decrease / Same / Increase** selector. The default is Increase if
    every set was done, otherwise Same, and an override is remembered in
    the draft.
  - the visible assistance exercises that have at least one set done
  - **Continue workout** and **Save** (spinner and "Saving…" while saving)
- **Save** calls `save_workout` with the draft's workout id, the local day,
  the type, and only the **visible** exercises.
  - On success: the toast "Workout saved", the draft is cleared, and it
    goes to `/`.
  - On failure: the toast "Couldn't save — try again", and the state is
    kept. Retrying is safe because the id doesn't change.
- **Discard workout**: a secondary action with a confirm step.

## 9. Visual direction

- shadcn/ui base-vega components: Button, Card, Dialog, Table, Toggle,
  ToggleGroup, Input, Field, Separator, Spinner, Sonner, Chart.
- Calm, card-based and dense on a desktop, with large touch targets
  (≥ 44 px) on the workout screen.
- Inter font, tabular numbers for weights.
- Recharts through the shadcn Chart component.

## 10. Testing

- **Vitest** unit tests for the pure domain module:
  - next weight
  - next type
  - plates
  - y-axis ticks
  - drop markers
  - summary default decision
  - range filtering
  - draft merge (newer wins)
  - the jsonl → rows conversion
- **Playwright** end-to-end tests against local Supabase (`supabase start`
  plus the seed):
  - sign in
  - the Progress page shows the Next card as Workout A with Squat 102.5,
    Bench 47.5, Row 52.5
  - adjust a weight on the Next card, start, tick sets, save, and see the
    new row and the new Last session
  - a draft survives a reload

## 11. Left to the builder

- Component and file structure, and naming inside the module boundaries
  above.
- Exact spacing, typography scale and chart styling within the direction
  above.
- How the debounce, retry and flush work.
- Hosting and deployment (Vercel is the obvious choice). The README should
  list the env vars `NEXT_PUBLIC_SUPABASE_URL` and
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the production import steps.

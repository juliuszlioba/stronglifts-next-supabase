# Stronglifts 5×5 Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the private StrongLifts 5×5 logger on Next.js 16 + Supabase. It has a phone-first workout screen, a combined desktop-friendly Progress page (Next workout, Last session, lift charts, history), weight plans that sync between devices, and all 64 existing sessions imported.

**Architecture:** The training rules are pure TypeScript in `lib/domain/`, with Vitest unit tests. Supabase Postgres holds `workouts`, `workout_exercises` and `drafts`, with row-level security and an atomic, idempotent `save_workout` RPC. The Progress page is a Server Component behind `<Suspense>` that reads all of the user's history once. The workout screen and the Next card are client components that share a `useDraftSync` hook. The hook keeps the draft in local state and localStorage, and pushes it to the `drafts` table with the browser Supabase client.

**Tech Stack:**
- Next.js 16.4 (App Router, `cacheComponents: true`, `proxy.ts`), React 19.3, TypeScript strict
- Tailwind 4, shadcn/ui `base-vega` (Base UI), lucide-react, Recharts via shadcn Chart, Sonner
- Supabase (`@supabase/ssr`, supabase-js, CLI with local Docker)
- Vitest, Playwright, tsx, pnpm

**Spec:** `docs/superpowers/specs/2026-11-27-stronglifts-rebuild-design.md`. Its baseline is `docs/superpowers/specs/old-app-functionality-v1.4.0.md`. Read both.

## Global Constraints

**Next.js 16**
- The APIs differ from older versions. Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code. Use `01-app/02-guides/authentication-with-cache-components.md` for auth and data, and `02-guides/testing/vitest.md` and `playwright.md` for tests.
- `cacheComponents` is on. Any component that reads `cookies()` (which includes every server Supabase call) must render inside a `<Suspense>` boundary, otherwise the build fails. Fallbacks are skeleton cards, never "Loading…" text. Don't add `export const runtime`.

**Domain values**
- Units are kg only. Weights are clamped to 0–500. Adjust steps are −5, −2.5, +2.5 and +5. The bar weighs 20 kg. A lift with no history starts at 20 kg.
- Plates per side, in kg, and their colours: 20 blue (tallest), 15 yellow, 10 green, 5 orange, 2.5 red, 1.25 violet (smallest).
- Decision ids are `increase | keep | reduce` and the labels are **Increase / Same / Decrease**.
- Decision colours: increase = `text-primary` (lime), keep = `text-amber-400`, reduce = `text-red-500`.
- Workout type ids are `workout_a | workout_b | workout_c`, labelled "Workout A", "Workout B" and "Custom".

**UI**
- Dark only. `<html>` always has the class `dark`.
- The workout screen is a column of at most 512 px (`max-w-lg`) on every screen. The Progress page is up to `max-w-6xl`, with a 16 px (`px-4`) gutter on a phone.
- Touch targets on the workout screen are at least 44 px. Weights use tabular numbers (`tabular-nums`).
- UI copy is fixed exactly:
  - "Workout saved", "Couldn't save — try again"
  - "Weight drop", "No data in this range", "Workout in progress"
  - "Start Workout A", "Start Workout B" or "Start Custom workout"; "Continue"
  - "Reset to plan", "Discard workout", "Continue workout", "Save", "Saving…"
  - "Sign in", "Signing in…"
  - Sets are always shown as "{done}/{total} sets", never "reps".

**Data**
- The local login is `me@example.com` / `password`, created by `supabase/seed.sql` for local use only.
- localStorage key: `stronglifts:draft:v1`.
- No editing or deleting saved workouts, no sign-up, no rest timer, no light theme.

**Code**
- Imports use the `@/` alias. Domain modules never import React, Next or Supabase.

## Review Focus

1. **Saving near midnight or abroad.** `day` must be the browser's *local* calendar date. A session saved at 23:30 local time must not land on the next UTC day. Pinned in Task 3: `toLocalDay` tests run under `TZ=Pacific/Auckland`.
2. **Double tap or retry on Save.** The same workout id must never create two sessions, and a retry after a lost response must still report success. Pinned in Task 4 (an SQL idempotency check) and Task 12 (an e2e double-click).
3. **A corrupt or stale draft.** Garbage in localStorage, an older schema, or an older server copy must never crash the screen or overwrite newer local ticks. Pinned in Task 3 (`parseDraft` and `resolveDraft` tests).
4. **Exercises hidden at save time.** Sets ticked on a lift, followed by switching type or turning assistance off, must not save that hidden exercise. Pinned in Task 3 (`toSavePayload` tests).
5. **A brand-new account with no history.** The Progress page must show the welcome state and "Start Workout A" at 20 kg, and charts and history must not crash on empty arrays. Pinned in Task 1 (`computePlan([])`), Task 2 (empty series) and Task 8 (an empty-state render test).

---

## File Structure

```
lib/domain/catalog.ts        exercise catalog, ids, constants, liftsFor/assistanceFor
lib/domain/types.ts          WorkoutRecord, LiftEntry, AssistanceEntry, Plan
lib/domain/progression.ts    clampWeight, nextWeight, nextWorkoutType, computePlan, defaultDecision
lib/domain/plates.ts         platesPerSide, PLATE_STYLE
lib/domain/chart.ts          liftSeries, filterRange, yAxis, deltaKg, rangeCaption
lib/domain/draft.ts          Draft model: createDraft, draftReducer, parseDraft, resolveDraft,
                             isInProgress, differsFromPlan, summaryItems, toSavePayload, toLocalDay
lib/import/convex.ts         convexToSeedSql (pure)
scripts/convert-convex.ts    CLI wrapper → supabase/seed.sql or import SQL
lib/data/mappers.ts          DB rows → WorkoutRecord / Draft
lib/data/queries.ts          server-only reads: getHistory, getServerDraft
lib/data/mutations.ts        browser-client writes: pushDraft, deleteDraft, saveWorkout
lib/draft/use-draft-sync.ts  client hook: state + localStorage + debounced push + focus pull
lib/supabase/*               (exists) clients; proxy.ts gets the /login → / redirect
lib/database.types.ts        generated by `supabase gen types`
supabase/migrations/20261127000000_init.sql
supabase/seed.sql            generated, committed
app/layout.tsx               dark html, metadata, Toaster
app/manifest.ts, app/robots.ts
app/login/page.tsx + components/auth/login-form.tsx
app/(app)/layout.tsx         AppHeader + container
app/(app)/page.tsx           Progress page
app/(app)/workout/page.tsx   Workout page
components/app-header.tsx
components/weight/plate-bar.tsx, components/weight/adjust-weight-dialog.tsx
components/progress/{progress-view,next-workout-card,last-session-card,lift-charts,lift-chart-card,history-table,session-dialog,empty-state}.tsx
components/workout/{workout-screen,main-lift-row,assistance-row,summary-dialog}.tsx
components/decision.ts       DECISION_LABEL / DECISION_CLASS shared by UI
tests/unit/*.test.ts(x)      Vitest
tests/e2e/*.spec.ts          Playwright (+ global-setup.ts that runs `supabase db reset`)
```

Delete `app/page.tsx`, the create-next-app page, in Task 6.

---

### Task 1: Tooling, catalog and progression rules

**Files:**
- Create: `vitest.config.mts`, `tests/unit/setup.ts`, `lib/domain/catalog.ts`, `lib/domain/types.ts`, `lib/domain/progression.ts`, `tests/unit/progression.test.ts`
- Modify: `package.json` (scripts and dev deps)

**Interfaces:**
- Produces (`catalog.ts`):
  - Union types:
    - `WorkoutType = 'workout_a'|'workout_b'|'workout_c'`
    - `MainLiftId = 'squat'|'benchPress'|'barbellRow'|'overheadPress'|'deadlift'`
    - `AssistanceId = 'pullup'|'hangingKneeRaises'|'barbellCurl'|'planks'`
    - `ExerciseId = MainLiftId|AssistanceId`
    - `Decision = 'increase'|'keep'|'reduce'`
  - Catalog shapes:
    - `interface MainLift { id: MainLiftId; name: string; short: string; sets: number; reps: number; incrementKg: number; workouts: WorkoutType[]; url: string }`
    - `interface Assistance { id: AssistanceId; name: string; sets: number; reps: number; workouts: WorkoutType[]; url: string }`
  - Catalog data and lookups:
    - `MAIN_LIFTS: readonly MainLift[]` and `ASSISTANCE: readonly Assistance[]`, in spec §5 order, with the spec's values and URLs
    - `WORKOUT_TYPES: readonly WorkoutType[]`
    - `WORKOUT_TYPE_LABEL: Record<WorkoutType,string>`
    - `getMainLift(id: MainLiftId): MainLift`
    - `liftsFor(type: WorkoutType): MainLift[]` and `assistanceFor(type: WorkoutType): Assistance[]`
  - Constants: `MAX_WEIGHT_KG=500`, `BAR_WEIGHT_KG=20`, `START_WEIGHT_KG=20`, `WEIGHT_STEPS=[-5,-2.5,2.5,5] as const`
- Produces (`types.ts`):
  - `interface LiftEntry { liftId: MainLiftId; weightKg: number; setsDone: number; setsTotal: number; decision: Decision }`
  - `interface AssistanceEntry { exerciseId: AssistanceId; setsDone: number; setsTotal: number }`
  - `interface WorkoutRecord { id: string; day: string /* YYYY-MM-DD */; type: WorkoutType; createdAt: string; lifts: LiftEntry[]; assistance: AssistanceEntry[] }`
  - `interface Plan { type: WorkoutType; weights: Record<MainLiftId, number> }`
- Produces (`progression.ts`). Every `history` argument is `WorkoutRecord[]` sorted **newest first**.
  - `clampWeight(kg: number): number`: clamps to 0–500.
  - `nextWeight(entry: Pick<LiftEntry,'weightKg'|'decision'>, lift: MainLift): number`
  - `lastEntry(history, liftId: MainLiftId): LiftEntry | undefined`
  - `nextWorkoutType(history): 'workout_a'|'workout_b'`: skips `workout_c`, and defaults to A.
  - `computePlan(history): Plan`: lifts with no history get `START_WEIGHT_KG`.
  - `defaultDecision(setsDone: number, setsTotal: number): Decision`: `increase` only when every set is done, otherwise `keep`.

- [ ] **Step 1: Branch and commit the existing scaffold**

```bash
git switch -c feat/rebuild
git add app/globals.css app/layout.tsx package.json pnpm-lock.yaml components.json components lib proxy.ts supabase/.gitignore supabase/config.jsonc
git commit -m "chore: commit shadcn + supabase scaffold"
```
`.env.local` must stay uncommitted (it's ignored by `.env*`).

- [ ] **Step 2: Install test tooling and add scripts**

```bash
pnpm add -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom vite-tsconfig-paths tsx @playwright/test
pnpm exec playwright install chromium
```
Add these scripts:
- `"test": "vitest run"`
- `"test:watch": "vitest"`
- `"test:e2e": "playwright test"`
- `"db:seed": "tsx scripts/convert-convex.ts"`
- `"db:types": "supabase gen types typescript --local > lib/database.types.ts"`

In `vitest.config.mts`:
- plugins: `tsconfigPaths()` and `react()`
- `test.environment: 'jsdom'`
- `test.include: ['tests/unit/**/*.test.{ts,tsx}']`
- `test.setupFiles: ['tests/unit/setup.ts']`. The setup file imports `@testing-library/jest-dom/vitest` and polyfills `ResizeObserver`, which Recharts needs.
- `test.env: { TZ: 'Pacific/Auckland' }` (Review Focus 1)

- [ ] **Step 3: Write the failing tests in `tests/unit/progression.test.ts`**

Use a helper `w(day, type, lifts)` that builds `WorkoutRecord`s.

```ts
test('catalog order and values', () => {
  expect(MAIN_LIFTS.map(l => l.short)).toEqual(['SQ','BP','BR','OP','DL'])
  expect(getMainLift('deadlift')).toMatchObject({ sets: 1, reps: 5, incrementKg: 5 })
  expect(liftsFor('workout_b').map(l => l.id)).toEqual(['squat','overheadPress','deadlift'])
  expect(assistanceFor('workout_a').map(a => a.id)).toEqual(['pullup','hangingKneeRaises'])
  expect(liftsFor('workout_c')).toHaveLength(5)
})
test('nextWeight applies decision and clamps', () => {
  const sq = getMainLift('squat'), dl = getMainLift('deadlift')
  expect(nextWeight({ weightKg: 45, decision: 'increase' }, sq)).toBe(47.5)
  expect(nextWeight({ weightKg: 115, decision: 'increase' }, dl)).toBe(120)
  expect(nextWeight({ weightKg: 102.5, decision: 'keep' }, sq)).toBe(102.5)
  expect(nextWeight({ weightKg: 1, decision: 'reduce' }, sq)).toBe(0)
  expect(nextWeight({ weightKg: 500, decision: 'increase' }, dl)).toBe(500)
})
test('nextWorkoutType alternates A/B and skips custom', () => {
  expect(nextWorkoutType([])).toBe('workout_a')
  expect(nextWorkoutType([w('2026-11-26','workout_b',[])])).toBe('workout_a')
  expect(nextWorkoutType([w('2026-11-27','workout_c',[]), w('2026-11-26','workout_a',[])])).toBe('workout_b')
})
test('computePlan uses each lift’s own last session', () => {
  // newest first: B on 11-26 (SQ 102.5 keep, OP 35 increase, DL 115 keep), A on 11-24 (SQ 100, BP 45, BR 50 all increase)
  expect(computePlan(history)).toEqual({ type: 'workout_a', weights:
    { squat: 102.5, benchPress: 47.5, barbellRow: 52.5, overheadPress: 37.5, deadlift: 115 } })
})
test('computePlan on empty history starts at the bar', () => {
  expect(computePlan([])).toEqual({ type: 'workout_a', weights:
    { squat: 20, benchPress: 20, barbellRow: 20, overheadPress: 20, deadlift: 20 } })
})
test('defaultDecision', () => {
  expect(defaultDecision(5,5)).toBe('increase')
  expect(defaultDecision(4,5)).toBe('keep')
  expect(defaultDecision(0,1)).toBe('keep')
})
```

- [ ] **Step 4: Run them and confirm they fail**

Run: `pnpm test tests/unit/progression.test.ts`
Expected: FAIL, because the modules can't be resolved.

- [ ] **Step 5: Implement `catalog.ts`, `types.ts` and `progression.ts` to match the Interfaces above**

- [ ] **Step 6: Run them and confirm they pass**

Run: `pnpm test tests/unit/progression.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 7: Commit**

```bash
git add package.json pnpm-lock.yaml vitest.config.mts lib/domain tests/unit/setup.ts tests/unit/progression.test.ts
git commit -m "feat(domain): exercise catalog and progression rules"
```

---

### Task 2: Plate and chart maths

**Files:**
- Create: `lib/domain/plates.ts`, `lib/domain/chart.ts`, `tests/unit/plates.test.ts`, `tests/unit/chart.test.ts`

**Interfaces:**
- Consumes: `WorkoutRecord` and `MainLiftId` (Task 1)
- Produces (`plates.ts`):
  - `PLATES_KG = [20,15,10,5,2.5,1.25] as const`
  - `platesPerSide(totalKg: number): number[]`: greedy; empty when the weight is 20 kg or less; leftovers dropped.
  - `PLATE_STYLE: Record<number, { className: string; heightPct: number }>`: Tailwind bg classes `bg-blue-500`, `bg-yellow-400`, `bg-green-500`, `bg-orange-500`, `bg-red-500`, `bg-violet-500`. Heights strictly decrease: 100, 88, 76, 62, 50, 40.
- Produces (`chart.ts`):
  - `type RangeKey = '1m'|'3m'|'all'`
  - `interface LiftPoint { day: string; t: number /* local-midnight ms */; weightKg: number; setsDone: number; setsTotal: number; decision: Decision; drop: boolean }`
  - `liftSeries(history: WorkoutRecord[] /* any order */, liftId: MainLiftId): LiftPoint[]`: oldest first. `drop` is true when the weight is lower than the previous point's weight.
  - `filterRange(points: LiftPoint[], range: RangeKey, latestDay: string | undefined): LiftPoint[]`: keeps points with `day >= latestDay − 30/90 days`. `latestDay` is the newest workout day across **all** lifts.
  - `yAxis(values: number[]): { domain: [number, number]; ticks: number[] }`: the spec §8 algorithm. Span = max − min, with a minimum of 5. The step is the smallest of `[2.5,5,10,20,25,50,100]` that gives `ceil(span/step) <= 3`. The domain is `[floor(min/step)*step, ceil(max/step)*step]`. If max equals min, use `[min−step… min+step]` so there are at least 3 ticks.
  - `xDomain(points: LiftPoint[]): [number, number]`: a single point is stretched to `[t, t + 86_400_000]`.
  - `deltaKg(points: LiftPoint[]): number`: last minus first, 0 when empty.
  - `rangeCaption(range: RangeKey): 'past month'|'past 3 months'|'since start'`

- [ ] **Step 1: Write the failing tests**

```ts
// plates.test.ts
expect(platesPerSide(20)).toEqual([])
expect(platesPerSide(15)).toEqual([])
expect(platesPerSide(102.5)).toEqual([20,20,1.25])
expect(platesPerSide(47.5)).toEqual([10,2.5,1.25])
expect(platesPerSide(21)).toEqual([])            // 0.5 per side → leftover ignored
const h = PLATES_KG.map(kg => PLATE_STYLE[kg].heightPct)
expect(h.every((v, i) => i === 0 || v < h[i - 1])).toBe(true)

// chart.test.ts
test('liftSeries sorts oldest first and marks drops', () => {
  // squat days: 11-03 107.5, 11-05 110, 11-10 112.5, 11-24 100, 11-26 102.5 (passed newest first)
  const s = liftSeries(history, 'squat')
  expect(s.map(p => p.weightKg)).toEqual([107.5,110,112.5,100,102.5])
  expect(s.map(p => p.drop)).toEqual([false,false,false,true,false])
})
test('filterRange measures back from latest workout', () => {
  expect(filterRange(s, '1m', '2026-11-26').map(p => p.day)[0]).toBe('2026-11-03')  // >= 2026-10-27
  expect(filterRange(s, 'all', '2026-11-26')).toHaveLength(5)
  expect(filterRange([], '3m', undefined)).toEqual([])
})
test('yAxis picks round steps', () => {
  expect(yAxis([100, 112.5])).toEqual({ domain: [100, 115], ticks: [100,105,110,115] })
  expect(yAxis([20, 115])).toEqual({ domain: [0, 150], ticks: [0,50,100,150] })
  expect(yAxis([60, 60]).ticks.length).toBeGreaterThanOrEqual(3)
})
test('xDomain stretches a single point over one day', () => {
  expect(xDomain([p]) [1] - xDomain([p])[0]).toBe(86_400_000)
})
test('deltaKg and captions', () => {
  expect(deltaKg(s)).toBe(-5); expect(deltaKg([])).toBe(0)
  expect(rangeCaption('3m')).toBe('past 3 months')
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm test tests/unit/plates.test.ts tests/unit/chart.test.ts`
Expected: FAIL, because the modules aren't found.

- [ ] **Step 3: Implement `plates.ts` and `chart.ts`**

Parse `day` as a local date with `new Date(y, m-1, d)`, never `new Date('YYYY-MM-DD')` (that's UTC). Do day arithmetic on local dates as well.

- [ ] **Step 4: Run them and confirm they pass**

Run: `pnpm test`
Expected: PASS, all suites.

- [ ] **Step 5: Commit**

```bash
git add lib/domain/plates.ts lib/domain/chart.ts tests/unit/plates.test.ts tests/unit/chart.test.ts
git commit -m "feat(domain): plate breakdown and chart maths"
```

---

### Task 3: Draft model

**Files:**
- Create: `lib/domain/draft.ts`, `tests/unit/draft.test.ts`

**Interfaces:**
- Consumes: catalog, `Plan`, `clampWeight` and `defaultDecision` (Task 1)
- Produces the types:
  - `interface DraftLift { weightKg: number; done: boolean[] /* length = lift.sets */; decision: Decision | null /* user override */; edited: boolean }`
  - `interface Draft { version: 1; workoutId: string; type: WorkoutType; showAssistance: boolean; lifts: Record<MainLiftId, DraftLift>; assistance: Record<AssistanceId, boolean[]>; updatedAt: number /* epoch ms */ }`
  - `type DraftAction` is one of:
    - `{ kind: 'setType'; type: WorkoutType }`
    - `{ kind: 'setShowAssistance'; show: boolean }`
    - `{ kind: 'setWeight'; liftId: MainLiftId; weightKg: number }`
    - `{ kind: 'toggleSet'; exerciseId: ExerciseId; index: number }`
    - `{ kind: 'toggleAllSets'; liftId: MainLiftId }`
    - `{ kind: 'setDecision'; liftId: MainLiftId; decision: Decision }`
  - `interface SummaryItem { kind: 'lift'; liftId: MainLiftId; weightKg: number; setsDone: number; setsTotal: number; decision: Decision } | { kind: 'assistance'; exerciseId: AssistanceId; setsDone: number; setsTotal: number }`
  - `interface SaveExercise { exercise_id: ExerciseId; weight_kg: number | null; sets_done: number; sets_total: number; decision: Decision | null }`
  - `interface SavePayload { p_id: string; p_day: string; p_type: WorkoutType; p_exercises: SaveExercise[] }`. The keys match the RPC arguments in Task 4.
- Produces the functions:
  - `createDraft(plan: Plan, workoutId: string, now: number): Draft`: all sets not done, `showAssistance: false`.
  - `draftReducer(draft: Draft, action: DraftAction, now: number): Draft`: pure, and sets `updatedAt = now`.
    - `setWeight` clamps the weight and sets `edited: true`.
    - `toggleAllSets` clears every set if all are done, otherwise fills them all.
  - `isInProgress(draft: Draft): boolean`: true when any set (main or assistance) is done.
  - `differsFromPlan(draft: Draft, plan: Plan): boolean`: compares the type and the weights.
  - `visibleExercises(draft: Draft): { lifts: MainLift[]; assistance: Assistance[] }`: assistance is included only when `showAssistance` is on.
  - `summaryItems(draft: Draft): SummaryItem[]`: every visible lift, plus visible assistance with at least one set done. Each lift's decision is its override, otherwise `defaultDecision`.
  - `toSavePayload(draft: Draft, day: string): SavePayload`: built from `summaryItems`.
  - `parseDraft(raw: unknown): Draft | null`: validates the shape and `version === 1`, and returns null on anything else.
  - `resolveDraft(local: Draft | null, server: Draft | null, hasUnpushed: boolean): { draft: Draft | null; push: boolean }`
  - `toLocalDay(date: Date): string`

- [ ] **Step 1: Write the failing tests in `tests/unit/draft.test.ts`**

```ts
const plan = { type: 'workout_a', weights: { squat: 102.5, benchPress: 47.5, barbellRow: 52.5, overheadPress: 37.5, deadlift: 115 } }
const d0 = createDraft(plan, 'id-1', 1000)

test('createDraft', () => {
  expect(d0.lifts.squat).toEqual({ weightKg: 102.5, done: [false,false,false,false,false], decision: null, edited: false })
  expect(d0.lifts.deadlift.done).toHaveLength(1)
  expect(d0.assistance.pullup).toHaveLength(3)
  expect(isInProgress(d0)).toBe(false)
})
test('setWeight clamps and marks edited', () => {
  const d = draftReducer(d0, { kind: 'setWeight', liftId: 'squat', weightKg: 600 }, 2000)
  expect(d.lifts.squat).toMatchObject({ weightKg: 500, edited: true }); expect(d.updatedAt).toBe(2000)
  expect(differsFromPlan(d, plan)).toBe(true); expect(differsFromPlan(d0, plan)).toBe(false)
})
test('toggleAllSets fills then clears', () => {
  const full = draftReducer(d0, { kind: 'toggleAllSets', liftId: 'squat' }, 1)
  expect(full.lifts.squat.done.every(Boolean)).toBe(true)
  expect(draftReducer(full, { kind: 'toggleAllSets', liftId: 'squat' }, 2).lifts.squat.done.some(Boolean)).toBe(false)
})
test('summary defaults and overrides', () => {
  let d = draftReducer(d0, { kind: 'toggleAllSets', liftId: 'squat' }, 1)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'benchPress', index: 0 }, 2)
  expect(summaryItems(d).filter(i => i.kind==='lift').map(i => i.decision)).toEqual(['increase','keep','keep'])
  d = draftReducer(d, { kind: 'setDecision', liftId: 'squat', decision: 'reduce' }, 3)
  expect(summaryItems(d)[0]).toMatchObject({ liftId: 'squat', decision: 'reduce', setsDone: 5, setsTotal: 5 })
})
test('toSavePayload excludes hidden exercises', () => {        // Review Focus 4
  let d = draftReducer(d0, { kind: 'setShowAssistance', show: true }, 1)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'pullup', index: 0 }, 2)
  d = draftReducer(d, { kind: 'toggleSet', exerciseId: 'overheadPress', index: 0 }, 3) // not in A
  d = draftReducer(d, { kind: 'setShowAssistance', show: false }, 4)
  const p = toSavePayload(d, '2026-11-27')
  expect(p).toMatchObject({ p_id: 'id-1', p_day: '2026-11-27', p_type: 'workout_a' })
  expect(p.p_exercises.map(e => e.exercise_id)).toEqual(['squat','benchPress','barbellRow'])
  expect(p.p_exercises[0]).toEqual({ exercise_id: 'squat', weight_kg: 102.5, sets_done: 0, sets_total: 5, decision: 'keep' })
})
test('switching type keeps ticks', () => {
  let d = draftReducer(d0, { kind: 'toggleSet', exerciseId: 'squat', index: 2 }, 1)
  d = draftReducer(draftReducer(d, { kind: 'setType', type: 'workout_b' }, 2), { kind: 'setType', type: 'workout_a' }, 3)
  expect(d.lifts.squat.done[2]).toBe(true)
})
test('parseDraft rejects garbage', () => {                       // Review Focus 3
  expect(parseDraft(null)).toBeNull(); expect(parseDraft('x')).toBeNull()
  expect(parseDraft({ ...d0, version: 0 })).toBeNull()
  expect(parseDraft({ ...d0, lifts: {} })).toBeNull()
  expect(parseDraft(JSON.parse(JSON.stringify(d0)))).toEqual(d0)
})
test('resolveDraft: newer wins, unpushed local never loses', () => {  // Review Focus 3
  const older = { ...d0, updatedAt: 1 }, newer = { ...d0, updatedAt: 9 }
  expect(resolveDraft(older, newer, false)).toEqual({ draft: newer, push: false })
  expect(resolveDraft(older, newer, true)).toEqual({ draft: older, push: true })
  expect(resolveDraft(newer, older, false)).toEqual({ draft: newer, push: true })
  expect(resolveDraft(null, newer, false)).toEqual({ draft: newer, push: false })
  expect(resolveDraft(newer, null, true)).toEqual({ draft: newer, push: true })
  expect(resolveDraft(newer, null, false)).toEqual({ draft: null, push: false }) // server deleted it (saved/discarded elsewhere)
})
test('toLocalDay uses local calendar date', () => {               // Review Focus 1 (TZ=Pacific/Auckland)
  expect(toLocalDay(new Date(2026, 10, 27, 23, 30))).toBe('2026-11-27')
  expect(toLocalDay(new Date(2026, 10, 28, 0, 15))).toBe('2026-11-28')
})
```

The rule `resolveDraft(local, null, false)`: when there's no server row and nothing local is unpushed, the draft was saved or discarded on another device, so the local copy is dropped.

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm test tests/unit/draft.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `lib/domain/draft.ts` to match the Interfaces above**

- [ ] **Step 4: Run them and confirm they pass**

Run: `pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/domain/draft.ts tests/unit/draft.test.ts
git commit -m "feat(domain): draft model, summary and save payload"
```

---

### Task 4: Database schema, RPC and seed

**Files:**
- Create: `supabase/migrations/20261127000000_init.sql`, `lib/import/convex.ts`, `scripts/convert-convex.ts`, `tests/unit/convex.test.ts`, `supabase/seed.sql` (generated), `lib/database.types.ts` (generated), `supabase/tests/save_workout.sql`
- Modify: `supabase/config.jsonc`: set `auth.enable_signup` to `false`.

**Interfaces:**
- Consumes: the catalog (Task 1)
- Produces the SQL. All tables are in `public`, have RLS enabled, and are granted to `authenticated`.
  - `workouts`:
    - `id uuid primary key`
    - `user_id uuid not null default auth.uid() references auth.users on delete cascade`
    - `day date not null`
    - `workout_type text not null check (workout_type in ('workout_a','workout_b','workout_c'))`
    - `created_at timestamptz not null default now()`
    - index `(user_id, day desc, created_at desc)`
    - policies for select and insert where `user_id = auth.uid()`
  - `workout_exercises`:
    - `workout_id uuid references workouts on delete cascade`
    - `exercise_id text check (in the 9 catalog ids)`
    - `weight_kg numeric(5,2) null check (weight_kg between 0 and 500)`
    - `sets_done smallint not null check (sets_done >= 0)`
    - `sets_total smallint not null check (sets_total > 0)`
    - `decision text null check (decision in ('increase','keep','reduce'))`
    - `primary key (workout_id, exercise_id)`
    - a check that `sets_done <= sets_total`
    - policies for select and insert through `exists (select 1 from workouts w where w.id = workout_id and w.user_id = auth.uid())`
  - `drafts`:
    - `user_id uuid primary key default auth.uid() references auth.users on delete cascade`
    - `data jsonb not null`
    - `updated_at timestamptz not null default now()`
    - policies for select, insert, update and delete where `user_id = auth.uid()`
  - `save_workout(p_id uuid, p_day date, p_type text, p_exercises jsonb) returns uuid`:
    - `language plpgsql security invoker`
    - Inserts the workout with `on conflict (id) do nothing`. Only if a row was inserted, it inserts the exercises with `jsonb_to_recordset`.
    - Always deletes the caller's `drafts` row and returns `p_id`.
    - `grant execute ... to authenticated`
- Produces (`lib/import/convex.ts`):
  - `interface ConvexWorkout { _id: string; _creationTime: number; day: string; workoutType: WorkoutType; [k: string]: unknown }`
  - `convexToSeedSql(rows: ConvexWorkout[], opts: { userId: string; createLocalUser?: { email: string; password: string } }): string`
    - Each workout id is a UUID derived deterministically from `_id`, using a v5-style hash via `node:crypto` `createHash('sha1')` formatted as a UUID. Re-running gives the same ids.
    - Main lift `<id>` → `sets_done`, `<id>_wgt` → `weight_kg`, `<id>_status` → `decision` (a missing status becomes `'keep'`).
    - An assistance `<id>` gives a row with a null weight and a null decision.
    - `sets_total` comes from the catalog, and `created_at` from `to_timestamp(_creationTime/1000)`.
    - With `createLocalUser`, it emits the `auth.users` and `auth.identities` inserts (password via `extensions.crypt(..., extensions.gen_salt('bf'))`, `email_confirmed_at = now()`, `aud`/`role = 'authenticated'`). Without it, it emits only the workout inserts.
- Produces the CLI:
  - `pnpm db:seed` reads `supabase/data/workouts.jsonl` and writes `supabase/seed.sql`. It uses the fixed local user id `00000000-0000-4000-8000-000000000001` and `me@example.com` / `password`.
  - `pnpm db:seed --user-id <uuid> --out <file>` writes production import SQL, with no user creation.

- [ ] **Step 1: Write the failing converter test in `tests/unit/convex.test.ts`**

```ts
const rows = readJsonl('supabase/data/workouts.jsonl')
test('converts the real export', () => {
  const sql = convexToSeedSql(rows, { userId: 'u' })
  expect(sql.match(/insert into public\.workouts/gi)?.length).toBeGreaterThan(0)
  expect(countValueTuples(sql, 'workouts')).toBe(64)
  expect(countValueTuples(sql, 'workout_exercises')).toBe(267)   // 192 main + 75 assistance
  expect(sql).not.toMatch(/auth\.users/)
})
test('maps one row exactly', () => {
  const one = [{ _id: 'k1', _creationTime: 1793082191198, day: '2026-11-26', workoutType: 'workout_b',
    squat: 4, squat_wgt: 102.5, squat_status: 'keep', deadlift: 0, deadlift_wgt: 115, planks: 2 }]
  const sql = convexToSeedSql(one, { userId: 'u' })
  expect(sql).toContain("'squat', 102.5, 4, 5, 'keep'")
  expect(sql).toContain("'deadlift', 115, 0, 1, 'keep'")       // missing status → keep, 0 sets kept
  expect(sql).toContain("'planks', null, 2, 3, null")
  expect(convexToSeedSql(one, { userId: 'u' })).toBe(sql)       // deterministic ids
})
test('local user block only when asked', () => {
  expect(convexToSeedSql([], { userId: 'u', createLocalUser: { email: 'me@example.com', password: 'password' } })).toMatch(/insert into auth\.users/i)
})
```
`readJsonl` and `countValueTuples` are small test helpers in the same file. `countValueTuples` counts the `(...)` tuples in the `values` list after `insert into public.<table>`.

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm test tests/unit/convex.test.ts`
Expected: FAIL, because the module isn't found.

- [ ] **Step 3: Implement `lib/import/convex.ts` and `scripts/convert-convex.ts`**

- [ ] **Step 4: Run it and confirm it passes**

Run: `pnpm test tests/unit/convex.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the migration and the SQL check `supabase/tests/save_workout.sql`**

The check script runs as the seeded user:
```sql
begin;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
insert into drafts(data) values ('{}');
select save_workout('11111111-1111-4111-8111-111111111111', '2026-11-27', 'workout_a',
  '[{"exercise_id":"squat","weight_kg":105,"sets_done":5,"sets_total":5,"decision":"increase"}]');
select save_workout('11111111-1111-4111-8111-111111111111', '2026-11-27', 'workout_a',
  '[{"exercise_id":"squat","weight_kg":105,"sets_done":5,"sets_total":5,"decision":"increase"}]');
select count(*) as workouts_with_id from workouts where id = '11111111-1111-4111-8111-111111111111';
select count(*) as total from workouts;
select count(*) as drafts from drafts;
rollback;
```

- [ ] **Step 6: Generate the seed, reset the database and run the check**

```bash
pnpm db:seed
pnpm supabase start
pnpm supabase db reset
docker exec -i supabase_db_stronglifts-next-supabase psql -U postgres -f - < supabase/tests/save_workout.sql
```
Expected: `workouts_with_id = 1`, `total = 65`, `drafts = 0`, and no errors. The second call must not raise a duplicate-key error. Then check `pnpm supabase db lint` reports no errors. Check with `select count(*) from workout_exercises` (as postgres) that it returns 267.

- [ ] **Step 7: Generate the types**

Run: `pnpm db:types`
Expected: `lib/database.types.ts` contains `workouts`, `workout_exercises`, `drafts` and `save_workout`.

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations supabase/seed.sql supabase/tests supabase/config.jsonc lib/import scripts tests/unit/convex.test.ts lib/database.types.ts
git commit -m "feat(db): schema, RLS, idempotent save_workout RPC and Convex seed"
```

---

### Task 5: Data access layer

**Files:**
- Create: `lib/data/mappers.ts`, `lib/data/queries.ts`, `lib/data/mutations.ts`, `tests/unit/mappers.test.ts`

**Interfaces:**
- Consumes: `Database` from `lib/database.types.ts`, plus `WorkoutRecord`, `Draft`, `parseDraft` and `SavePayload` (Tasks 1, 3 and 4). It also uses `createClient` from `lib/supabase/server.ts` and `lib/supabase/client.ts` (both exist).
- Produces:
  - `type WorkoutRow = Database['public']['Tables']['workouts']['Row'] & { workout_exercises: Database['public']['Tables']['workout_exercises']['Row'][] }`
  - `toWorkoutRecord(row: WorkoutRow): WorkoutRecord`: lifts and assistance are in catalog order. `weight_kg` goes through `Number()`, and a null decision on a lift becomes `'keep'`.
  - `toDraft(row: { data: unknown } | null): Draft | null`: uses `parseDraft`.
  - In `queries.ts`, which starts with `import 'server-only'`:
    - `getHistory(): Promise<WorkoutRecord[]>`: every workout of the user, newest first (`day desc, created_at desc`), selected as `*, workout_exercises(*)`.
    - `getServerDraft(): Promise<Draft | null>`
  - In `mutations.ts`, for the browser client:
    - `pushDraft(draft: Draft): Promise<void>`: an upsert on `drafts`, setting `data` and `updated_at`.
    - `deleteDraft(): Promise<void>`
    - `saveWorkout(payload: SavePayload): Promise<void>`: `supabase.rpc('save_workout', payload)`.
    - All three throw on `error`.

- [ ] **Step 1: Write the failing mapper tests**

```ts
test('toWorkoutRecord orders by catalog and coerces numerics', () => {
  const rec = toWorkoutRecord({ id: 'w', user_id: 'u', day: '2026-11-26', workout_type: 'workout_b', created_at: 't',
    workout_exercises: [
      { workout_id: 'w', exercise_id: 'planks', weight_kg: null, sets_done: 2, sets_total: 3, decision: null },
      { workout_id: 'w', exercise_id: 'deadlift', weight_kg: '115.00' as unknown as number, sets_done: 0, sets_total: 1, decision: 'keep' },
      { workout_id: 'w', exercise_id: 'squat', weight_kg: 102.5, sets_done: 4, sets_total: 5, decision: 'keep' } ] })
  expect(rec.lifts.map(l => l.liftId)).toEqual(['squat','deadlift'])
  expect(rec.lifts[1].weightKg).toBe(115)
  expect(rec.assistance).toEqual([{ exerciseId: 'planks', setsDone: 2, setsTotal: 3 }])
})
test('toDraft returns null for missing or invalid data', () => {
  expect(toDraft(null)).toBeNull(); expect(toDraft({ data: { nope: 1 } })).toBeNull()
})
```

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm test tests/unit/mappers.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `mappers.ts`, `queries.ts` and `mutations.ts`**

Install the guard first: `pnpm add server-only`.

- [ ] **Step 4: Run all checks**

Run: `pnpm test && pnpm exec tsc --noEmit`
Expected: PASS and 0 type errors.

- [ ] **Step 5: Commit**

```bash
git add lib/data tests/unit/mappers.test.ts package.json pnpm-lock.yaml
git commit -m "feat(data): row mappers, server queries, client mutations"
```

---

### Task 6: App shell, auth and Playwright harness

**Files:**
- Create: `app/login/page.tsx`, `components/auth/login-form.tsx`, `app/(app)/layout.tsx`, `components/app-header.tsx`, `app/manifest.ts`, `app/robots.ts`, `components/decision.ts`, `playwright.config.ts`, `tests/e2e/global-setup.ts`, `tests/e2e/helpers.ts`, `tests/e2e/auth.spec.ts`
- Modify: `app/layout.tsx`, `lib/supabase/proxy.ts`
- Delete: `app/page.tsx`

**Interfaces:**
- Consumes: the Supabase clients and `getServerDraft` (Task 5), `WORKOUT_TYPE_LABEL`, `isInProgress`
- Produces:
  - `components/decision.ts`:
    - `DECISION_LABEL: Record<Decision,string>`
    - `DECISION_TEXT_CLASS: Record<Decision,string>` (`text-primary`, `text-amber-400`, `text-red-500`)
    - `DECISION_PILL_CLASS: Record<Decision,string>`
  - `AppHeader({ draftPromise }: { draftPromise: Promise<Draft|null> })` renders inside Suspense:
    - The logo (lucide `Dumbbell` + "Stronglifts", links to `/`).
    - A "Progress" link.
    - The primary button: "Continue" when `isInProgress`, otherwise "Start workout", linking to `/workout`.
    - A `LogOut` icon button that calls `supabase.auth.signOut()`, then `router.replace('/login')`.
  - `tests/e2e/helpers.ts`, which loads `.env.local` with `process.loadEnvFile`:
    - `resetDb(): void` runs `execSync('pnpm supabase db reset')`. `global-setup.ts` calls it too.
    - `resetDraft(page: Page): Promise<void>` signs in as `me@example.com` with a Node supabase-js client, deletes that user's `drafts` row, and runs `page.evaluate(() => localStorage.clear())`.
    - `signIn(page: Page): Promise<void>` goes to `/login`, calls `resetDraft`, fills the credentials, and waits for `/`. Every test therefore starts with no draft.

- [ ] **Step 1: Add the shadcn components**

Run: `pnpm dlx shadcn@latest add card dialog table toggle toggle-group input field separator spinner sonner skeleton chart label`
Expected: the files appear in `components/ui/`, and `recharts` and `sonner` are added to `package.json`.

- [ ] **Step 2: Write the failing e2e test `tests/e2e/auth.spec.ts`, plus the Playwright config**

In `playwright.config.ts`:
- `testDir: 'tests/e2e'`
- `workers: 1`, `fullyParallel: false`
- `globalSetup: './tests/e2e/global-setup.ts'`, which runs `pnpm supabase db reset` via `execSync`
- `use.baseURL: 'http://localhost:3000'`
- `webServer: { command: 'pnpm dev', url: 'http://localhost:3000/login', reuseExistingServer: true }`
- the project `Mobile Chrome` (`devices['Pixel 7']`) and the project `Desktop Chrome`

```ts
test('redirects to login, signs in, signs out', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByPlaceholder('email').fill('me@example.com')
  await page.getByPlaceholder('password').fill('wrong')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByPlaceholder('password').fill('password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Start workout' })).toBeVisible()
  await page.goto('/login'); await expect(page).toHaveURL('/')   // signed-in user bounced from /login
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login$/)
})
test('robots and manifest', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /')
  expect((await (await request.get('/manifest.webmanifest')).json())).toMatchObject({ name: 'Stronglifts', display: 'standalone' })
})
```
`.env.local` must hold the local `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from `pnpm supabase status`. Check this before running.

- [ ] **Step 3: Run it and confirm it fails**

Run: `pnpm test:e2e tests/e2e/auth.spec.ts`
Expected: FAIL (no login form, or the create-next-app page).

- [ ] **Step 4: Implement**

- **`app/layout.tsx`:**
  - `<html lang="en" className="dark ...">`
  - metadata title "Stronglifts", `robots: { index: false }`
  - `<Toaster />` from `components/ui/sonner`
  - one font (Inter as `--font-sans`; drop Geist Sans)
- **`app/login/page.tsx` and `LoginForm`:** a client component.
  - Email and password fields with the placeholders "email" and "password".
  - The **Sign in** button is disabled while signing in and shows a Spinner and "Signing in…".
  - A failed sign-in renders `<p role="alert">` with the Supabase error message.
  - On success: `router.replace('/')` then `router.refresh()`.
- **`lib/supabase/proxy.ts`:** a signed-in user on `/login` is redirected to `/`. The existing redirect to `/login` stays.
- **`app/(app)/layout.tsx`:** creates `getServerDraft()` inside a `<Suspense fallback={<HeaderSkeleton/>}>` and renders `AppHeader`. `{children}` goes in `<main className="mx-auto w-full max-w-6xl px-4 py-6">`.
- **Placeholder pages:** add `app/(app)/page.tsx` showing "Progress" and `app/(app)/workout/page.tsx` showing "Workout" for now. Delete `app/page.tsx`.
- **`app/manifest.ts`:** name and short_name "Stronglifts", `display: 'standalone'`, a dark `background_color`, and the lime `theme_color`.
- **`app/robots.ts`:** disallows `/`.

- [ ] **Step 5: Run the checks and confirm they pass**

Run: `pnpm test:e2e tests/e2e/auth.spec.ts && pnpm build`
Expected: PASS in both projects. The build has no "uncached data accessed outside of `<Suspense>`" error.

- [ ] **Step 6: Commit**

```bash
git add -A app components lib/supabase/proxy.ts playwright.config.ts tests/e2e package.json pnpm-lock.yaml
git commit -m "feat(app): dark shell, login, sign-out, manifest, e2e harness"
```

---

### Task 7: Plate bar and Adjust Weight dialog

**Files:**
- Create: `components/weight/plate-bar.tsx`, `components/weight/adjust-weight-dialog.tsx`, `tests/unit/adjust-weight-dialog.test.tsx`

**Interfaces:**
- Consumes: `platesPerSide`, `PLATE_STYLE` and `clampWeight`, plus `WEIGHT_STEPS`
- Produces:
  - `PlateBar({ weightKg }: { weightKg: number })` draws, from the centre outwards, the shaft, the collar, then one `<div data-plate={kg}>` per plate showing its number. It has `aria-label="{n} plates per side"`.
  - `AdjustWeightDialog({ liftName, weightKg, onChange, trigger }: { liftName: string; weightKg: number; onChange: (kg: number) => void; trigger: React.ReactElement })`
    - The title is "Adjust weight". The text reads "Adjust the weight for **{liftName}**."
    - The buttons are labelled "−5", "−2.5", "+2.5" and "+5", with the current value "{w} kg" in the middle.
    - Every click calls `onChange(clampWeight(w + step))` straight away. **Done** closes the dialog.

- [ ] **Step 1: Write the failing component test**

```tsx
test('steps, clamps and shows plates', async () => {
  const onChange = vi.fn()
  const { rerender } = render(<AdjustWeightDialog liftName="Squat" weightKg={102.5} onChange={onChange} trigger={<button>open</button>} />)
  await userEvent.click(screen.getByText('open'))
  expect(screen.getByText(/Adjust the weight for/)).toHaveTextContent('Squat')
  expect(document.querySelectorAll('[data-plate]')).toHaveLength(3)          // 20,20,1.25
  await userEvent.click(screen.getByRole('button', { name: '+2.5' }))
  expect(onChange).toHaveBeenLastCalledWith(105)
  rerender(<AdjustWeightDialog liftName="Squat" weightKg={2.5} onChange={onChange} trigger={<button>open</button>} />)
  await userEvent.click(screen.getByRole('button', { name: '−5' }))
  expect(onChange).toHaveBeenLastCalledWith(0)
  rerender(<AdjustWeightDialog liftName="Squat" weightKg={20} onChange={onChange} trigger={<button>open</button>} />)
  expect(document.querySelectorAll('[data-plate]')).toHaveLength(0)
})
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm test tests/unit/adjust-weight-dialog.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement both components with the shadcn Dialog (Base UI) and Button**

The heights come from `PLATE_STYLE.heightPct`.

- [ ] **Step 4: Run it and confirm it passes**

Run: `pnpm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/weight tests/unit/adjust-weight-dialog.test.tsx
git commit -m "feat(ui): plate bar and adjust weight dialog"
```

---

### Task 8: Draft sync hook and the Progress top row (Next and Last session)

**Files:**
- Create: `lib/draft/use-draft-sync.ts`, `components/progress/progress-view.tsx`, `components/progress/next-workout-card.tsx`, `components/progress/last-session-card.tsx`, `components/progress/empty-state.tsx`, `tests/unit/progress-empty.test.tsx`, `tests/e2e/progress.spec.ts`
- Modify: `app/(app)/page.tsx`

**Interfaces:**
- Consumes:
  - `getHistory` and `getServerDraft` (Task 5)
  - `pushDraft` and `deleteDraft` (Task 5)
  - from Task 3: `createDraft`, `draftReducer`, `parseDraft`, `resolveDraft`, `differsFromPlan` and `isInProgress`
  - `computePlan` (Task 1), and `AdjustWeightDialog` (Task 7)
- Produces:
  - `useDraftSync({ serverDraft, plan }: { serverDraft: Draft | null; plan: Plan }): { draft: Draft; persisted: boolean; dispatch: (a: DraftAction) => void; discard: () => Promise<void>; clearAfterSave: () => void; syncState: 'synced' | 'pending' | 'error' }`
    - **On mount:**
      - Read localStorage `stronglifts:draft:v1` through `parseDraft`. Bad JSON counts as null.
      - Read the `stronglifts:draft:unpushed` flag.
      - Call `resolveDraft(local, serverDraft, unpushed)`.
    - **When there's no draft:** expose `createDraft(plan, crypto.randomUUID(), Date.now())` with `persisted: false`. Write nothing until the first `dispatch`.
    - **`dispatch`:**
      - Applies `draftReducer(…, Date.now())`.
      - Writes localStorage at once and sets the unpushed flag.
      - Debounces `pushDraft` by 800 ms. On success it clears the flag. On failure it sets `syncState='error'` and retries with backoff (2 s, 5 s, 15 s, then every 30 s).
      - Flushes on `pagehide` and on `visibilitychange` to hidden, and retries on `online`.
    - **On `focus` / `visibilitychange` to visible:** re-fetch the server draft through the browser client and run `resolveDraft` again.
    - **`discard()`:** clears localStorage and calls `deleteDraft()`.
    - **`clearAfterSave()`:** clears localStorage only, because the RPC already deleted the server row.
  - `ProgressView({ history, serverDraft }: { history: WorkoutRecord[]; serverDraft: Draft | null })`: a client component that lays out the top row, `LiftCharts` (Task 9) and `HistoryTable` (Task 10). In this task it renders only the top row.
  - `NextWorkoutCard({ plan, sync }: { plan: Plan; sync: ReturnType<typeof useDraftSync> })`:
    - The heading is "Next · {WORKOUT_TYPE_LABEL[draft.type]}".
    - Each lift in `liftsFor(draft.type)` gets a row that is an `AdjustWeightDialog` trigger. The button's accessible name is "{Lift name} {w} kg".
    - The primary link is `/workout`, labelled "Start {label}" or "Continue". While in progress it also shows a "Workout in progress" badge.
    - The "Reset to plan" button appears when `persisted && !isInProgress && differsFromPlan`, and calls `discard()`.
  - `LastSessionCard({ workout }: { workout: WorkoutRecord })`:
    - The heading is "Last session · {Ddd, Mmm D} · {label}".
    - Each lift row shows the name, the weight in `DECISION_TEXT_CLASS`, "{done}/{total} sets" and a decision pill.
    - Assistance goes on one muted line, joined with " · ".
  - `EmptyState()`: a welcome card with a "Start Workout A" link to `/workout`.

- [ ] **Step 1: Write the failing tests**

```tsx
// tests/unit/progress-empty.test.tsx  (Review Focus 5)
test('empty history shows welcome and 20 kg plan', () => {
  render(<ProgressView history={[]} serverDraft={null} />)   // with vi.mock('@/lib/data/mutations') and vi.mock('@/lib/supabase/client') at the top of the file
  expect(screen.getByRole('link', { name: 'Start Workout A' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Squat 20 kg' })).toBeVisible()
})
```
```ts
// tests/e2e/progress.spec.ts
test('next card shows plan from history', async ({ page }) => {
  await signIn(page)
  const next = page.getByRole('region', { name: /Next/ })
  await expect(next).toContainText('Workout A')
  for (const [n, w] of [['Squat','102.5'],['Bench Press','47.5'],['Barbell Row','52.5']])
    await expect(next.getByRole('button', { name: `${n} ${w} kg` })).toBeVisible()
  const last = page.getByRole('region', { name: /Last session/ })
  await expect(last).toContainText('Workout B'); await expect(last).toContainText('4/5 sets'); await expect(last).toContainText('0/1 sets')
})
test('adjusted weight survives reload and reset to plan', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Bench Press 47.5 kg' }).click()
  await page.getByRole('button', { name: '+2.5' }).click(); await page.getByRole('button', { name: 'Done' }).click()
  await page.waitForTimeout(1200)                                  // > debounce
  await page.evaluate(() => localStorage.clear())                 // prove it came from the server
  await page.reload()
  await expect(page.getByRole('button', { name: 'Bench Press 50 kg' })).toBeVisible()
  await page.getByRole('button', { name: 'Reset to plan' }).click()
  await expect(page.getByRole('button', { name: 'Bench Press 47.5 kg' })).toBeVisible()
})
```
The cards are `<section aria-labelledby>`, which is what makes `getByRole('region')` work.

- [ ] **Step 2: Run them and confirm they fail**

Run: `pnpm test tests/unit/progress-empty.test.tsx && pnpm test:e2e tests/e2e/progress.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the hook and the components**

`app/(app)/page.tsx`:
- Renders a `<Suspense fallback={<ProgressSkeleton/>}>`.
- An async child inside it awaits `Promise.all([getHistory(), getServerDraft()])` and renders `ProgressView`.

The layout:
- Top row: `grid gap-4 md:grid-cols-2`.
- On a phone, Next comes first in the DOM order, so it stacks first.
- When history is empty, render `EmptyState` above the Next card.

- [ ] **Step 4: Run the checks and confirm they pass**

Run: `pnpm test && pnpm test:e2e tests/e2e/progress.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/draft components/progress app/\(app\)/page.tsx tests
git commit -m "feat(progress): draft sync hook, next workout and last session cards"
```

---

### Task 9: Lift charts

**Files:**
- Create: `components/progress/lift-charts.tsx`, `components/progress/lift-chart-card.tsx`, `tests/e2e/charts.spec.ts`
- Modify: `components/progress/progress-view.tsx`

**Interfaces:**
- Consumes: from Task 2, `liftSeries`, `filterRange`, `yAxis`, `xDomain`, `deltaKg` and `rangeCaption`; the `plan.weights` of the draft or plan (Task 8); and the shadcn `ChartContainer` with Recharts `AreaChart`
- Produces:
  - `LiftCharts({ history, nextWeights }: { history: WorkoutRecord[]; nextWeights: Record<MainLiftId, number> })`:
    - A `ToggleGroup` with **1M / 3M / All**. The default is `3m`, and the choice isn't persisted.
    - The grid is `grid-cols-1 sm:grid-cols-2 lg:grid-cols-5`, with one card per lift that has at least one point in the range.
    - When no lift has a point, it shows "No data in this range".
    - A legend reads "▼ Weight drop".
  - `LiftChartCard({ lift, points, range, nextKg }: { lift: MainLift; points: LiftPoint[]; range: RangeKey; nextKg: number })`:
    - The figure has `role="img"` and `aria-label="{Lift}: {first} kg to {current} kg"`.
    - It shows the current weight (large, `text-primary`) and "{+/−delta}kg {caption}", where a positive delta gets a leading "+".
    - It shows "next {nextKg}kg".
    - The chart is 130 px tall:
      - `type="stepAfter"` with a gradient fill, using `yAxis` ticks and domain, and an x-axis on real `t` with only the first and last ticks.
      - A dot on the last point, faint horizontal grid lines, and a dashed cursor.
      - The tooltip reads "{Ddd, Mmm D}" and "{w}kg · {done}/{total} sets".
    - Every point with `drop` gets a red ▼ (`data-drop`) just above the previous point's weight.

- [ ] **Step 1: Write the failing e2e test**

```ts
test('charts per lift, range switch, drop markers', async ({ page }) => {
  await signIn(page)
  await expect(page.getByRole('img', { name: /^Squat: .* kg to 102.5 kg$/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /kg to/ })).toHaveCount(5)
  await expect(page.getByText('past 3 months').first()).toBeVisible()
  await expect(page.getByRole('img', { name: /^Deadlift/ })).toContainText('next 115kg')
  await page.getByRole('radio', { name: 'All' }).click()           // ToggleGroup items expose radio/button role; use the role Base UI renders
  await expect(page.getByRole('img', { name: /^Squat: 20 kg to 102.5 kg$/ })).toBeVisible()
  await expect(page.locator('[data-drop]').first()).toBeAttached()
})
```
Before writing the selector, check which role the base-vega `ToggleGroup` renders (`radio` or `button` with `aria-pressed`) in `components/ui/toggle-group.tsx`, and use that role.

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm test:e2e tests/e2e/charts.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the charts and wire them into `ProgressView`**

`latestDay = history[0]?.day`. `nextWeights` comes from `sync.draft.lifts[*].weightKg`, so it always matches the Next card.

- [ ] **Step 4: Run it and confirm it passes**

Run: `pnpm test:e2e tests/e2e/charts.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/progress tests/e2e/charts.spec.ts
git commit -m "feat(progress): per-lift step charts with range and drop markers"
```

---

### Task 10: History table and session dialog

**Files:**
- Create: `components/progress/history-table.tsx`, `components/progress/session-dialog.tsx`, `tests/e2e/history.spec.ts`
- Modify: `components/progress/progress-view.tsx`

**Interfaces:**
- Consumes: `WorkoutRecord[]` (already loaded in full), `MAIN_LIFTS`, `DECISION_TEXT_CLASS` and `DECISION_LABEL`
- Produces:
  - `HistoryTable({ history }: { history: WorkoutRecord[] })`:
    - Columns: Date | Type | SQ | BP | BR | OP | DL | Acc.
    - The Date cell is a ghost button showing "Mmm D".
    - Each lift cell shows the weight in its decision colour, or "–".
    - Acc shows a green "+" if any assistance was done, otherwise "–".
    - It shows 20 rows. **Load more** reveals 20 more from the history already in memory, so there's no fetch, and it's hidden once every row is shown.
  - `SessionDialog({ workout, open, onOpenChange })`:
    - The title is "Workout summary", and the description is the long date ("Thursday, November 26, 2026").
    - Each lift line reads "{w} kg · {done}/{total} sets" with its decision label.
    - Below a Separator, each assistance line reads "{name} {done}/{total} sets".

- [ ] **Step 1: Write the failing e2e test**

```ts
test('history paginates and opens a session', async ({ page }) => {
  await signIn(page)
  const table = page.getByRole('table')
  await expect(table.getByRole('row')).toHaveCount(21)              // header + 20
  await page.getByRole('button', { name: 'Load more' }).click()
  await expect(table.getByRole('row')).toHaveCount(41)
  await page.getByRole('button', { name: 'Load more' }).click(); await page.getByRole('button', { name: 'Load more' }).click()
  await expect(table.getByRole('row')).toHaveCount(65)
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0)
  await table.getByRole('button', { name: 'Nov 26' }).click()
  const dlg = page.getByRole('dialog')
  await expect(dlg).toContainText('Thursday, November 26, 2026')
  await expect(dlg).toContainText('102.5 kg · 4/5 sets'); await expect(dlg).not.toContainText('reps')
})
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm test:e2e tests/e2e/history.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the table and dialog, and wire them below the charts**

On a phone, the table is wrapped in `overflow-x-auto` *inside its card*, so the page itself never scrolls sideways.

- [ ] **Step 4: Run it and confirm it passes**

Run: `pnpm test:e2e tests/e2e/history.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/progress tests/e2e/history.spec.ts
git commit -m "feat(progress): history table with load more and session dialog"
```

---

### Task 11: Workout screen

**Files:**
- Create: `components/workout/workout-screen.tsx`, `components/workout/main-lift-row.tsx`, `components/workout/assistance-row.tsx`, `tests/e2e/workout.spec.ts`
- Modify: `app/(app)/workout/page.tsx`

**Interfaces:**
- Consumes: `useDraftSync` (Task 8), `visibleExercises` (Task 3), `AdjustWeightDialog` (Task 7), `computePlan`, `getHistory` and `getServerDraft`
- Produces:
  - `WorkoutScreen({ plan, serverDraft }: { plan: Plan; serverDraft: Draft | null })`, a client component in a `max-w-lg mx-auto` column:
    - The header reads "{Mmm D} Training", with the date in `text-primary`. It's rendered after mount, with "Today" as the fallback before that.
    - A `ToggleGroup` that always has exactly one of "Workout A", "Workout B" or "Custom" selected (clicking the selected one does nothing). Then a separator and a `Toggle` labelled "Assistance".
    - Rows for `visibleExercises(draft)`.
    - A small sync dot whose `aria-label` is "Not synced" when `syncState !== 'synced'`.
    - At the bottom, a full-width **Finish** button (opens the dialog in Task 12) and a "Discard workout" ghost button.
      - Discard asks first, in a dialog: "Discard this workout?" with the buttons **Discard** and **Keep**.
      - On confirm it calls `discard()` and then `router.push('/')`.
  - `MainLiftRow({ lift, state, onAction })`:
    - First line: the weight button (an `AdjustWeightDialog` trigger named "Adjust {name}"), then "**{w}**kg", the name, and an ⓘ link (`target="_blank"`, `aria-label="{name} technique"`).
    - Second line: `lift.sets` toggles labelled "5", named "{name} set {i+1}", each at least 44 px.
    - Then the master toggle "{sets}×5", named "{name} all sets", which is pressed when every set is done.
  - `AssistanceRow({ exercise, done, onToggle })`: the name, the ⓘ link, and 3 toggles labelled "8".

- [ ] **Step 1: Write the failing e2e test**

```ts
test('planned weights carry over; ticks survive reload; type switch keeps ticks', async ({ page }) => {
  await signIn(page)
  await page.getByRole('link', { name: 'Start Workout A' }).click()
  await expect(page).toHaveURL('/workout')
  await expect(page.getByRole('button', { name: 'Adjust Squat' })).toBeVisible()
  await expect(page.getByText('102.5', { exact: false }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Squat all sets' }).click()
  await page.getByRole('button', { name: 'Bench Press set 1' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Squat set 5' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('radio', { name: 'Workout B' }).click()      // use the role confirmed in Task 9
  await expect(page.getByRole('button', { name: 'Adjust Deadlift' })).toBeVisible()
  await page.getByRole('radio', { name: 'Workout A' }).click()
  await expect(page.getByRole('button', { name: 'Bench Press set 1' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Continue' }).first()).toBeVisible()
  await expect(page.getByText('Workout in progress')).toBeVisible()
})
test('discard returns to plan', async ({ page }) => {
  await signIn(page); await page.goto('/workout')
  await page.getByRole('button', { name: 'Squat set 1' }).click()
  await page.getByRole('button', { name: 'Discard workout' }).click()
  await page.getByRole('button', { name: 'Discard' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Start Workout A' })).toBeVisible()
})
```
`signIn` resets the draft (Task 6), so the in-progress draft left by the first test doesn't leak into the next one.

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm test:e2e tests/e2e/workout.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement the screen, the rows and the page**

The page is a Suspense boundary. Inside it, `getHistory()` and `getServerDraft()` run, followed by `computePlan` and `<WorkoutScreen/>`.

- [ ] **Step 4: Run it and confirm it passes**

Run: `pnpm test:e2e tests/e2e/workout.spec.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/workout app/\(app\)/workout tests/e2e
git commit -m "feat(workout): phone-first workout screen with synced draft"
```

---

### Task 12: Summary dialog and save

**Files:**
- Create: `components/workout/summary-dialog.tsx`, `tests/e2e/save.spec.ts`
- Modify: `components/workout/workout-screen.tsx`

**Interfaces:**
- Consumes: `summaryItems`, `toSavePayload` and `toLocalDay` (Task 3), `saveWorkout` (Task 5), and `clearAfterSave` (Task 8)
- Produces: `SummaryDialog({ draft, dispatch, onSaved }: { draft: Draft; dispatch: (a: DraftAction) => void; onSaved: () => void })`
  - The title is "Training summary". The text reads "Review your completed exercises and sets for today's training."
  - Each lift item shows "{name}", "**{w}**kg × {done}/{total} sets", and a single-select **Decrease | Same | Increase** group named "{name} decision".
    - The selected value is the item's decision. Choosing an option dispatches `setDecision`.
    - Decrease is red when it's selected.
  - Each assistance item shows "{name} {done}/{total} sets".
  - The footer has **Continue workout** (closes the dialog) and **Save** (`CloudUpload` icon).
    - While saving, Save is disabled and shows a Spinner and "Saving…".
    - It calls `saveWorkout(toSavePayload(draft, toLocalDay(new Date())))`.
    - On success: the toast "Workout saved", `clearAfterSave()`, `router.push('/')` and `router.refresh()`.
    - On failure: the toast "Couldn't save — try again", `console.error`, the dialog stays open, and the state stays as it was.

- [ ] **Step 1: Write the failing e2e test**

```ts
test('save full workout updates progress', async ({ page }) => {
  await signIn(page)
  await page.getByRole('button', { name: 'Bench Press 47.5 kg' }).click()
  await page.getByRole('button', { name: '+2.5' }).click(); await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('link', { name: 'Start Workout A' }).click()
  for (const n of ['Squat','Bench Press']) await page.getByRole('button', { name: `${n} all sets` }).click()
  await page.getByRole('button', { name: 'Finish' }).click()
  const dlg = page.getByRole('dialog')
  await expect(dlg.getByRole('group', { name: 'Squat decision' }).getByRole('radio', { name: 'Increase' })).toBeChecked()
  await expect(dlg.getByRole('group', { name: 'Barbell Row decision' }).getByRole('radio', { name: 'Same' })).toBeChecked()
  await expect(dlg).toContainText('50kg × 5/5 sets')
  await dlg.getByRole('button', { name: 'Save' }).dblclick()       // Review Focus 2
  await expect(page.getByText('Workout saved')).toBeVisible()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(21)
  const more = page.getByRole('button', { name: 'Load more' })
  while (await more.count()) await more.click()
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(66)   // header + 65: exactly one new session
  await expect(page.getByRole('region', { name: /Last session/ })).toContainText('Workout A')
  await expect(page.getByRole('region', { name: /Next/ })).toContainText('Workout B')
  await expect(page.getByRole('button', { name: 'Squat 105 kg' })).toBeVisible()
})
test('failed save keeps state', async ({ page }) => {
  await signIn(page); await page.goto('/workout')
  await page.getByRole('button', { name: 'Squat set 1' }).click()
  await page.route('**/rest/v1/rpc/save_workout', r => r.abort())
  await page.getByRole('button', { name: 'Finish' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText("Couldn't save — try again")).toBeVisible()
  await expect(page).toHaveURL('/workout')
  await expect(page.getByRole('button', { name: 'Squat set 1' })).toHaveAttribute('aria-pressed', 'true')
})
```
Add `test.afterAll(() => resetDb())` to this file. The test inserts a session, which would otherwise change the plan for every spec that runs after it, and for the second Playwright project.

- [ ] **Step 2: Run it and confirm it fails**

Run: `pnpm test:e2e tests/e2e/save.spec.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `SummaryDialog` and wire **Finish** to open it**

Guard against a double click on Save with an in-flight ref as well as `disabled`.

- [ ] **Step 4: Run the full suites and confirm they pass**

Run: `pnpm test && pnpm test:e2e`
Expected: PASS everywhere, in both Playwright projects.

- [ ] **Step 5: Commit**

```bash
git add components/workout tests/e2e/save.spec.ts
git commit -m "feat(workout): training summary with decisions and idempotent save"
```

---

### Task 13: README, production import and final verification

**Files:**
- Create: `README.md` (replaces the create-next-app README)

- [ ] **Step 1: Write the README**

It covers:
- the prerequisites (Docker, pnpm)
- `pnpm supabase start`, copying the keys from `pnpm supabase status` into `.env.local`, then `pnpm db:seed` and `pnpm supabase db reset`
- logging in locally with `me@example.com` / `password`
- `pnpm test` and `pnpm test:e2e`
- **Production:**
  1. `supabase link` and `supabase db push`.
  2. Create the user in Dashboard → Authentication, and copy their id.
  3. `pnpm db:seed --user-id <id> --out import.sql`, then paste the file into the SQL editor. Never commit `import.sql`; add it to `.gitignore`.
  4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` on the host (Vercel).
  5. Check that sign-ups are disabled in the dashboard.

- [ ] **Step 2: Run the full verification**

Run: `pnpm lint && pnpm exec tsc --noEmit && pnpm test && pnpm build && pnpm test:e2e`
Expected: every step exits 0. The build output lists `/`, `/login` and `/workout` with no Suspense or cookie errors.

- [ ] **Step 3: Check the layouts by hand at both widths**

Run `pnpm dev`, then compare against the mockup layout A:
- **At 1440 px:** the top row has 2 columns, the charts have 5 columns, and the table is full width.
- **At 390 px:** Next comes first, nothing scrolls sideways, and the workout toggles are at least 44 px.

- [ ] **Step 4: Commit**

```bash
git add README.md .gitignore
git commit -m "docs: setup, testing and production import guide"
```

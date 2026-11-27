# Stronglifts — Functionality Specification

A full description of what the app does (as of v1.4.0), written so the same
product can be rebuilt from scratch on any stack. It covers behaviour, data,
rules and edge cases. Where the current code has a quirk or a likely bug, it is
called out under **Note** so you can decide whether to keep it.

---

## 1. Product summary

A private, mobile-first web app for logging **StrongLifts 5×5** barbell
workouts.

- One person training and logs.
- The user picks **Workout A** or **Workout B** (or a "custom" workout with
  every exercise), ticks off each completed set, adjusts the bar weight, and
  saves the session at the end.
- At save time each main lift gets a **progression decision**: *Increase*,
  *Same*, or *Decrease*. The next workout is pre-filled from that decision.
- The **Log** shows a table of past sessions. The **Chart** shows one
  progress card per lift.
- Units are always **kilograms**. The UI is in English, uses dark mode only, and
  sits in a phone-width column of at most 512 px.


## 2. Domain model

### 2.1 Workout types

| id          | UI label        | Meaning                                    |
|-------------|-----------------|--------------------------------------------|
| `workout_a` | "Workout A"     | StrongLifts A: Squat, Bench, Row          |
| `workout_b` | "Workout B"     | StrongLifts B: Squat, OHP, Deadlift       |
| `workout_c` | ⚙ icon (custom) | "Everything": all 5 lifts + all assistance |

### 2.2 Main exercises (barbell lifts)

| id              | Name           | Short | Sets | Reps/set | Increment | In workouts | Technique link                          |
|-----------------|----------------|-------|------|----------|-----------|-------------|-----------------------------------------|
| `squat`         | Squat          | SQ    | 5    | 5        | 2.5 kg    | A, B, C     | https://stronglifts.com/squat/          |
| `benchPress`    | Bench Press    | BP    | 5    | 5        | 2.5 kg    | A, C        | https://stronglifts.com/bench-press/    |
| `barbellRow`    | Barbell Row    | BR    | 5    | 5        | 2.5 kg    | A, C        | https://stronglifts.com/barbell-row/    |
| `overheadPress` | Overhead Press | OP    | 5    | 5        | 2.5 kg    | B, C        | https://stronglifts.com/overhead-press/ |
| `deadlift`      | Deadlift       | DL    | 1    | 5        | 5 kg      | B, C        | https://stronglifts.com/deadlift/       |

The display order everywhere (form, log columns, chart cards) is the table
order above.

### 2.3 Assistance exercises (optional accessories)

| id                  | Name                | Sets | Reps/set | In workouts | Technique link |
|---------------------|---------------------|------|----------|-------------|----------------|
| `pullup`            | Pullup              | 3    | 8        | A, C        | https://stronglifts.com/pullup/ |
| `hangingKneeRaises` | Hanging Knee Raises | 3    | 8        | A, C        | https://www.muscleandstrength.com/exercises/hanging-knee-raise.html |
| `barbellCurl`       | Barbell Curl        | 3    | 8        | B, C        | https://www.muscleandstrength.com/exercises/standing-barbell-curl.html |
| `planks`            | Planks              | 3    | 8        | B, C        | https://www.muscleandstrength.com/exercises/hover.html |

Assistance exercises have **no weight** and **no progression**. The app only
records how many sets were completed.

### 2.4 Constants

- `MAX_WEIGHT_KG = 500`. Weights are clamped to the range 0–500.
- `BAR_WEIGHT_KG = 20`. Used only for the plate visualisation.
- Weight step buttons: ±2.5 kg and ±5 kg.
- Reps per set are fixed (5 for main lifts, 8 for assistance). The user cannot
  enter actual reps. A set is either **done** or **not done**.

### 2.5 Progression recommendation

`increase | keep | reduce` (UI labels: **Increase / Same / Decrease**).

---

## 3. Data storage

### 3.1 `workouts`: one document per saved session

The record is flat, with one set of columns per exercise:

| field                     | type    | notes |
|---------------------------|---------|-------|
| `day`                     | string  | **local** calendar date `YYYY-MM-DD` of the session |
| `workoutType`             | enum?   | `workout_a/b/c` |
| `<mainId>`                | number? | completed **sets** (0..sets) |
| `<mainId>_wgt`            | number? | weight in kg used that day |
| `<mainId>_status`         | enum?   | recommendation chosen at save |
| `<assistanceId>`          | number? | completed sets (1..3; only stored when > 0) |

Index on `day`, used for sorting by date (newest first or oldest first) and for pagination.

# 4 Design rules

- Logo (dumbbell icon + "Stronglifts", links to `/`).

### `/signin`

Logo, the heading "Login", and a credentials form: email field, password field
(both centred, with placeholders "email" and "password"), and a submit button
labelled "Sign In". While it's submitting, the button is disabled and shows a
spinner and "Processing".

### navigation

- **Log** (dumbbell icon) → `/training`
- **Chart** (bar-chart icon) → `/training/chart`
- third item is **New** (plus-circle icon) → `/training/new`.


### `/training` Training log

- Logo, linking to `/training`.
- States: "Loading workouts..." (pulsing) or "No workouts recorded yet.".
- A table with these columns: **Date | SQ | BP | BR | OP | DL | A**
  - Date: a ghost button showing the short date, e.g. "Nov 27", formatted from
    the local date in the browser's locale.
  - Each lift column shows the **weight** for that day, coloured by that day's
    recommendation: green = increase, amber = keep, red = reduce. It shows "-"
    if the lift wasn't performed. A missing status counts as keep.
  - A column: a green "+" if any assistance exercise was logged, otherwise "-".
- Rows are newest first. A **Load more** button (secondary style) loads the
  next 20 rows and shows a spinner and "Loading..." while it fetches. It's
  hidden once every workout has loaded.
- **Clicking a date** opens a "Workout Summary" dialog:
  - Description: the long date, e.g. "Friday, November 27, 2026".
  - One line per performed main lift: the name on the left. On the right, the
    weight coloured by status (bold if increase), then "kg x {sets} reps".
    **Note:** the label says "reps" but the number is completed *sets*.
  - If any assistance was done, a separate section below a divider lists each
    exercise with "{sets} reps" (again, the number is sets).
- Workouts can't be edited or deleted anywhere in the app.

### `/training/new` New workout: the core screen

Header: **"{Today} Training"**, where Today is the short local date, e.g.
"Nov 27", in green. It's rendered on the client only, to avoid timezone
mismatches. "Today" is the fallback text.

**Top controls row**

- A single-select segmented control: **Workout A | Workout B | ⚙ (custom)**.
  Exactly one is always selected; clicking the selected one again doesn't
  deselect it.
- A vertical divider, then a **toggle** for showing assistance exercises
  (off by default).

**Exercise list.** It shows exercises that belong to the selected workout type
(main lifts always, assistance only when the toggle is on), in catalog order:
the main lifts first, then assistance.

**Main exercise row**
- First line: a **weight button** (dumbbell/gear icon) that opens the *Adjust
  Weight* dialog, then the current weight "**{w}**kg" in green, then the
  exercise name, then an ⓘ icon that opens the technique URL in a new tab.
- Second line: one toggle per set (5 for most lifts, 1 for deadlift), each
  labelled "5". Tapping one marks that set done or not done, independently of
  the others. Next to them is a **"{sets}x5" master toggle**: it's pressed
  when every set is done. Tapping it when every set is done clears them all;
  otherwise it marks them all done.

**Adjust Weight dialog**
- Title: "Adjust Weight". Text: "Adjust the weight for **{lift}**."
- **Plate visualisation:** a bar drawn from the centre outwards with a shaft,
  a collar, and then the plates for **one side**, worked out greedily:
  `perSide = (weight − 20) / 2`, using plates [20, 15, 10, 5, 2.5, 1.25] kg.
  Each plate shows its number and has its own colour and height: 20 blue
  (tallest), 15 yellow, 10 green, 5 orange, 2.5 red, 1.25 violet (smallest).
  At 20 kg or less, no plates are shown. Any leftover amount that can't be
  made from plates is ignored.
- Buttons: **−5 | −2.5 | {w}kg | +2.5 | +5**. The weight is clamped to 0–500,
  and each change takes effect immediately.
- **Confirm** closes the dialog. There's no cancel; the changes are already
  applied.

**Assistance exercise row**
- The name and ⓘ link, then 3 set toggles labelled "8". There's no weight and
  no master toggle.

**Finish button** (full width, framed with an amber border) opens the
*Training Summary* dialog.

**Training Summary dialog**
- Title: "Training Summary". Text: "Review your completed exercises and sets
  for today's training."
- One item per **visible main lift**, plus each visible assistance exercise
  that has at least one set done:
  - Main lift: the name, then "**{w}**kg x {setsDone} reps", then a 3-way
    single-select control: **Decrease** (red when selected) | **Same** |
    **Increase**.
    - **Default:** *Increase* if every set was done, otherwise *Same*.
      Choosing an option overrides the default, and the choice is remembered.
  - Assistance: the name and "{setsDone} reps".
- Footer: **Continue workout** (closes the dialog) and **Save** (cloud icon;
  shows "Saving..." with a spinner while it's working).
- **Save:**
  - It sends `day = browser-local today`, the selected workout type, and one
    entry per summary item: main lifts with their weight, completed sets and
    recommendation; assistance with completed sets only.
  - A lift with 0 sets done is **still saved** (sets = 0, with its weight and
    status).
  - On success: the toast "All good!", the in-progress state is cleared, and
    the app navigates to `/training`.
  - On failure: the toast "Not good!", the error is logged, and the user stays
    on the page with their state intact.

### 6.8 `/training/chart` Progress chart

- Logo, linking to `/training`. It shows the same loading and empty states as
  the Log. The empty state also appears when no main lift has any data in the
  range.
- **Range selector:** **1 month | 3 months (default) | All time**. The range
  is measured **back from the date of the most recent workout**, not from
  today: 30 or 90 days before the last workout's date, or no limit for All
  time. The choice isn't remembered between visits.
- **One card per main lift** that has at least one data point in the range,
  in catalog order:
  - Top left: the lift name and the **current weight** (from the latest point
    in the range), large and green.
  - Top right: "**{±delta}kg** {caption}", where delta = last − first weight
    in the range, with "+" shown for positive values. The caption is "past
    month", "past 3 months" or "since start". Below that: "next **{w}kg**",
    which is the predicted next weight from the latest point's status
    (increase → +increment, reduce → −increment but never below 0, keep →
    the same).
  - **Chart:** about 130 px tall, with a **step-after** area line in green
    and a gradient fill that fades downwards. The baseline is the lowest
    value. The x-axis is real time and shows only two ticks, the first and
    last dates (short format). With only one point, the axis is stretched
    over one day. The y-axis shows 3–4 round ticks: the step is the smallest
    of [2.5, 5, 10, 20, 25, 50, 100] that gives 3 or fewer intervals over the
    span (minimum span 5), with the ends rounded outwards. Horizontal grid
    lines are faint. A green dot marks the latest point.
  - **Deload markers:** a small red downward triangle, placed at the session
    *after* a `reduce` status, just above the previous, higher weight. That's
    where the line steps down. The last point never gets one.
  - **Hover tooltip:** the date (e.g. "Fri, Nov 27"), "**{w}**kg · {sets}/{max}
    sets", and a dashed vertical cursor.
  - Accessible label: "{Lift}: {first} kg to {current} kg".
- A legend at the bottom: a red triangle followed by "Deload".

---

##  Client-side state and logic

### In-progress workout (persisted draft)

The new-workout form is kept in **localStorage** (key `exercise-storage`), so a
refresh, closing the tab or moving between pages doesn't lose a session that's
half done.
- **Reset** (the nav button, or a successful save) puts everything back to
  these defaults and clears the stored draft.
- The draft is loaded after the page mounts, and the pre-fill logic below
  waits for it so it never overwrites a draft that's been restored.
- Switching workout type keeps ticks and weights for every exercise. Lifts
  that are hidden aren't saved (only visible exercises go into the summary).


### Pre-filling a new workout

This runs once both the draft is restored and `workouts.latest` has loaded,
**and only if the draft has no weights yet** (a fresh draft):

- For each main lift that has history: next weight = last weight + increment
  if the last status was increase, − increment if it was reduce, or the same
  if it was keep. It's clamped to 0–500. Lifts with no history start at 0 kg.
- **Workout A/B alternation:** if the last workout was A, select B; if it was
  B, select A. If it was C (custom) or there's no history, the type stays as
  it is (A by default).

> **Note:** the alternation only flips A and B. After a custom session, the
> type falls back to the draft's default (A).

> **Note:** lifts not in the last session take their values from their own
> most recent session (5.4), so on a B day the deadlift continues from the
> previous B. The increment rules follow the StrongLifts method: +2.5 kg per
> session (+5 kg for deadlift), and the user decides when to deload.

---

## 8. Visual design notes

- **Dark theme only**: the `dark` class is always on, with no theme switch.
- The primary colour is lime green (`oklch(0.768 0.233 130.85)`). The colours
  for recommendations are green (increase), amber-400 (keep) and red-500
  (reduce).
- Components follow shadcn/ui conventions (Radix): Button, Dialog, Table,
  Toggle, ToggleGroup, Input, Field, Separator, Spinner, Sonner toasts.
- Toggles use the "primary" style: muted when off, green background with dark
  text when on, and green at 70% on hover. The "destructive" style is the same
  but red.
- Icons are from Lucide: Dumbbell, BarChart2, PlusCircle, RotateCcw, Settings,
  Settings2, CirclePlus, Info, MinusCircle, CloudUpload.
- Favicons and app icons are included. The web manifest has `display:
  standalone`, so the app can be added to a phone's home screen, but its
  name fields are empty.
- `robots.txt` blocks all crawlers (`Disallow: /`).
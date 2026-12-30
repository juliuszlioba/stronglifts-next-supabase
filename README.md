<div align="center">

# StrongLifts 5×5

**A phone-first workout logger for the StrongLifts 5×5 program.**
Tick your sets, let the app plan the next weights, and watch every lift climb.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ecf8e?logo=supabase&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Tested with Playwright](https://img.shields.io/badge/tested_with-Playwright_%26_Vitest-2ead33?logo=playwright&logoColor=white)

<img src="docs/screenshots/progress.png" alt="Progress page on desktop and on a phone" width="100%">

</div>

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Testing](#testing)
- [Deploying to production](#deploying-to-production)
- [Workout email reminders](#workout-email-reminders)
- [Project structure](#project-structure)

## Features

| | |
| --- | --- |
| 🏋️ **Workout screen** | Tick sets with one tap, switch between Workout A, Workout B and Custom, and toggle assistance lifts. |
| 🎚️ **Plate bar** | Adjust a weight in 2.5 kg steps and see exactly which plates go on each side of the bar. |
| ☁️ **Synced drafts** | The workout in progress is kept in `localStorage` and synced to Supabase, so you can pick it up on another device. |
| 📧 **[Workout reminders](#workout-email-reminders)** | Get one email with a link back to your workout if it’s still open two hours after your first synced set. |
| ✅ **Training summary** | On finish, every lift gets an **Increase / Same / Decrease** decision that plans the next session. |
| 🔁 **Idempotent saves** | A double tap or a retry never creates two sessions. |
| 📈 **Progress charts** | One chart per lift with 1M / 3M / All ranges and markers where the weight dropped. Tap a chart to expand it. |
| 🗂️ **History** | A paginated table of every session, each opening a detailed dialog. |
| ✏️ **Edit the last session** | Fix weights, sets or decisions, or delete it. The next workout is re-planned and hand-set weights are kept. |

Built for one lifter: dark theme, kilograms only, and sign-ups disabled.

## Screenshots

Every screen works on desktop and on a phone.

### Workout in progress

![Workout screen with ticked sets on desktop and phone](docs/screenshots/workout.png)

### Training summary

![Training summary dialog with per-lift decisions](docs/screenshots/summary.png)

### Adjust weight with the plate bar

![Adjust weight dialog showing plates per side](docs/screenshots/plates.png)

### Lift chart

![Expanded squat chart with weight-drop markers](docs/screenshots/chart.png)

### Sign in

![Sign-in card](docs/screenshots/login.png)

## Tech stack

- **Framework:** [Next.js 16](https://nextjs.org) (App Router, Cache Components) with React 19
- **Backend:** [Supabase](https://supabase.com) for Postgres, Auth, row-level security and RPC functions
- **Optional email:** Supabase Cron, Vault and `pg_net` send workout reminders through [Resend](https://resend.com)
- **UI:** Tailwind CSS 4, [Base UI](https://base-ui.com) and shadcn components, [Recharts](https://recharts.org), [Lucide](https://lucide.dev) icons, Sonner toasts
- **Testing:** [Vitest](https://vitest.dev) with Testing Library, [Playwright](https://playwright.dev) on mobile and desktop, and SQL tests for the database functions

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 24 and [pnpm](https://pnpm.io)
- [Docker](https://www.docker.com), for the local Supabase stack

Local development and automated tests work without a Resend account. Only [live email reminders](#workout-email-reminders) need a Resend API key and a verified sending domain.

### Local setup

1. Install dependencies and start Supabase:

   ```bash
   pnpm install
   pnpm supabase start
   pnpm supabase status
   ```

2. Create `.env.local` with the API URL and the publishable key printed by `pnpm supabase status`:

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from `pnpm supabase status`>
   ```

3. Generate the seed from the Convex export (`supabase/data/workouts.jsonl`), load it and start the app:

   ```bash
   pnpm db:seed            # writes supabase/seed.sql: the local user and all sessions
   pnpm supabase db reset  # applies the migrations and supabase/seed.sql
   pnpm dev
   ```

4. Open <http://localhost:3000> and sign in with `julius.zlioba@gmail.com` / `password`. This account exists only in the local seed.

### Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Start the dev server |
| `pnpm build` / `pnpm start` | Build and serve for production |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run the Vitest unit tests |
| `pnpm test:e2e` | Run the Playwright tests |
| `pnpm db:seed` | Generate `supabase/seed.sql` from the Convex export |
| `pnpm db:backup` | Save the linked remote project's public data to a timestamped SQL file |
| `pnpm db:types` | Regenerate `lib/database.types.ts` after a schema change |
| `pnpm screenshots [scene...]` | Recapture the README screenshots, or only the named ones such as `login` (needs the seed loaded and `pnpm dev` running) |

## Remote data backup

Sign in with `pnpm supabase login` and link the intended project with
`pnpm supabase link --project-ref <project-ref>`. Run `pnpm db:backup` to
save workouts, exercises and drafts in `supabase/backups/seed-<UTC timestamp>.sql`.
These files contain personal data and are ignored by Git. The local
`supabase/seed.sql` stays unchanged.

The dump includes only public table data. It excludes Auth accounts and
private reminder state. Restore into empty tables with the migrations applied
and matching Auth user IDs already present.

## Testing

```bash
pnpm test        # Vitest unit tests
pnpm test:e2e    # Playwright (mobile and desktop); needs local Supabase running
```

`pnpm test:e2e` resets the local database with `pnpm supabase db reset` before it runs, and starts `pnpm dev` if no server is running yet.

The database functions have their own SQL tests:

- `supabase/tests/save_workout.sql` checks that `save_workout` is idempotent.
- `supabase/tests/workout_reminders.sql` checks reminder timing, cancellation, retries and the queued Resend request without sending email.
- `supabase/tests/edit_last_workout.sql` checks that `update_last_workout` and `delete_last_workout` refuse anything but the latest session.

Run them against the local database after a reset; the comments at the top of each file give the command.

Other checks: `pnpm lint`, `pnpm exec tsc --noEmit` and `pnpm build`.

## Deploying to production

1. Link the project and push the schema:

   ```bash
   pnpm supabase link --project-ref <project-ref>
   pnpm supabase db push
   ```

2. Create the user in **Dashboard → Authentication → Users**, and copy their user id.
3. Generate the import SQL for that user, then paste the file into the Dashboard SQL editor and run it:

   ```bash
   pnpm db:seed --user-id <user-id> --out import.sql
   ```

   > [!WARNING]
   > The file holds real workout data. Never commit it: `import.sql` and `*.import.sql` are in `.gitignore`.

4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` on the host (for example Vercel), using the values from **Dashboard → Project Settings → API**.
5. Check that sign-ups are disabled in **Dashboard → Authentication → Sign In / Providers**.

6. To enable email, [configure workout reminders](#workout-email-reminders) after deploying the app.

## Workout email reminders

The first checked set that syncs to Supabase starts a two-hour timer, including an assistance set. Opening the workout or changing weights alone won’t start it. Later sets keep the original deadline. You can close the app while the timer runs.

To cancel a pending reminder, save or discard the workout, or uncheck every set. The change must sync before Supabase queues the email. If you’re offline, the timer follows the last synced draft.

### Enable delivery

1. Run `pnpm supabase db push` to apply both the [reminder job](supabase/migrations/20261213000000_workout_reminders.sql) and the [workout snapshot email](supabase/migrations/20261213010000_workout_snapshot_email.sql). The migrations enable `pg_cron` and `pg_net` and schedule the job. No separate Vercel schedule is needed.
2. Confirm the lifter’s email address in **Supabase → Authentication → Users**. This account receives the reminder.
3. [Verify a sending domain](https://resend.com/domains) and [create a Resend API key](https://resend.com/api-keys) with sending access.
4. Open **Supabase Dashboard → Integrations → Vault** in the production project. Choose **Add new secret** once for each row below. Use the names exactly as shown and replace the example values with your own.

| Vault name | Value |
| --- | --- |
| `resend_api_key` | A Resend API key with sending access |
| `workout_reminder_from` | A sender on your verified Resend domain, such as `StrongLifts <workouts@example.com>` |
| `workout_app_url` | The deployed app origin, such as `https://lifts.example.com`. The email adds `/workout` automatically. |

The database reads these values directly from Vault. Leave them out of the app’s environment variables and local Vault. Delivery stays disabled if any secret is missing.

### Test a live reminder

This test sends a real email and uses up the reminder for that workout. For a test without email, run the [local SQL test](supabase/tests/workout_reminders.sql).

1. Start a fresh workout in the deployed app, check one set and wait for sync. Leave the workout open.
2. In the Supabase SQL Editor, replace the example address with your confirmed sign-in email and run the query. It moves only your unsent reminder forward and leaves the two-hour rule unchanged for future workouts.

   ```sql
   update private.workout_reminders r
   set due_at = now()
   from auth.users u
   where u.id = r.user_id
     and u.email = 'you@example.com'
     and r.request_id is null
     and r.due_at > now()
   returning r.workout_id, r.due_at;
   ```

3. Expect one row. If none appears, check the sign-in address and confirm the draft synced and has a future deadline.
4. Allow one to two minutes, then check your inbox and [Resend Emails](https://resend.com/emails). Open the link to verify it takes you to the workout. Save or discard the test workout when done.

### Check delivery

The `workout-reminders` job runs every minute in Supabase Cron. A successful job run alone doesn’t confirm delivery. While the draft still exists, check `private.workout_reminders` in the SQL Editor. Supabase sets `requested_at` when it queues a request and `sent_at` when a later run sees that Resend accepted it. Check Resend for the final delivery status.

Failed or unconfirmed requests retry every five minutes with the same Resend idempotency key to prevent duplicates. Reminders expire one hour after the deadline.

## Project structure

```text
app/
  (app)/            signed-in routes: progress (/) and workout (/workout)
  login/            sign-in page
components/
  progress/         next workout, last session, lift charts, history
  workout/          workout screen, set rows, training summary
  weight/           adjust-weight dialog and plate bar
  ui/               shared primitives (Base UI + shadcn)
lib/                progression rules, drafts, Supabase clients and types
supabase/
  migrations/       schema, RLS policies and RPC functions
  tests/            SQL tests for the RPC functions
  data/             Convex export used to build the seed
scripts/            seed converter and screenshot capture
tests/
  unit/             Vitest
  e2e/              Playwright
docs/screenshots/   README images
```

## AI-assisted development

Big part of this project were rebuilt with the help of AI coding assistants, used through the [T3 Code](https://t3.codes/) app (running Claude models). AI was used to implement features, refactor code and review changes. Every change was reviewed, tested and approved by the author before being committed. Commits produced with AI help are marked with a `Co-Authored-By` trailer.

## Garmin Connect

Set server-only environment variables `GARMIN_CONNECT_API_KEY` and `GARMIN_USER_EMAIL` in local and deployed environments. Use the confirmed Supabase sign-in email of the owner of the [Garmin Personal API key](https://developer.garmin.com/gc-developer-program/personal/personal-api/). Apply the Garmin migration before enabling the integration. Restart or redeploy after changing variables.

Saving any A, B or C workout links a single Garmin strength training activity on the same local date. Opening a workout summary retries pending matches, including older workouts. Use **History → Workout summary** to refresh after a watch sync, select another activity from that day, or edit and unlink. Unlinking stops automatic matching for that workout. Only the activity ID is saved. Garmin failures do not block workout saves.

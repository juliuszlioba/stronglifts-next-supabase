# StrongLifts 5×5

A private StrongLifts 5×5 workout logger built with Next.js 16 and Supabase.

- **Workout screen (`/workout`):** a phone-first screen. Tick sets, adjust weights with a plate bar, switch between Workout A, Workout B and Custom, and toggle assistance lifts. The draft is kept in localStorage and synced to Supabase, so it can be picked up on another device.
- **Training summary:** on Save, each lift gets an Increase / Same / Decrease decision. Saving is idempotent, so a double tap or retry never creates two sessions.
- **Progress page (`/`):** the next workout and the last session, lift charts with weight-drop markers, and a history table with a session dialog. The last session can be edited (weights, sets, decisions) or deleted; the next workout is re-planned from it, and weights you set by hand are kept.
- Dark theme only, kg only, a single user (sign-ups are disabled).

## Prerequisites

- Node.js 24 and [pnpm](https://pnpm.io)
- [Docker](https://www.docker.com) (for the local Supabase stack)

## Local setup

```bash
pnpm install
pnpm supabase start
pnpm supabase status
```

Create `.env.local` with the API URL and the publishable key printed by `pnpm supabase status`:

```bash
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key from `pnpm supabase status`>
```

Generate the seed from the Convex export (`supabase/data/workouts.jsonl`) and load it:

```bash
pnpm db:seed            # writes supabase/seed.sql: the local user and all sessions
pnpm supabase db reset  # applies the migrations and supabase/seed.sql
pnpm dev
```

Open <http://localhost:3000> and sign in with `me@example.com` / `password`. This account exists only in the local seed.

After changing the schema, regenerate the types with `pnpm db:types`.

## Tests

```bash
pnpm test        # Vitest unit tests
pnpm test:e2e    # Playwright (mobile and desktop); needs local Supabase running
```

`pnpm test:e2e` resets the local database with `pnpm supabase db reset` before it runs, and starts `pnpm dev` if no server is running yet.

`supabase/tests/save_workout.sql` checks that `save_workout` is idempotent, and `supabase/tests/edit_last_workout.sql` checks that `update_last_workout` and `delete_last_workout` refuse anything but the latest session. Run them against the local database after a reset; the comments at the top of each file give the command.

Other checks: `pnpm lint`, `pnpm exec tsc --noEmit` and `pnpm build`.

## Production

1. Link the project and push the schema:

   ```bash
   pnpm supabase link --project-ref <project-ref>
   pnpm supabase db push
   ```

2. Create the user in Dashboard → Authentication → Users, and copy their user id.
3. Generate the import SQL for that user, then paste the file into the Dashboard SQL editor and run it:

   ```bash
   pnpm db:seed --user-id <user-id> --out import.sql
   ```

   The file holds real workout data. Never commit it: `import.sql` and `*.import.sql` are in `.gitignore`.
4. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` on the host (for example Vercel), using the values from Dashboard → Project Settings → API.
5. Check that sign-ups are disabled in Dashboard → Authentication → Sign In / Providers.

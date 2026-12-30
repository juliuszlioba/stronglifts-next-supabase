-- NULL waits for a match. An empty string records an explicit unlink.
alter table public.workouts add column garmin_activity_id text
  check (garmin_activity_id = '' or garmin_activity_id ~ '^[1-9][0-9]{0,19}$');

create unique index workouts_garmin_activity on public.workouts(user_id, garmin_activity_id)
  where garmin_activity_id <> '';

grant update (garmin_activity_id) on public.workouts to authenticated;
create policy "workouts: update own Garmin link" on public.workouts
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

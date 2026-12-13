create extension if not exists pg_cron;
create extension if not exists pg_net;
create schema if not exists private;

-- Saving or discarding a draft deletes its timer in the same transaction.
create table private.workout_reminders (
  user_id uuid primary key references public.drafts(user_id) on delete cascade,
  workout_id uuid not null,
  due_at timestamptz not null default now() + interval '2 hours',
  request_id bigint,
  requested_at timestamptz,
  sent_at timestamptz
);
revoke all on private.workout_reminders from public, anon, authenticated;

create function private.track_workout_start() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  workout uuid;
  started boolean := new.data @? '$.lifts.*.done[*] ? (@ == true)'
                  or new.data @? '$.assistance.*[*] ? (@ == true)';
begin
  -- Drafts are schemaless. A malformed ID should never prevent a draft sync.
  if new.data->>'workoutId' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    workout := (new.data->>'workoutId')::uuid;
  end if;

  -- Keep an attempted send's idempotency state even if all sets are unticked.
  delete from private.workout_reminders
  where user_id = new.user_id and (
    workout_id is distinct from workout or (not started and request_id is null)
  );

  if started and workout is not null then
    insert into private.workout_reminders(user_id, workout_id)
    values (new.user_id, workout) on conflict (user_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger track_workout_start after insert or update of data on public.drafts
for each row execute function private.track_workout_start();

create function private.send_workout_reminders() returns void
language plpgsql set search_path = '' as $$
declare
  reminder record;
  api_key text;
  sender text;
  app_url text;
  next_request bigint;
begin
  -- pg_net only starts the HTTP request after commit. Check its result on the next tick.
  update private.workout_reminders r set sent_at = now()
  from net._http_response response
  where response.id = r.request_id and response.status_code between 200 and 299
    and r.sent_at is null;

  for reminder in
    select r.*, u.email
    from private.workout_reminders r
    join public.drafts d using (user_id)
    join auth.users u on u.id = r.user_id
    where r.sent_at is null and r.due_at <= now()
      -- Bound retries to well within Resend's 24-hour idempotency window.
      and r.due_at > now() - interval '1 hour'
      and (r.requested_at is null or r.requested_at <= now() - interval '5 minutes')
      and u.email_confirmed_at is not null and u.email is not null
      and (d.data @? '$.lifts.*.done[*] ? (@ == true)' or d.data @? '$.assistance.*[*] ? (@ == true)')
      and not exists (select from public.workouts w where w.id = r.workout_id and w.user_id = r.user_id)
    for update of r skip locked
  loop
    select max(decrypted_secret) filter (where name = 'resend_api_key'),
           max(decrypted_secret) filter (where name = 'workout_reminder_from'),
           max(decrypted_secret) filter (where name = 'workout_app_url')
      into api_key, sender, app_url
      from vault.decrypted_secrets
      where name in ('resend_api_key', 'workout_reminder_from', 'workout_app_url');
    if api_key is null or sender is null or app_url is null then return; end if;

    next_request := net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || api_key,
        'Content-Type', 'application/json',
        'Idempotency-Key', 'workout-reminder/' || reminder.user_id || '/' || reminder.workout_id
      ),
      body := jsonb_build_object(
        'from', sender, 'to', jsonb_build_array(reminder.email),
        'subject', 'Did you finish your StrongLifts workout?',
        'text', E'Your workout is still open. Pick up where you left off, or save your session if you are done.\n\n' ||
                rtrim(app_url, '/') || '/workout'
      )
    );
    update private.workout_reminders set request_id = next_request, requested_at = now()
    where user_id = reminder.user_id;
  end loop;
end;
$$;

revoke all on function private.track_workout_start() from public, anon, authenticated;
revoke all on function private.send_workout_reminders() from public, anon, authenticated;

select cron.schedule('workout-reminders', '* * * * *', 'select private.send_workout_reminders()');

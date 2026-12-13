-- Run locally after migrations. Rolling back also prevents pg_net from sending.
-- Get-Content -Raw supabase/tests/workout_reminders.sql | docker exec -i supabase_db_stronglifts-next-supabase psql -U postgres
\set ON_ERROR_STOP on
begin;
do $$
declare
  html text;
begin
  html := private.workout_snapshot('{"type":"workout_b","showAssistance":true,
    "lifts":{"benchPress":{"done":[true]},"deadlift":{"done":[true]}},
    "assistance":{"planks":[false,true,false]}}', 'https://example.com');
  assert html like '%Workout B%2 of 17 sets%Overhead Press%Deadlift%Barbell Curl%Planks%>8</div>%';
  assert html like '%<head>%<meta name="color-scheme" content="light only">%</head>%';
  assert html like '%background:#cff008;color:#131313">8</div>%';
  assert html like '%<a href="https://example.com/workout" style="%background:#cff008;color:#131313;%">Review workout</a>%';
  assert html not like '%Bench Press%';
  html := private.workout_snapshot('{"type":"workout_c","showAssistance":false,
    "lifts":{"squat":{"done":[true]}},"assistance":{"pullup":[true]}}', 'https://example.com');
  assert html like '%You logged 1 set.%Custom%1 of 21 sets%Bench Press%Deadlift%';
  assert html not like '%Pullup%';
end;
$$;
select vault.create_secret('test-only', 'resend_api_key');
select vault.create_secret('coach@example.com', 'workout_reminder_from');
select vault.create_secret('https://example.com/', 'workout_app_url');

insert into auth.users(id, email, email_confirmed_at)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'lifter@example.com', now());
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}', true);
set local role authenticated;
insert into public.drafts(data) values
('{"workoutId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","type":"workout_a","lifts":{"squat":{"done":[false]}}}');
reset role;

do $$
declare
  lifter uuid := auth.uid();
  first_request bigint;
begin
  assert not exists (select from private.workout_reminders where user_id = lifter);
  update public.drafts set data = jsonb_set(data, '{lifts,squat,done}', '[true]')
    where user_id = lifter;
  assert (select due_at = now() + interval '2 hours' from private.workout_reminders where user_id = lifter);
  update private.workout_reminders set due_at = now() + interval '1 second' where user_id = lifter;
  update public.drafts set data = jsonb_set(data, '{lifts,squat,done}', '[true,true]')
    where user_id = lifter;
  perform private.send_workout_reminders();
  assert (select due_at = now() + interval '1 second' and request_id is null
          from private.workout_reminders where user_id = lifter);

  update private.workout_reminders set due_at = now() where user_id = lifter;
  perform private.send_workout_reminders();
  select request_id into first_request from private.workout_reminders where user_id = lifter;
  assert exists (select from net.http_request_queue where id = first_request
    and url = 'https://api.resend.com/emails'
    and headers->>'Authorization' = 'Bearer test-only'
    and convert_from(body, 'UTF8')::jsonb->'to'->>0 = 'lifter@example.com'
    and convert_from(body, 'UTF8')::jsonb->>'html' like '%Workout A%2 of 15 sets%Squat%Bench Press%Barbell Row%href="https://example.com/workout"%Review workout%'
    and convert_from(body, 'UTF8')::jsonb->>'text' like '%https://example.com/workout');
  perform private.send_workout_reminders();
  assert (select request_id = first_request from private.workout_reminders where user_id = lifter);

  insert into net._http_response(id, status_code) values (first_request, 503);
  update public.drafts set data = jsonb_set(data, '{lifts,squat,done}', '[true,true,true]')
    where user_id = lifter;
  update private.workout_reminders set requested_at = now() - interval '5 minutes' where user_id = lifter;
  perform private.send_workout_reminders();
  assert (select count(distinct headers->>'Idempotency-Key') = 1 and count(distinct body) = 1 and count(*) = 2
          from net.http_request_queue where id in (first_request,
            (select request_id from private.workout_reminders where user_id = lifter)));
  insert into net._http_response(id, status_code)
    select request_id, 200 from private.workout_reminders where user_id = lifter;
  perform private.send_workout_reminders();
  assert (select sent_at is not null from private.workout_reminders where user_id = lifter);

  update public.drafts set data =
    '{"workoutId":"cccccccc-cccc-4ccc-8ccc-cccccccccccc","assistance":{"pullup":[true]}}'
    where user_id = lifter;
  assert (select request_id is null from private.workout_reminders where user_id = lifter);
  delete from public.drafts where user_id = lifter;
  assert not exists (select from private.workout_reminders where user_id = lifter);
end;
$$;

set local role authenticated;
insert into public.drafts(data) values
('{"workoutId":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","lifts":{"squat":{"done":[true]}}}');
select public.save_workout('dddddddd-dddd-4ddd-8ddd-dddddddddddd', current_date, 'workout_a',
  '[{"exercise_id":"squat","weight_kg":50,"sets_done":1,"sets_total":5,"decision":"keep"}]');
reset role;
do $$
begin
  assert not exists (select from private.workout_reminders where user_id = auth.uid());
end;
$$;
rollback;

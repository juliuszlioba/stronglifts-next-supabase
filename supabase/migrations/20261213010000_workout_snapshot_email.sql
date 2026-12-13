-- Keep the first render stable for retries using the same Resend idempotency key.
alter table private.workout_reminders add column snapshot_html text;

create function private.workout_snapshot(draft jsonb, app_url text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  kind text := draft->>'type';
  title text := case kind when 'workout_a' then 'Workout A' when 'workout_b' then 'Workout B'
                     when 'workout_c' then 'Custom' else 'Workout' end;
  exercise record;
  flags jsonb;
  checked boolean;
  completed int := 0;
  total int := 0;
  dots text;
  exercise_rows text := '';
  meter text := '';
  intro text;
  link text := replace(replace(replace(rtrim(app_url, '/'), '&', '&amp;'), '"', '&quot;'), '<', '&lt;') || '/workout';
begin
  -- Match visibleExercises and display order in lib/domain/catalog.ts.
  -- Only fixed labels and bounded set counts go into the markup.
  for exercise in
    select * from (values
      ('squat',             'Squat',               'both',      5, 5),
      ('benchPress',        'Bench Press',         'workout_a', 5, 5),
      ('barbellRow',        'Barbell Row',         'workout_a', 5, 5),
      ('overheadPress',     'Overhead Press',      'workout_b', 5, 5),
      ('deadlift',          'Deadlift',            'workout_b', 1, 5),
      ('pullup',            'Pullup',              'workout_a', 3, 8),
      ('hangingKneeRaises', 'Hanging Knee Raises', 'workout_a', 3, 8),
      ('barbellCurl',       'Barbell Curl',        'workout_b', 3, 8),
      ('planks',            'Planks',              'workout_b', 3, 8)
    ) as catalog(id, label, plan, sets, reps)
    where (kind = 'workout_c' or plan in ('both', kind))
      and (reps = 5 or draft->'showAssistance' = 'true'::jsonb)
  loop
    flags := case when exercise.reps = 5 then draft->'lifts'->exercise.id->'done'
                  else draft->'assistance'->exercise.id end;
    dots := '';
    for i in 0..exercise.sets - 1 loop
      checked := flags->i = 'true'::jsonb;
      total := total + 1;
      if checked then completed := completed + 1; end if;
      dots := dots || format($dot$
        <td style="padding-left:4px"><div style="width:23px;line-height:23px;text-align:center;border-radius:50%%;font-size:13px;font-weight:bold;%s">%s</div></td>$dot$,
        case when checked then 'background:#cff008;color:#131313' else 'background:#363636;color:#c6c6c6' end,
        case when checked then exercise.reps::text else '&ndash;' end);
      meter := meter || format('<td style="padding-right:%spx"><div style="height:5px;line-height:5px;border-radius:3px;background:%s">&nbsp;</div></td>',
        case when i = exercise.sets - 1 then 6 else 1 end,
        case when checked then '#cff008' else '#454545' end);
    end loop;
    exercise_rows := exercise_rows || format($row$
      <tr><td style="padding-top:12px;font-size:15px;font-weight:600">%s</td>
      <td align="right" style="padding-top:12px"><table role="presentation" cellspacing="0" cellpadding="0"><tr>%s</tr></table></td></tr>$row$,
      exercise.label, dots);
  end loop;

  intro := case when completed = 0 then 'Your workout is still open.'
                when completed = 1 then 'You logged 1 set.'
                else format('You logged %s sets.', completed) end;
  return format($email$<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark"><title>Stronglifts workout reminder</title></head>
<body style="margin:0;background:#131313">
<table role="presentation" width="100%%" bgcolor="#131313" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:530px">
<tr><td style="padding:32px 5%%;font-family:Urbanist,Arial,sans-serif;color:#f5f5f5">
  <table role="presentation" cellspacing="0" cellpadding="0"><tr>
    <td align="center" width="32" height="32" bgcolor="#cff008" style="border-radius:9px">
      <table role="presentation" cellspacing="0" cellpadding="0" style="font-size:0;line-height:0">
        <tr><td width="3" height="4"></td><td width="3" bgcolor="#131313"></td><td width="9"></td><td width="3" bgcolor="#131313"></td><td width="3"></td></tr>
        <tr><td colspan="5" height="3" bgcolor="#131313"></td></tr>
        <tr><td height="4"></td><td bgcolor="#131313"></td><td></td><td bgcolor="#131313"></td><td></td></tr>
      </table>
    </td>
    <td style="padding-left:10px;font-size:18px;font-weight:700">Stronglifts</td>
  </tr></table>
  <h1 style="font-size:30px;line-height:1.15;letter-spacing:-1px;margin:28px 0 10px;text-wrap:balance">Pick up where you left&nbsp;off</h1>
  <p style="font-size:16px;line-height:24px;color:#c6c6c6;margin:0 0 22px">%s If you&rsquo;re done for today, open your workout to review and save it.</p>
  <table role="presentation" width="100%%" bgcolor="#1c1c1c" cellspacing="0" cellpadding="0" style="border-radius:12px">
  <tr><td style="padding:16px 12px">
    <table role="presentation" width="100%%" cellspacing="0" cellpadding="0">
    <tr><td style="font-size:19px;font-weight:bold">%s</td><td align="right" style="color:#c6c6c6;font-size:14px">%s of %s sets</td></tr>
    <tr><td colspan="2" style="padding:10px 0 4px"><table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="table-layout:fixed"><tr>%s</tr></table></td></tr>
    %s
    </table>
  </td></tr></table>
  <a href="%s" style="display:block;margin-top:24px;padding:15px 0;border-radius:12px;background:#cff008;color:#131313;text-align:center;text-decoration:none;font-size:16px;font-weight:bold">Review workout</a>
</td></tr></table></td></tr></table></body></html>$email$,
    intro, title, completed, total, meter, exercise_rows, link);
end;
$$;

revoke all on function private.workout_snapshot(jsonb, text) from public, anon, authenticated;

create or replace function private.send_workout_reminders() returns void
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
    select r.*, u.email, d.data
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

    -- Preserve the original text-only payload for requests started before this migration.
    if reminder.request_id is null then
      reminder.snapshot_html := private.workout_snapshot(reminder.data, app_url);
    end if;
    next_request := net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || api_key,
        'Content-Type', 'application/json',
        'Idempotency-Key', 'workout-reminder/' || reminder.user_id || '/' || reminder.workout_id
      ),
      body := jsonb_strip_nulls(jsonb_build_object(
        'html', reminder.snapshot_html,
        'from', sender, 'to', jsonb_build_array(reminder.email),
        'subject', 'Did you finish your StrongLifts workout?',
        'text', E'Your workout is still open. Pick up where you left off, or save your session if you are done.\n\n' ||
                rtrim(app_url, '/') || '/workout'
      ))
    );
    update private.workout_reminders set snapshot_html = reminder.snapshot_html,
      request_id = next_request, requested_at = now()
    where user_id = reminder.user_id;
  end loop;
end;
$$;

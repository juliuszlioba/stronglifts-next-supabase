-- Edit or delete the caller's most recent workout.
-- The tables stay insert-only for clients: these two functions are the only way to change a saved
-- session, and they refuse any workout that isn't the caller's latest (day desc, created_at desc),
-- the same order the app lists history in.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Locks and returns the caller's latest workout id, or raises when p_id isn't it.
create function private.lock_last_workout(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_last uuid;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;

  -- Lock all of the caller's workouts so a concurrent save can't slip in a newer one meanwhile.
  perform 1 from public.workouts w where w.user_id = v_uid for update;

  select w.id into v_last
  from public.workouts w
  where w.user_id = v_uid
  order by w.day desc, w.created_at desc
  limit 1;

  if v_last is null or v_last <> p_id then
    raise exception 'workout % is not your latest workout', p_id using errcode = 'check_violation';
  end if;

  return v_last;
end;
$$;

revoke execute on function private.lock_last_workout(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- update_last_workout: replaces the exercises of the caller's latest workout.
-- ---------------------------------------------------------------------------
create function public.update_last_workout(p_id uuid, p_exercises jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if jsonb_typeof(p_exercises) is distinct from 'array' or jsonb_array_length(p_exercises) = 0 then
    raise exception 'update_last_workout: p_exercises must be a non-empty array' using errcode = 'check_violation';
  end if;

  perform private.lock_last_workout(p_id);

  delete from public.workout_exercises where workout_id = p_id;

  insert into public.workout_exercises (workout_id, exercise_id, weight_kg, sets_done, sets_total, decision)
  select p_id, x.exercise_id, x.weight_kg, x.sets_done, x.sets_total, x.decision
  from jsonb_to_recordset(p_exercises) as x(
    exercise_id text, weight_kg numeric, sets_done smallint, sets_total smallint, decision text
  );

  return p_id;
end;
$$;

revoke execute on function public.update_last_workout(uuid, jsonb) from public, anon;
grant execute on function public.update_last_workout(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- delete_last_workout: deletes the caller's latest workout (exercises cascade).
-- ---------------------------------------------------------------------------
create function public.delete_last_workout(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_last_workout(p_id);
  delete from public.workouts where id = p_id;
  return p_id;
end;
$$;

revoke execute on function public.delete_last_workout(uuid) from public, anon;
grant execute on function public.delete_last_workout(uuid) to authenticated;

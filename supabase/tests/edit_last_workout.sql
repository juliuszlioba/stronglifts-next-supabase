-- update_last_workout / delete_last_workout only touch the caller's latest workout.
-- Run after `pnpm supabase db reset`:
--   docker exec -i <db container> psql -U postgres -f - < supabase/tests/edit_last_workout.sql
-- Expected: older_refused = t, squat_after_edit = 110.00, exercises_after_edit = 1,
-- total_after_delete = 64, older_still_there = 1, and no other errors.
\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select save_workout('22222222-2222-4222-8222-222222222222', '2099-01-01', 'workout_a',
  '[{"exercise_id":"squat","weight_kg":105,"sets_done":5,"sets_total":5,"decision":"increase"},
    {"exercise_id":"pullup","weight_kg":null,"sets_done":3,"sets_total":3,"decision":null}]');

-- An older workout is refused.
do $$
declare v_old uuid;
begin
  select id into v_old from public.workouts where id <> '22222222-2222-4222-8222-222222222222' limit 1;
  begin
    perform public.delete_last_workout(v_old);
    raise exception 'older workout was deleted';
  exception when check_violation then null;
  end;
  begin
    perform public.update_last_workout(v_old, '[{"exercise_id":"squat","weight_kg":1,"sets_done":1,"sets_total":5,"decision":"keep"}]');
    raise exception 'older workout was updated';
  exception when check_violation then null;
  end;
end $$;
select true as older_refused;

-- Clients still can't write the tables directly.
do $$
begin
  begin
    delete from public.workouts;
    raise exception 'direct delete was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;

select update_last_workout('22222222-2222-4222-8222-222222222222',
  '[{"exercise_id":"squat","weight_kg":110,"sets_done":4,"sets_total":5,"decision":"keep"}]');
select weight_kg as squat_after_edit from workout_exercises
  where workout_id = '22222222-2222-4222-8222-222222222222' and exercise_id = 'squat';
select count(*) as exercises_after_edit from workout_exercises
  where workout_id = '22222222-2222-4222-8222-222222222222';

select delete_last_workout('22222222-2222-4222-8222-222222222222');
select count(*) as total_after_delete from workouts;
select count(*) as older_still_there from workouts where day = '2026-11-26';
rollback;

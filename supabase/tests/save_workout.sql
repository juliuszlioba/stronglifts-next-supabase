-- Review Focus 2: saving the same workout id twice is one session, and the retry still succeeds.
-- Run after `pnpm supabase db reset`:
--   docker exec -i <db container> psql -U postgres -f - < supabase/tests/save_workout.sql
-- Expected: workouts_with_id = 1, total = 65, drafts = 0, and no errors.
\set ON_ERROR_STOP on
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

-- The email already has a dark background. Gmail mobile uses "light only"
-- to preserve authored colors, including dark text on lime controls.
-- https://developers.google.com/workspace/gmail/design/css
do $$
declare
  template text := pg_get_functiondef('private.workout_snapshot(jsonb,text)'::regprocedure);
  old_meta constant text := '<meta name="color-scheme" content="dark">';
  new_meta constant text := '<meta name="color-scheme" content="light only">';
begin
  if strpos(template, old_meta) = 0 then
    raise exception 'Unexpected color-scheme in private.workout_snapshot';
  end if;
  execute replace(template, old_meta, new_meta);
end;
$$;

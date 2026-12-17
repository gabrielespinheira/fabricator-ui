-- Whether the backend answers. The apps' home pages call it through the API,
-- so it proves the database, the API and the key the apps hold.
create function public.health()
returns boolean
language sql
stable
as $$ select true $$;

grant execute on function public.health() to anon, authenticated;

# Backend

[Supabase](https://supabase.com/docs) for __PROJECT_NAME__: Postgres, its API and Studio, configured in `supabase/`. Every app in `apps/` imports the database's types from here.

## Run it

```bash
__PM__ run dev:backend   # from the project root
```

It starts Supabase in Docker and applies `supabase/migrations`. The apps reach its API at http://127.0.0.1:__SUPABASE_API_PORT__, and Studio opens at http://127.0.0.1:__SUPABASE_STUDIO_PORT__.

The stack keeps running after you stop `dev`, so the next start is quick. `__PM__ run backend:stop` stops it; your data stays in its Docker volumes.

## Change the database

- Add a migration: `npx supabase migration new <name>` in this folder, write the SQL, then `npx supabase migration up`.
- `supabase/migrations/…_health.sql` holds `health()`, the function the apps' home pages call.
- `src/database.types.ts` types every table and function for the apps. Run `__PM__ run db:types` after each migration.

In an app, query through the client in its `lib/backend.ts`.

## Go to the cloud

Run `npx supabase link` in this folder, then `npx supabase db push`. Set each app's `BACKEND_URL` and `BACKEND_KEY` variables to the project's URL and publishable key.

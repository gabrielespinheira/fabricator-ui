# Backend

A [Hono](https://hono.dev) API for __PROJECT_NAME__, running on __RUNTIME_LABEL__. Every app in `apps/` calls it through the typed client in `src/client.ts`.

## Run it

```bash
__PM__ run dev:backend   # from the project root
```

It serves http://127.0.0.1:__API_PORT__ and reloads on every save. Set `PORT` to move it.

## Add routes

- `src/app.ts` holds the routes. Chain new ones onto `app` so the client sees their types.
- `src/server.ts` starts the server.
- `src/client.ts` is what the apps import: `createClient(url).health.$get()`.

There's no database yet: add the one you want, and keep its client in this package.

`cors()` accepts every origin, which suits local development. Name your apps' origins in `src/app.ts` before you deploy.

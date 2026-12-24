# Backend and a leaner scaffold in `create`

Status: built, preset held for a decision

## Goal and scope

`create` can scaffold a full-stack monorepo: the apps it already makes (web, mobile, desktop) plus one backend in `packages/backend`, sharing the monorepo's tooling (Vite+, Biome or ESLint + Prettier), task runner (Vite+ or Turborepo) and package manager. The first backends are **Convex**, **Supabase** and **Hono**. Each runs locally by default; the backend proves itself with one health function, and every app's home page shows whether it can reach it.

Every new project also gets fewer files to keep: no `CLAUDE.md`, no empty `.npmrc`, no `packages/typescript-config`, and lint rules from a maintained Oxlint preset in the one root `vite.config.ts` (see [Leaner scaffold](#leaner-scaffold)). The backend's package follows the same layout.

In scope:

- A Backend section on `/create`, the `--backend <convex|supabase|hono>` flag, the plan list, project tree and agent prompt.
- `packages/backend` per backend, its local runtime, root scripts, env wiring for every app, and the home-page status.
- Source and package distributions, every monorepo web framework (Next.js, Vite, TanStack Start, React Router, Astro), Expo, Electron and Tauri (desktop and mobile).
- Docs, changelog, the agent skill's setup reference and end-to-end scenarios.

Out of scope, each a later plan:

- Auth, data models beyond the health check, deployment and cloud linking (documented, not automated).
- Several backends in one project, and a field to name the package. The schema keeps one value now; a later change turns it into a list with names.
- Adding a backend to an existing project, and `apps add` wiring a new app to an existing backend. `apps add` in a backend monorepo prints a note naming the files to copy until then.
- Laravel (it is its own backend) and `project: existing`.

## Decisions

| Decision              | Choice                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project shape         | A backend always makes a monorepo. A web-only or Expo-only choice becomes a monorepo with `apps/web` or `apps/mobile` beside `packages/backend`.                                                                                                                                                                                                                                              |
| Backends              | Convex, Supabase, Hono. One per project.                                                                                                                                                                                                                                                                                                                                                      |
| Package               | `packages/backend`, named `@workspace/backend`, whatever the backend.                                                                                                                                                                                                                                                                                                                         |
| Convex runtime        | Self-hosted Convex in Docker (backend + dashboard containers), with `convex dev` pushing functions to it.                                                                                                                                                                                                                                                                                     |
| Supabase runtime      | The Supabase CLI's local stack in Docker (`supabase start`).                                                                                                                                                                                                                                                                                                                                  |
| Hono runtime          | Follows the package manager: Bun (`bun --hot`) with bun, Node (`@hono/node-server` + `tsx watch`) otherwise. No data layer.                                                                                                                                                                                                                                                                   |
| Starter               | One health function returning `true`. Each app's home page shows the result.                                                                                                                                                                                                                                                                                                                  |
| Auth                  | None, and no auth plan.                                                                                                                                                                                                                                                                                                                                                                       |
| `create` side effects | Writes files and installs packages only. It never starts containers, logs in or calls a vendor's cloud.                                                                                                                                                                                                                                                                                       |
| Containers            | Stay running after `dev` exits (Supabase's own convention). `backend:stop` stops them.                                                                                                                                                                                                                                                                                                        |
| Ports                 | Derived from the project name, so two projects run side by side. Printed in the summary and README.                                                                                                                                                                                                                                                                                           |
| Scaffold files        | New projects get no `CLAUDE.md`, no empty `.npmrc` and no `packages/typescript-config`: one root `tsconfig.json` that every workspace extends by relative path, as Vite+'s own monorepo template does.                                                                                                                                                                                        |
| Lint rules            | Vite+ projects take `@cloudflare/oxlint-config/vite-plus` through `lint.extends` in the root `vite.config.ts`. It is the preset `vp create`'s monorepo template uses, built on `@nkzw/oxlint-config` (React, React Compiler, jsx-a11y, import, promise, unicorn; errors only, type-aware) with stricter TypeScript safety. Pending your choice against `@nkzw/oxlint-config/vite-plus` alone. |
| Format style          | Keep the registry's style (`semi: false`, double quotes, `es5` commas, width 80) so app code matches the components `add` installs. Pending your choice against Vite+'s defaults.                                                                                                                                                                                                             |

## Expected behavior

### Choosing a backend

- `/create` shows a **Backend** section under **Apps**: one select with None (default), Convex, Supabase and Hono, each with a one-line description and logo. Choosing one:
  - turns a single project into a monorepo, and the project tree shows `packages/backend`;
  - adds an "Add the backend" step to the plan list, naming Docker for Convex and Supabase;
  - adds `--backend <name>` to the command.
- Choosing Laravel disables the select with a note that Laravel is its own backend. An existing project hides the section.
- `create my-app --backend supabase` without `/create` works the same. An unknown value fails with the list of valid ones. `--backend` with `--no-monorepo` or `-t laravel` fails with the reason.

### After `create`

The summary and README list the run commands:

| Command                              | What it does                                                                       |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| `<pm> run dev`                       | Starts the backend and the web app. With a mobile-only project, the backend alone. |
| `<pm> run dev:backend`               | The backend alone.                                                                 |
| `<pm> run dev:mobile`, `dev:desktop` | As today. They reach the backend that `dev` or `dev:backend` started.              |
| `<pm> run backend:stop`              | Stops the Convex or Supabase containers. Absent for Hono.                          |

Per backend, `dev:backend` does:

- **Convex:** checks Docker, starts the Compose project, waits until the backend answers, generates the admin key once into `packages/backend/.env.local`, then runs `convex dev` (watching `packages/backend/convex/`). The dashboard URL is printed.
- **Supabase:** checks Docker, runs `supabase start` (applying `supabase/migrations`), prints the Studio URL, then stays attached so the runner shows it as running; Ctrl-C leaves the stack up.
- **Hono:** starts the server in watch mode.

Docker missing or not running: the backend task exits non-zero with one line saying which, and how to fix it. Apps still start and show the unreachable state.

### The home page

Every app's home page gets a **Backend** status row under its existing content, using Fabricator components. The starter installs the button and spinner; a backend adds `badge` to the items `create` installs (package mode already ships it):

| State                              | Shown                                             |
| ---------------------------------- | ------------------------------------------------- |
| Checking                           | "Checking Convex…" with the spinner.              |
| Reachable                          | "Convex is running", success badge.               |
| Unreachable after 5 s, or an error | "Can't reach Convex. Run `<pm> run dev:backend`." |

The same component serves the website, Electron and Tauri windows (they render `apps/web`) and Tauri mobile. Expo gets the native equivalent.

## Technical approach

### Setup model (`packages/setup`)

- `setup.ts`: add `BACKEND_VALUES = ["none", "convex", "supabase", "hono"]`, a `BACKENDS` list (label, description, `needsDocker`), and `backend` in `projectSetupSchema` (default `"none"`). `resolveApps` treats `backend !== "none"` as a monorepo request: `project: "new"` becomes `"monorepo"`, and Expo-only keeps its `apps/mobile` monorepo instead of `EXPO_ONLY`. `normalizeProjectSetup` drops the backend for Laravel and existing projects. `hasRunnerChoice` and `hasToolingChoice` hold for backend monorepos.
- `cli-args.ts`: emit `--backend <name>`, and stop emitting `--no-monorepo` when a backend is set.
- `plan.ts`: a `scaffold-backend` step after the apps and before `configure-workspace`, and the backend's commands in `getNextSteps`.
- `tree.ts`: `packages/backend` and its main files, plus each app's `backend-status` file.
- `agent-prompt.ts`: the backend, its folder and the health function, so an assistant setting up by prompt does the same.

### Package layout

Templates live in `packages/cli/templates/backend-<name>/`, rendered like `mobile-tauri` (`renderTemplate` with `PACKAGE_MANAGER`, ports and names).

```
packages/backend/
  package.json            @workspace/backend; dev, stop, typecheck, lint scripts
  tsconfig.json
  scripts/dev.mjs         Docker check, start, wait, one-time setup, then the watcher (Convex, Supabase)
  scripts/stop.mjs
  .env.example            committed; .env.local is gitignored
  README.md
  convex/                 Convex: health.ts, schema.ts, _generated/ (committed, per Convex's guidance)
  docker-compose.yml      Convex: backend + dashboard, pinned image tags, derived ports
  supabase/               Supabase: config.toml (project_id, derived ports), migrations/0001_health.sql, seed.sql
  src/database.types.ts   Supabase: generated types; `db:types` regenerates them
  src/index.ts            Hono: app with cors() and GET /health; exports `type AppType`
  src/client.ts           Hono: `createClient(url)` wrapping `hc<AppType>`
```

Scripts are plain `.mjs` so they run under Node or Bun without a TypeScript loader.

|          | Health function                                                   | Client in apps                                                                   |
| -------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Convex   | `health.check` query returning `true`                             | `ConvexReactClient` + `ConvexProvider` in the root, `useQuery(api.health.check)` |
| Supabase | Postgres `public.health()` returning `true`, executable by `anon` | `createClient<Database>(url, key)` from `@supabase/supabase-js`, `rpc("health")` |
| Hono     | `GET /health` → `c.json(true)`                                    | `createClient(url).health.$get()` from `@workspace/backend/client`               |

Supabase's check calls the database through PostgREST, so it proves the whole stack, not just the gateway. The web client uses `@supabase/supabase-js` directly: with no auth there is no need for `@supabase/ssr`.

### Env wiring

Each app gets `src/lib/backend.ts` (or the framework's equivalent) exporting the backend URL (and the Supabase key), reading its own prefix:

| App                                                 | Prefix         |
| --------------------------------------------------- | -------------- |
| Next.js                                             | `NEXT_PUBLIC_` |
| Vite, TanStack Start, React Router, Tauri renderers | `VITE_`        |
| Astro                                               | `PUBLIC_`      |
| Expo                                                | `EXPO_PUBLIC_` |

Built differently (2026-12-17): apps get no `.env` files. Each `lib/backend.ts` reads its public variable and falls back to the local URL (and, for Supabase, the local publishable key), so apps start without waiting on the backend and the templates' `.env*` ignore never hides a committed example.

- URLs are known from the derived ports.
- Convex's client needs only the URL. The admin key stays in `packages/backend/.env.local`, written once on the first `dev:backend`.
- Supabase uses the local **publishable** key (`sb_publishable_…`), which the CLI hardcodes for every local stack, instead of the legacy anon JWT. `dev:backend` compares it with `supabase status -o env` and prints the stack's key if they ever differ.
- Convex's client is created on first use (`getConvex()`) and isn't mounted as a provider; the README says how to add `ConvexProvider` for `useQuery`. React Native polyfills Web Crypto from `expo-crypto`, which Convex otherwise replaces with `Math.random()`.
- Astro's client starts with `/// <reference types="astro/client" />`: `.astro/` types `import.meta.env` only after the first `astro dev`.
- The status has four states: checking, running, failing (answers, but not `true`) and unreachable (no answer within 5 seconds). Hono and Supabase poll every 5 seconds until running, then stop; Convex's subscription updates live.

Reaching the host from a device: the Expo app swaps `localhost` for the host in `Constants.expoConfig.hostUri` (Metro's address, valid on simulators, emulators and devices on the LAN). The web helper swaps it for `location.hostname` when the page isn't served from localhost, which covers Tauri mobile's dev server on the LAN.

### Ports

`backendPorts(name)` in `packages/setup` hashes the project name into one of 40 slots and returns every port the backend binds. Convex: backend, site proxy, dashboard. Supabase: API, DB, shadow DB, Studio, the email tester, analytics, pooler (every port key in `config.toml`). Hono: one port. Slots never overlap the defaults the apps use (Next 3000, Vite 5173, Expo 8081, Tauri 1420–1422).

### Root scripts and tooling (`packages/cli`)

- `tooling.ts` `buildDevScripts`: add the backend to `dev` (`vp run --parallel --filter web --filter backend dev`, `turbo run dev --filter=web --filter=backend`), plus `dev:backend` and `backend:stop`. Turborepo marks the backend's `dev` persistent and uncached.
- `getRegistryPaths` stays as is; generated backend files join the format and lint ignores (`getGeneratedPaths`: `packages/backend/convex/_generated`, `packages/backend/src/database.types.ts`) in Vite+, Biome and Prettier. Without it, the first `convex dev` rewrote the committed `_generated` files.
- `workspace-config.ts`: the workspace globs already include `packages/*`. No build-script approval: Supabase CLI 3.7.0 ships its binary as optional platform packages and has no postinstall.
- `steps.ts`: a `scaffoldBackend` step renders the template, writes env files and each app's status file, mounts the provider (Convex only) through the existing `mount/root.ts`, and adds the status row to each home page (`mount/pages.ts` for source, `package-scaffold.ts` and `package-native.ts` STARTERs for package mode).
- `project-docs.ts`: the README gains a Backend section (commands, ports, dashboard/Studio URL, moving to the cloud). AGENTS.md says where backend code lives.
- `flags.ts` / `create.ts`: the `--backend` option, validated against `BACKEND_VALUES`, with the conflict errors above. The interactive prompt asks for the backend after the apps.

### Pinned versions

Convex's backend and dashboard image tags, the `convex`, `supabase` (CLI), `@supabase/supabase-js`, `hono`, `@hono/node-server` and `tsx` versions join the CLI's pinned versions, and `docs/MAINTAINING.md` lists them with the other bumps.

### Leaner scaffold

A Vite+ monorepo's root holds `.gitignore`, `AGENTS.md`, `DESIGN.md`, `README.md`, `package.json`, `tsconfig.json`, `vite.config.ts` and the lockfile, plus `bunfig.toml` only for Expo on Bun (its hoisted linker). The reference is Vite+'s own `templates/monorepo` (vite-plus 1.10.0): a root `tsconfig.json`, no config package, lint rules from a preset package. What goes, and from where:

| File                                                                                                                                                                               | Comes from                                                                                                                                           | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Why it's safe                                                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE.md` (`@AGENTS.md`)                                                                                                                                                         | `mergeClaudeImport` in `packages/setup/src/agent-files.ts`, via `project-docs.ts`, when Claude Code is an assistant                                  | Not written for new projects. A project that already has a `CLAUDE.md` keeps getting the import, since Claude Code reads `AGENTS.md` only when no `CLAUDE.md` exists. `.claude/skills/fabricator` stays.                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Claude Code 2.1.277 reads `AGENTS.md` as project instructions when there is no `CLAUDE.md` (fact 6). Relay's own repo has no `CLAUDE.md` and Claude Code loads its `AGENTS.md`.                                                           |
| `.npmrc`                                                                                                                                                                           | shadcn's `--monorepo` template, 0 bytes                                                                                                              | Deleted after `shadcn init` when empty; kept if it has content.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | An empty file configures nothing for any package manager.                                                                                                                                                                                 |
| `packages/typescript-config/` (`base.json`, `nextjs.json`, `react-library.json`, `package.json`, `README.md`) and `@workspace/typescript-config` in the root, web and UI manifests | shadcn's `--monorepo` template; `create` already rewrites two of its files (`buildReactLibraryTsconfig`, `buildNextWorkspaceTsconfig` in `steps.ts`) | Folded into the root `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `isolatedModules`, `moduleDetection`, `skipLibCheck`, `resolveJsonModule`, `esModuleInterop`, ES2022 target, ESNext + Bundler resolution, `noEmit`, DOM libs, with `include` limited to root files (`vite.config.ts`, `scripts`). `apps/web` extends `../../tsconfig.json` and keeps Next's plugin, `jsx: preserve`, `allowJs`, `paths` and `include`; `packages/ui` adds `jsx: react-jsx` and `noUncheckedSideEffectImports: false`; `packages/backend` extends it as is; Expo keeps `expo/tsconfig.base`. `declaration` and `declarationMap` go: nothing in the workspace emits. | Every workspace is bundled (Next, Vite, Expo, Tauri), so one Bundler-resolution base fits all, and a relative `extends` needs no package. `workspace-config.ts` and `add` accept both layouts, so projects made before this keep working. |

`vite.config.ts` (`buildViteConfig` in `tooling.ts`):

- **Rules from a preset.** `lint: { extends: [preset], env: preset.env, ignorePatterns, options: { typeAware: true, typeCheck: true } }`, with the preset pinned in `TOOLING_VERSIONS` and listed in `docs/MAINTAINING.md`. Rule changes then arrive as a dependency bump instead of edits to every project's config. Next.js apps get an override on `apps/web/**` that adds the `nextjs` plugin, which neither preset enables.
- **Ignores that `.gitignore` doesn't already cover.** `vp fmt` and `vp lint` skip `.gitignore`d paths (tested 2026-12-17 on vite-plus 1.10.0), and the generated `.gitignore` files cover `.next`, `dist`, `build`, `.turbo`, `.expo`, `ios` and `android`. The config keeps the registry paths and only the framework folders a chosen template doesn't ignore (`.astro`, `.output`, `.react-router`, `.tanstack`, checked per framework).
- **Format** keeps the registry's style and Tailwind class sorting; `fmt` and `lint` share one ignore list.
- **Clean from the first run.** `create` ends with `vp check --fix`, so the first `vp check` reports nothing, and the end-to-end scenarios assert zero findings.
- **Owned by the project after `create`.** `add` and `update` never rewrite `vite.config.ts`; the comment above the registry paths says what `add` relies on.

Biome and ESLint + Prettier stay as they are; this section changes the Vite+ path only.

### Facts to confirm before building

These change the approach if wrong, so the first task checks them:

1. `convex codegen` can produce `_generated/` with no running deployment; otherwise the template commits `_generated/` rendered for the pinned Convex version.
2. The self-hosted backend's admin-key script name and Compose service names in the pinned image.
3. The Supabase CLI still uses a fixed local JWT secret, so the anon key is known before first start.
4. `vp run --parallel` with two filters keeps both persistent tasks attached (the desktop script already does this for `web` + `desktop`).
5. Convex's React client and `hc` work in Expo SDK 58 without polyfills.
6. Claude Code reads `AGENTS.md` when no `CLAUDE.md` exists: the version it starts in (reported as 2.1.277), whether a feature flag or the `/config` "Project instructions" setting can turn it off, and what Bedrock, Vertex and Foundry deployments do. Confirm on [the memory docs](https://code.claude.com/docs/en/memory); if it isn't on by default, keep writing `CLAUDE.md`.
7. The preset passes on every generated project: run `vp check` with it on each framework, Expo and both desktop shells, and count findings in template code. More than a few overrides means the template code changes or the preset does.
8. In a Vite+ `lint.overrides` entry, `plugins` adds `nextjs` without dropping the preset's plugins (Oxlint's top-level `plugins` replaces the base set).
9. Each web framework's template `tsconfig.json` and `.gitignore`, so the folded `tsconfig.json` and the trimmed ignore list hold for Vite, TanStack Start, React Router and Astro, not only Next.js.

Answers (2026-12-17, spikes in `tmp/backend-spikes`):

1. No: `convex codegen` needs a deployment. The template commits `_generated/` from Convex 1.52.0, kept out of formatting so `convex dev` rewrites it byte for byte.
2. `./generate_admin_key.sh` in the `backend` service; services `backend` and `dashboard`. `convex.json` turns off the CLI's own `AGENTS.md`/`CLAUDE.md` (`aiFiles.enabled: false`).
3. Yes, and the publishable key is fixed too; the apps use it.
4. Yes: `vp run --parallel --filter web --filter @workspace/backend dev` keeps both attached, and Turborepo's `--filter` pair does too.
5. Hono's `hc` works as is. Convex works, but warns and uses `Math.random()` without Web Crypto, so the native client polyfills it from `expo-crypto`.

## Implementation

- [x] Spike the facts above in `tmp/` and record the answers in this plan (1–6 above; 7 below; 8 and 9 wait on the preset).
- [x] Leaner scaffold: no `CLAUDE.md` for new projects (the Next.js template's bare `@AGENTS.md` file is removed; a `CLAUDE.md` with content keeps the import), the empty `.npmrc` removed, `packages/typescript-config` folded into the root `tsconfig.json` that `apps/web` and `packages/ui` extend. Only the template's exact files fold; anything else keeps the package. `add` works on the folded layout (checked with `add card`).
- [ ] `vite.config.ts` preset: **held for a decision.** With `@cloudflare/oxlint-config` 0.3.0 on a Next.js + Expo + Electron project, a clean run needs `curly`, `import/no-namespace`, `typescript/array-type`, `import/consistent-type-specifier-style` and `@nkzw/no-instanceof` off, `.claude/**` and `.agents/**` ignored, a CommonJS override for `no-require-imports` (`metro.config.js`, `preload.cjs`), and code changes in registry-mounted files (`sound-effects.tsx`: `prefer-set-has`, `no-unsafe-type-assertion`; native `app-shell-root.tsx`: `no-unnecessary-type-assertion`) and the desktop template (`main.mjs`: `prefer-import-meta-properties`; `dev.mjs`: `no-promise-executor-return`). That is past fact 7's "more than a few overrides". The ignore list also stays: Vite+ skipping `.gitignore`d paths was tested on 1.10.0, and the CLI pins 1.8.0.
- [x] Setup model and its tests.
- [x] CLI flag and prompt, with `flags.test.ts`.
- [x] Backend templates with `dev.mjs`/`stop.mjs`, pinned versions and README.
- [x] `scaffoldBackend` step: template, root scripts, ignore lists (no env files; see Env wiring).
- [x] App wiring: `lib/backend.ts` and `backend-status` per framework, web and native, source and package modes; Expo and web host rewrite. No Convex provider (see Env wiring).
- [x] Project docs: README layout line, AGENTS.md pointer.
- [x] `/create`: Backend section, plan list, tree and command preview; hidden for existing projects.
- [x] End-to-end scenarios: `backend-convex`, `backend-supabase`, `backend-hono`, `backend-hono-node` (npm, Vite), `backend-mobile-only`.
- [x] Docs: `docs/CLI.md`, `docs/MAINTAINING.md`, `cli.mdx`, installation page, skill CLI reference, CLI README.
- [x] Changelog section in `unreleased.mdx`.
- [x] Run the checks in the Definition of Done and record results here.

Checks (2026-12-17): `bun run check` passes (31 tasks). `bun run test` passes except `markdown-corpus.test.ts`, which reads every Markdown file under the checkout and fails on a third-party README in another session's `tmp/relay-review/.cache`. `bun run rebrand --check` passes. `test:e2e`: the five `backend-*` scenarios pass, Convex and Supabase with Docker; with the rebuilt CLI, `monorepo-web`, `tooling-biome`, `desktop-only`, `monorepo-grow`, `package-mixed`, `next-monorepo-init`, `backend-convex` and `backend-mobile-only` pass. `monorepo-bun-tauri` passes with the new no-`CLAUDE.md` and no-`typescript-config` assertions. `monorepo-pnpm-electron` skips here, since corepack refuses pnpm inside this Bun repository.

Checked by hand (2026-12-17), each project created with the local CLI and registry:

- Hono, Bun, Next + Expo + Electron: running, unreachable when stopped, recovers without a reload.
- Convex, Next + Expo: Docker up, admin key written once and reused, dashboard opens signed in, home turns "isn't healthy" live when `health.ts` returns false; iOS simulator shows "Convex is running".
- Supabase, Next: migration applied, `db:types` leaves no diff, Ctrl-C leaves the stack up, `backend:stop` stops it.
- Hono on Node with pnpm, Turborepo and ESLint + Prettier, Vite; Hono with Astro, TanStack Start, React Router; package distribution; Expo alone on the simulator.

Found and fixed on the way: the generated Convex client used an API `ConvexReactClient` lacks; the format step rewrote Convex's `_generated`; Astro's `import.meta.env` was untyped before the first `astro dev`; Supabase printed raw JSON; package mode's `vite.config.ts` failed its own type check (an untyped empty list, before this work too); the status row doubled the package scaffold's gap.

## Acceptance Criteria

| Observable outcome                                     | Verification                                                                                                                                                                                                          |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend choice forces a monorepo                       | `setup.test.ts`: `project: "new"` + Convex resolves to a monorepo; Expo-only + Hono resolves to a monorepo with `apps/mobile` and `web: false`.                                                                       |
| Invalid combinations rejected                          | `setup.test.ts`: Laravel and existing drop the backend. CLI: `create x --backend supabase --no-monorepo` and `-t laravel --backend convex` exit 1 with the reason; `--backend firebase` lists the valid values.       |
| Page and CLI agree                                     | `flags.test.ts` parses the command `/create` writes for each backend. On `/create`, choosing Supabase shows `--backend supabase`, `packages/backend` in the tree and the plan step naming Docker.                     |
| `create` has no side effects beyond files and installs | Run `create` with Docker stopped and no network to Convex/Supabase cloud (registry and npm reachable): it completes, no containers exist afterwards, no login prompt.                                                 |
| Each backend scaffolds and builds                      | E2E `backend-*`: every app and `packages/backend` typecheck, lint, format-check and build with Vite+ and with Turborepo + ESLint.                                                                                     |
| Convex end to end                                      | With Docker running: `dev` starts, admin key is written once (second run doesn't regenerate), dashboard URL printed, web home shows "Convex is running"; editing `health.ts` to return `false` updates the page live. |
| Supabase end to end                                    | With Docker running: `dev` applies the migration, Studio URL printed, `rpc("health")` returns `true`, home shows "Supabase is running". Ctrl-C leaves containers up; `backend:stop` stops them.                       |
| Hono on both runtimes                                  | bun project runs `bun --hot`; npm project runs `tsx watch`; both answer `GET /health` with `true`, and the home page shows it. Editing the route reloads without restarting the app.                                  |
| Docker missing                                         | Stop Docker, run `dev` in a Convex project: the backend task exits with the one-line message; the web app starts and shows the unreachable state after 5 s.                                                           |
| Every app reaches the backend                          | Manual: Next web in the browser, Electron window, Tauri desktop window, Expo on iOS simulator and Android emulator, Tauri mobile on iOS simulator all show the running state.                                         |
| Two projects side by side                              | Create two Supabase projects with different names and run both `dev`s: no port conflict, each page shows its own backend.                                                                                             |
| Package distribution                                   | E2E `package-next` variant with `--backend hono`: the package STARTER shows the status row and builds.                                                                                                                |
| Home page UI                                           | In the running site's scaffolded app: checking, running and unreachable states in light and dark, at phone and desktop widths, keyboard reachable, axe clean. Screenshots attached.                                   |
| `/create` UI                                           | Backend section in light and dark, phone and desktop widths, keyboard only, axe clean; before/after screenshots at matching viewports.                                                                                |
| A new project holds only the files it needs            | E2E, every scenario: no `CLAUDE.md`, `.npmrc` or `packages/typescript-config`, and no `@workspace/typescript-config` in any manifest; the root lists only the files in [Leaner scaffold](#leaner-scaffold).           |
| Lint and format are clean from the start               | E2E, every scenario with Vite+: `vp check` passes with zero findings right after `create`, with the preset in `vite.config.ts`.                                                                                       |
| Claude Code still reads the project's instructions     | Manual: open a generated project in Claude Code at the version from fact 6; `/memory` lists `AGENTS.md`.                                                                                                              |
| Older projects keep working                            | `add` on a project made by the current release (with `packages/typescript-config`) still types the UI package; unit tests cover both layouts.                                                                         |

## Definition of Done

Every task above is checked, every criterion verified, and:

- `bun run check` and `bun run test` pass.
- `bun run test:e2e --only backend-convex,backend-supabase,backend-hono,backend-hono-node,backend-mobile-only,package-next` passes with `bun run dev` and `bun run cli:build`, Docker running for the end-to-end parts.
- The local CLI works against the local registry: `FABRICATOR_REGISTRY_URL=http://localhost:4000 bun run cli create … --backend <name>`.
- Generated Expo and desktop apps checked by hand (`docs/CLI.md` Done when).
- `/create` checked in the running site per `AGENTS.md`'s UI line.
- `unreleased.mdx` has the section; `docs/CLI.md` and `docs/MAINTAINING.md` are updated.

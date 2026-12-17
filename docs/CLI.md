# CLI and project setup

The `fabricator-ui` CLI (`packages/cli`), the shared setup model (`packages/setup`) and the site endpoints that feed them: `/init`, `/init/app-shell` and the `/create` page. Plan: [`plans/get-started-and-cli.md`](plans/get-started-and-cli.md).

## The CLI

- It wraps `shadcn`: resolves the pinned package, runs it as a child with `process.execPath`, forwards arguments, stdio and exit codes, and adds Fabricator defaults (init URL, `@fabricator` resolution, `doctor`).
- **React registry logic stays in shadcn.** Resolution, file writing and transforms for web and React Native stay there.
- **`create` and `init`'s setup flags run a plan.** `planSetup` in `packages/setup` lists the steps and `src/setup/steps.ts` does them. Each step checks whether its work is already there, so rerunning a failed command resumes it. Child output goes to a log file; `--verbose` streams it. A new choice goes in `packages/setup` first.
- **Root-file edits** (`src/mount/`) know one exact shape each and return `null` for anything else, so the CLI prints the snippet instead of guessing at someone's code.
- **`update`** (alias `upgrade`) reads every `@fabricator-ui/*` dependency in the project, or in a monorepo's root, `apps/*` and `packages/*`, compares the installed version with npm's `latest` (`src/update/`), bumps the outdated ones per folder with the project's package manager, then overwrites the copy-in components through `shadcn add`. It keeps exact pins exact and `^`/`~` ranges as ranges, never downgrades, and leaves `workspace:`, `catalog:`, `file:` and tag versions alone.
- **Monorepos** follow `src/setup/workspace-config.ts` and `src/utils/workspace.ts`; `add` keeps an existing monorepo in step. `create` folds the Next.js template's `packages/typescript-config` into a root `tsconfig.json` (`ROOT_TSCONFIG`: bundler resolution, `ESNext`, `DOM` and `DOM.Iterable`, no emit) that `apps/web` and `packages/ui` extend with `../../tsconfig.json`, since the template's NodeNext base fails the registry's extensionless imports and Vite+ type-checks in `vp check`. It folds only the template's own files; anything else keeps the package, typed the same way (`buildReactLibraryTsconfig`, `buildNextWorkspaceTsconfig`). Nothing else reads the package by name, so projects made before still work.
- **Bundle:** `dependencies` stay external; `@fabricator-ui/setup` is bundled. `scripts/build.ts` copies `templates/`, `skills/fabricator` and the root `DESIGN.md` into `dist/`.
- **Project docs.** New scaffolds get a root `README.md` with the project name, run commands and component setup, plus `DESIGN.md` and a concise Fabricator section in `AGENTS.md`. The CLI merges that section beside template guidance, such as Next.js's block. New projects get no `CLAUDE.md`: Claude Code reads `AGENTS.md` when there is none (v2.1.277 and later, by default), and the Next.js template's bare `@AGENTS.md` file is removed. A `CLAUDE.md` with content of its own gets the import, since it hides `AGENTS.md`. The monorepo template's empty `.npmrc` is removed too. A backend adds a layout line to the README and, in `AGENTS.md`, a pointer to `packages/backend/README.md` (and Convex's own docs for Convex). The skill and MCP server remain optional. `init` on an existing project and `agents add` preserve its root docs.
- **Expo setup** (`writeNativeEnvironment` in `src/utils/native.ts`) adds Uniwind to the stylesheet and Metro config, writes a `uniwind-types.d.ts` stub until Metro's first start writes the full one, so React Native's `className` props type-check from the first commit, and adds `DOM.Iterable` to a tsconfig on Expo's base. npm monorepos align the installed app's keyboard controller, Reanimated, worklets and SVG with the SDK's versions at the workspace root.
- **Scaffold formatting.** Biome and Vite+ format the generated project after its docs are written and before the first commit. Vite+'s pass also applies lint autofixes, and Oxlint's `no-useless-spread` drops the spread from `[...text.slice()]`: registry code never spreads a lone string method call. Both configs keep the folders `add` and `update` write (`getRegistryPaths` in `src/setup/tooling.ts`: `packages/ui/src`, and the mobile app's `src/components/ui`, `src/lib`, `src/hooks` and `src/global.css`) out of formatting and linting, so a project's own style and rules never rewrite installed code and an update replaces exactly what it wrote. The generated React Router and Expo ESLint configs also ignore the files the CLI installs into their respective UI targets. A new place `add` writes to joins that list.
- **Agent skill.** `skills/fabricator/SKILL.md` holds the design process, the house rules and the routing. Design references sit beside it (`patterns.md`, `asking.md`, `components.md`, `states.md`, `app-shell.md`, `platforms.md`, `foundations.md`, `design-md.md`), wireframes in HTML in `wireframes.md` with the generated element reference in `wireframes/elements.md`, custom icons in `custom-icons.md` with `icons.mjs` (find, export, build, preview) and the project spec `assets/ICONS.md`, the visual loop in `refine.md` (its judge reads `judge.md`, its page probe is `probe.js`, and `shift.md` records layout shift with `shift.js`), verified layout code in `recipes/`, API rules in `rules/`, and the CLI, MCP, registry and theming references in `setup/`. Keep it portable, with local files as the entry point, and its tables unpadded: it is read by the token. CLI examples request `fabricator-ui@latest` through the project's package runner. Render a recipe at 390 and 1440px in both themes before changing it. A new component gets a line in `components.md` (`apps/web/lib/skill-catalog.test.ts`), links are checked by `skill.test.ts`, and behaviour changes update `evals/evals.json`. The skill and `DESIGN.md` state the same rules; change both together. Keep `AGENTS.md` concise and `DESIGN.md` within one agent read (about 25,000 tokens).
- **`html`** writes wireframe pages for `@fabricator-ui/html` (`src/commands/html.ts`, `src/utils/html.ts`): `html new <file>` writes a starter page whose script tag pins the CLI's own version on jsDelivr, with a check that shows a message when the script can't load; `--block <name>` starts from a block. `docs <name> --html` prints an item's snippets from the package's `snippets/index.json`. `FABRICATOR_HTML_URL` points both at a local `packages/html/dist` (served over http) while developing.
- **Runtime:** Node ≥ 22.12 (commander 15 is ESM only and loads through `require(esm)`), ESM, Node APIs only, so it runs the same under `npx`, `pnpm dlx`, `yarn dlx` and `bunx`.
- Bumping the pinned `shadcn` is its own change, verified by the e2e matrix.

## Tauri mobile

`create --mobile-runtime tauri` creates a Vite monorepo with the renderer in `apps/web` and a Tauri host in `apps/mobile`. It defaults to Vite, accepts `--no-web` and can run alongside either desktop host. It works with both source and package installs. `--mobile` keeps its Expo behavior.

`apps add mobile tauri` adds the host to an existing Fabricator React + Vite monorepo. It adds a Vite profile on port 1422 and builds into `apps/mobile/dist`. Run `init:mobile:ios` or `init:mobile:android` from the root after setting up the platform toolchain. Then run `dev:mobile:ios`, `dev:mobile:ipad` or `dev:mobile:android`. See [platforms](PLATFORMS.md#tauri-mobile) and the [implementation plan](plans/tauri-mobile.md).

The Get started selector is available in development. Set `FABRICATOR_TAURI_MOBILE_SETUP=1` for production after the matching CLI is published and its fresh-install checks pass.

## Backend

`create --backend <convex|supabase|hono>` adds one backend in `packages/backend` (`@workspace/backend`) and always makes a monorepo; Laravel and existing projects can't take one. `packages/setup/src/backend.ts` holds what the CLI and the page share: each project's ports (a hash of its name picks one of 40 slots from 21000, so two projects run side by side), the public variable prefixes and the local defaults. `src/setup/backend.ts` writes the package from `templates/backend-<name>` (tokens `__NAME__`), the root scripts and each app's wiring.

- **Local first.** Convex runs self-hosted in Docker (`docker-compose.yml`, the backend and dashboard images pinned to one commit); `scripts/dev.mjs` generates the admin key once into `.env.local`. Supabase runs the CLI's Docker stack from `supabase/config.jsonc`. Hono runs on Bun with `bun --hot` when the package manager is Bun, otherwise on Node with `tsx watch`. `create` writes files and installs; it starts no containers and logs in nowhere.
- **Scripts.** The root's `dev` starts the web app and the backend together (`dev:backend` alone, `backend:stop` stops the Docker stack). Without a web app, `dev` is `dev:backend`.
- **Apps.** Each app gets `lib/backend.ts` (the client, its URL from `<PREFIX>BACKEND_URL` with the local URL as the default, rewritten to the dev host for phones) and `components/backend-status.tsx`, a status row on the home page: running, failing or unreachable. Apps read no `.env` file. Convex's client is made on first use and isn't mounted as a provider; React Native gets Web Crypto from `expo-crypto`. Astro's client references `astro/client`, which types `import.meta.env` before the first `astro dev`.
- **Generated files** (`convex/_generated`, `src/database.types.ts`) are committed and kept out of formatting and linting (`getGeneratedPaths` in `src/setup/tooling.ts`), so `convex dev` and `db:types` leave a clean tree.
- **Versions** are in `BACKEND_VERSIONS`; see [maintaining](MAINTAINING.md).
- `apps add mobile` in a backend monorepo doesn't wire the new app yet; it prints a note.

## React package setup

`init --distribution package` installs `@fabricator-ui/react` into a Next.js App Router or Vite React app and wires its compiled CSS when the entry is recognizable. In an existing monorepo, pick a web workspace with `--cwd`. `create <name> --distribution package` scaffolds a Next.js or Vite renderer for web and desktop, an Expo app, or both. Electron and Tauri share `@fabricator-ui/react` from `apps/web`. Expo gets `@fabricator-ui/react-native`, a Uniwind stylesheet and the packaged `FabricatorRoot` in `apps/mobile`. Existing supported Expo apps can also opt in with `init --distribution package`. `--look` writes app-owned CSS variables. Package setup uses Base UI and Fabricator Icons. The App Shell and sounds are on by default, as in source mode: `create` fetches `/init/app-shell?distribution=package` (the same item, its `@/registry/...` imports rewritten to package subpaths by `app/(view)/app-shell/_lib/package-item.ts`) and writes `app-shell-layout.tsx` and `app-shell-root.tsx` into the app's `components` folder, then mounts `AppShellRoot` and `SoundEffects` (from the package) in the root layout. Web package apps the CLI creates get Tailwind CSS 4 with `@import "@fabricator-ui/react/tailwind.css"` after `tailwindcss`; `init` adds that import when the app's stylesheet loads Tailwind, `styles.css` otherwise, and skips the shell with a note when there is no Tailwind for its files. Expo package apps pin only the required peers and the optional native modules their starter imports.

Use component subpaths such as `@fabricator-ui/react/button`. In a package app, `add` reads the installed package's `exports`, so it knows every component that version ships without a CLI release; it prints the imports and, for Expo, installs missing optional native peers from the package's `fabricator.peers` at the versions in its `devDependencies`. `update` bumps the packages to their latest npm versions. Copy-in remains the default, including blocks and examples. A package-only project can set up copy-in explicitly with `init --distribution source`; an existing `components.json` continues to route `add`, `apply` and `update` to the registry.

Get started always shows both install methods. Copy-in is the default. The wizard and CLI share `getPackageSetupError` to explain why a project cannot use package setup.

## `/init`

`app/(app)/(create)/init/route.ts` returns the `registry:base` payload (`registry/fabricator-init.ts`).

- `config.registries` writes `@fabricator` into the project's `components.json`; `config.style` is always an id the shadcn CLI engine accepts (contract 2).
- Defaults to Fabricator Icons. `iconLibrary=<name>` or a shadcn preset code opts out (`usesFabricatorIcons`); `config.iconLibrary` stays a real shadcn library either way.
- Takes a look (`registry/fabricator/look.ts`): `surface`, the six colour roles as `<hue>_<chroma>`, `shape=<rounded|pill>` (`registry/fabricator/radius.ts`; Squircle is `DEFAULT_LOOK`'s shape, so no `shape` means Squircle's vars over the compiled Rounded styles), `motion=<speed>`, `density=<compact|spacious>`, `loader=blueprint` (`registry/fabricator/loader.ts`), layered on the Fabricator palette.

## `/init/app-shell`

`app/(app)/(create)/init/app-shell/route.ts` returns a `registry:block` with an App Shell written from the option cards' choices (`app/(view)/app-shell/_lib/app-shell-source.ts`), using the public component API.

- A new option or part gets a branch in `app-shell-source.ts` and `app-shell-source-native.ts`, and a place in the layout in `registry/fabricator/app-shell-options.ts` (everywhere, then Desktop, then Mobile); a test fails until it has one.
- `framework=<name>` adds `app-shell-root.tsx`, the router adapter (`app-shell-root-source.ts`), and picks the storage. `desktop=<electron|tauri>` uses the `desktop-window` item. `platform=native` serves the React Native version.
- A card inside a running shell passes `platform` and shows only what that shell can preview; `/create` passes none.
- The cards' command names `app-shell` as well as the URL, because `add` ensures the `@fabricator` registry only when a Fabricator name is present.
- `demos/react-native/src/shell-options-model.ts` uses the same option names, and a test reads its command back through the endpoint's parsers.

## `/create`

The Get started page (`app/(app)/(create)/create/`): project, look, App Shell and extras on the left, the result and the one install command on the right.

- Choices are URL state (`setupParsers` in `(create)/lib/setup.ts`, `playgroundParsers` for the shell); the look lives in the site settings.
- `toProjectSetup` turns them into a `@fabricator-ui/setup` setup: `toCliArgs` writes the command, `planSetup` the steps, `getAgentPrompt` the prompt for an AI agent to finish setup. A new manual step after the command goes in the prompt too.
- The Look step previews real blocks (`create/_components/look-preview.tsx`) through `BlockBrowser` at `/view/<base>-fabricator/<block>` for the project's base. The open block is URL state (`block`). The blocks follow the site settings the step changes.
- The shell preview is an iframe (`/create/preview`, `(create)/lib/shell-preview.ts`) drawn at the size the project leads with (`getPreviewSize`) and scaled into the column (`getPreviewLayout`); a browser draws at 1280px unless the column is phone-wide. Its Overview and Settings pages are `FinanceOverview` and `SettingsGeneral` from the compiled blocks (`create/preview/_components/preview-pages.tsx`); the other pages are placeholders.
- What the Shell step offers follows the project: `getHiddenShellOptions`, `getShellOptionNotes`.
- `packages/cli/src/setup/flags.test.ts` parses every written command with the real program, so the site and the flags can't drift.

## Done when

- [ ] `bun run test:e2e` passes when install behaviour, the CLI or `/init` changed. It needs `bun run dev` running and `bun run cli:build`; `--only <scenarios>` and `--keep` narrow and keep runs.
- [ ] The local CLI works against the local registry: `FABRICATOR_REGISTRY_URL=http://localhost:4000 bun run cli <command> -c <app>`.
- [ ] Generated Expo and desktop apps were checked by hand when their templates or setup changed.
- [ ] A change to a backend template or its wiring passes the `backend-*` e2e scenarios, and with Docker running, Convex and Supabase start and answer `true`.

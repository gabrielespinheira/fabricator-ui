# Fabricator CLI Reference

Configuration is read from `components.json`.

> **Runner:** Always use `fabcli@latest` with the project's package runner: `npx fabcli@latest`, `pnpm dlx fabcli@latest`, `yarn dlx fabcli@latest`, or `bunx --bun fabcli@latest`. Pick it from the lockfile. Examples use `npx`; substitute the right runner.

> **Version:** Check the latest CLI's `--help` for available flags; published releases may have changed since this reference was written. The CLI auto-detects the package manager from the project's lockfile; there is no `--package-manager` flag. Run `npx fabcli@latest <command> --help` when in doubt.

## Contents

- Commands: create, init, apply, add (dry-run, smart merge), apps, auth, agents, update, search, view, docs, diff, info, doctor, mcp
- Global options and environment
- Templates: next, vite, start, react-router, astro, laravel
- Presets: named, code, URL
- Switching presets

---

## Commands

### `create`: Create a project or monorepo in one command

```bash
npx fabcli@latest create [name] [options]
```

Creates the app, installs the look and components, adds the App Shell and sounds to the root layout, and sets up AI assistants. Prefer it for a new project: it needs no follow-up commands or file edits. Pass `--yes` when running without a person, and use `--dry-run --json` to read the plan first.

| Flag                                                                                                     | Short | Description                                                                                                                                                                                                                                                        |
| -------------------------------------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--template <framework>`                                                                                 | `-t`  | `next` (default), `vite`, `start`, `react-router`, `astro`, `laravel`, `expo`                                                                                                                                                                                      |
| `--base <base>`                                                                                          | `-b`  | `base` (Base UI, default)                                                                                                                                                                                                                                          |
| `--no-monorepo`                                                                                          |       | One app in one folder. The default is a monorepo: `apps/web` and `packages/ui`                                                                                                                                                                                     |
| `--no-web`                                                                                               |       | No website. `--mobile` alone is a plain Expo project; `--desktop` alone keeps `apps/web` as the window's UI                                                                                                                                                        |
| `--mobile-runtime <runtime>`                                                                             |       | Enable mobile with `expo` or `tauri`. Tauri uses a Vite monorepo.                                                                                                                                                                                                  |
| `--mobile`                                                                                               |       | Add `apps/mobile`: React Native with Expo                                                                                                                                                                                                                          |
| `--desktop <runtime>`                                                                                    |       | Add `apps/desktop`: `electron` or `tauri`                                                                                                                                                                                                                          |
| `--tooling <toolchain>`                                                                                  |       | `bun` (default), `vite-plus`, `biome` or `eslint-prettier`. Bun's tooling or runner installs with Bun 1.5+                                                                                                                                                         |
| `--runner <runner>`                                                                                      |       | `bun` (default), `vite-plus` or `turborepo`                                                                                                                                                                                                                        |
| `--backend <backend>`                                                                                    |       | Add `packages/backend`: `convex`, `supabase` (both local in Docker) or `hono`. Makes a monorepo                                                                                                                                                                    |
| `--auth [provider]`                                                                                      |       | Working sign-in at `/auth`: `convex` (Convex Auth, emailed links) or `supabase` (Supabase Auth, six-digit codes). Alone it follows `--backend`; also on `init`                                                                                                     |
| `--blocks <names>`                                                                                       |       | Blocks as pages, comma-separated: `finance-01,settings-01`. Web apps only; also on `init`                                                                                                                                                                          |
| `--distribution <mode>`                                                                                  |       | `package` (default for Next.js and Vite monorepos and Expo) or `source` to copy every component in                                                                                                                                                                 |
| `--surface`, `--primary`, `--secondary`, `--info`, `--success`, `--warning`, `--destructive` `<colour>`  |       | A preset name (`--primary violet`, `--surface slate`, `--info sky`) or a quoted hex (`--primary "#7c3aed"`); fills use exactly that colour                                                                                                                         |
| `--radius`, `--motion`, `--density`, `--loader`, `--spinner`, `--icon-style`, `--font`, `--font-heading` |       | `--radius large` (`small`, `medium` default, `xlarge`), `--motion snappy`, `--density compact`, `--loader blueprint`, `--spinner quad-fold`, `--icon-style duotone` (Fabricator Icons only), `--font geist`; a package app gets the theme in `fabricator.theme.ts` |
| `--look <values>`                                                                                        |       | The whole theme in one value: `primary=violet,radius=large`; a theme flag wins over it                                                                                                                                                                             |
| `--shell [options]` / `--no-shell`                                                                       |       | The App Shell, with `key=value` options: `variant=floating,panel=true,status=true` (no panel or status bar by default)                                                                                                                                             |
| `--icons <library>`                                                                                      |       | An icon library other than Fabricator's                                                                                                                                                                                                                            |
| `--no-sounds`                                                                                            |       | Skip the interface sounds                                                                                                                                                                                                                                          |
| `--all`                                                                                                  |       | Add every component                                                                                                                                                                                                                                                |
| `--agents <assistants>`                                                                                  |       | `claude`, `cursor`, `vscode`, `codex`, `opencode`, comma-separated                                                                                                                                                                                                 |
| `--no-skill` / `--no-stack-skills`                                                                       |       | Narrow what `--agents` sets up: Fabricator UI's skill, or the official skills for the stack                                                                                                                                                                        |
| `--no-design-md` / `--no-agents-md`                                                                      |       | Leave a new project's `DESIGN.md`, or its section of `AGENTS.md`, out                                                                                                                                                                                              |
| `--yes`                                                                                                  | `-y`  | Use the defaults for anything not given                                                                                                                                                                                                                            |
| `--dry-run` / `--json`                                                                                   |       | Print the plan; machine-readable output                                                                                                                                                                                                                            |

### `apps add`: Add an app to a monorepo

```bash
npx fabcli@latest apps add mobile
npx fabcli@latest apps add mobile tauri
npx fabcli@latest apps add desktop electron
```

### `auth add`: Add sign-in to an app

```bash
npx fabcli@latest auth add            # the backend the project has
npx fabcli@latest auth add convex
npx fabcli@latest auth add supabase --dry-run
```

Installs `auth-01` at `/auth`, connected to Convex Auth v2 or Supabase Auth, with a session around the root layout. It stops when the project has its own sign-in. The calls are in `lib/auth.ts`. Protect data where it's read: `getAuthUserId(ctx)` in Convex functions, `auth.uid()` in Supabase policies.

### `agents add`: Set up AI assistants

```bash
npx fabcli@latest agents add claude codex
```

Writes the Fabricator UI skill for each, and the official skills for the frameworks, backend and tools the project's `package.json` files name (Vercel's React best practices, Expo, Convex, Supabase, Hono, React Router, TanStack Start, Turborepo). `--no-skill` and `--no-stack-skills` narrow it. Run it again to refresh them.

### `update`: Update packages, icons and components to their latest versions

```bash
npx fabcli@latest update [items...] [--dry-run] [--yes] [--force]
```

Lists every `@fabricator-ui/*` package in the project or monorepo with its installed and latest npm version, bumps the outdated ones with the project's package manager (keeping exact pins exact and `^`/`~` ranges as ranges), then reinstalls the copy-in components. `workspace:`, `catalog:` and `file:` versions are left to where they're defined. Naming items updates only those components. Overwrites component files, so it stops on uncommitted work unless `--force` is passed. `upgrade` is an alias.

### `init`: Initialize or create a project

```bash
npx fabcli@latest init [components...] [options]
```

Sets up Fabricator UI in an existing project, or creates a new project when `--template` is passed. A Next.js App Router, Vite React or Expo app without `components.json` gets the package (`@fab-js/react` or `-react-native`), `fabricator.theme.ts` and `FabricatorRoot`; a project that already has `components.json`, names components or passes a copy-in option (`--preset`, `--rtl`, `--icons`, …) copies components in. `--distribution source` forces copy-in. In an existing project, `--shell`, `--sounds`, the theme flags, `--all` and `--agents` do what `create` does, changing only what they name. Optionally installs components in the same step (bare names resolve to `@fabricator`). `create` is an alias for `init`.

| Flag                                     | Short | Description                                                                       | Default                  |
| ---------------------------------------- | ----- | --------------------------------------------------------------------------------- | ------------------------ |
| `--template <template>`                  | `-t`  | Create a new project: `next`, `start`, `vite`, `react-router`, `laravel`, `astro` | none                     |
| `--base <base>`                          | `-b`  | Component library: `base`                                                         | `base`, or the project's |
| `--preset <preset>`                      | `-p`  | Preset name, preset code, or init URL                                             | `fabricator`             |
| `--monorepo` / `--no-monorepo`           |       | Scaffold a monorepo project / skip the monorepo prompt                            | prompt                   |
| `--rtl` / `--no-rtl`                     |       | Enable / disable RTL support                                                      | none                     |
| `--pointer`                              |       | Use a pointer cursor for buttons                                                  | `false`                  |
| `--css-variables` / `--no-css-variables` |       | Theme with CSS variables / inline utility colors                                  | CSS variables            |
| `--reinstall` / `--no-reinstall`         |       | Re-install / keep existing UI components                                          | none                     |
| `--yes`                                  | `-y`  | Skip confirmation prompts                                                         | `false`                  |
| `--force`                                | `-f`  | Force overwrite of an existing `components.json`                                  | `false`                  |
| `--cwd <cwd>`                            | `-c`  | Working directory                                                                 | current                  |
| `--name <name>`                          | `-n`  | Name for the new project                                                          | `<template>-app`         |
| `--silent`                               | `-s`  | Mute output                                                                       | `false`                  |
| `--dry-run`                              |       | Print the underlying commands instead of running them                             | `false`                  |

**Existing projects.** When `components.json` already exists (and neither `--force` nor `--template` is passed), `init` asks:

1. **Add the `@fabricator` registry only** and keep the current theme. Fabricator components use the current theme colours. `--yes` picks this option.
2. **Apply the Fabricator theme** and reinstall components. Ask the user to commit their work first.

**New projects.** With `--template`, the project is created in `<cwd>/<name>` (monorepos keep the app in `apps/web`), the `@fabricator` registry is configured, and the starter button is replaced with `@fabricator/button`.

### `apply`: Apply a preset to an existing project

```bash
npx fabcli@latest apply [preset] [options]
```

Applies a preset (default `fabricator`) to an existing project: theme, fonts, and then reinstalls the installed components from `@fabricator`. Requires `components.json`.

| Flag             | Short | Description                                                                               | Default       |
| ---------------- | ----- | ----------------------------------------------------------------------------------------- | ------------- |
| `--only <parts>` |       | Apply only parts of the preset: `theme`, `font` (comma-separated); no component reinstall | none          |
| `--base <base>`  | `-b`  | Component library: `base`                                                                 | the project's |
| `--yes`          | `-y`  | Skip confirmation prompt                                                                  | `false`       |
| `--cwd <cwd>`    | `-c`  | Working directory                                                                         | current       |
| `--silent`       | `-s`  | Mute output                                                                               | `false`       |

`[preset]` is positional; there is no `--preset` flag on `apply`.

### `add`: Add components

> **IMPORTANT:** To compare local components against the registry or to preview changes, ALWAYS use `npx fabcli@latest add <component> --dry-run`, `--diff`, or `--view`. NEVER fetch raw files from GitHub or other sources manually. The CLI handles registry resolution, file paths, and CSS diffing automatically.

```bash
npx fabcli@latest add [components...] [options]
```

Bare names resolve to the `@fabricator` registry (`button` → `@fabricator/button`). Namespaced items (`@acme/card`), GitHub item addresses (`owner/repo/item`), URLs, and local `.json` files pass through unchanged. If `components.json` has no `@fabricator` registry, it is added first (read-only runs leave `components.json` unchanged). Without arguments, the CLI prompts for components.

| Flag            | Short | Description                                                                                                          | Default |
| --------------- | ----- | -------------------------------------------------------------------------------------------------------------------- | ------- |
| `--yes`         | `-y`  | Skip confirmation prompt                                                                                             | `false` |
| `--overwrite`   | `-o`  | Overwrite existing files                                                                                             | `false` |
| `--cwd <cwd>`   | `-c`  | Working directory                                                                                                    | current |
| `--all`         | `-a`  | Add all Fabricator UI components                                                                                     | `false` |
| `--path <path>` | `-p`  | Target path for the component                                                                                        | none    |
| `--silent`      | `-s`  | Mute output                                                                                                          | `false` |
| `--dry-run`     |       | Preview all changes without writing files                                                                            | `false` |
| `--diff [path]` |       | Show diffs. Without a path, shows the first 5 files. With a path, shows that file only (implies `--dry-run`)         | none    |
| `--view [path]` |       | Show file contents. Without a path, shows the first 5 files. With a path, shows that file only (implies `--dry-run`) | none    |
| `--upstream`    |       | Keep bare names as-is and install the upstream registry item instead of `@fabricator`                                | `false` |

#### Dry-Run Mode

Use `--dry-run` to preview what `add` would do without writing any files. `--diff` and `--view` both imply `--dry-run`.

```bash
# Preview all changes.
npx fabcli@latest add button --dry-run

# Show diffs for all files (top 5).
npx fabcli@latest add button --diff

# Show the diff for a specific file.
npx fabcli@latest add button --diff button.tsx

# Show contents for all files (top 5).
npx fabcli@latest add button --view

# Show the full content of a specific file.
npx fabcli@latest add button --view button.tsx

# Works with URLs too.
npx fabcli@latest add https://example.com/r/item.json --dry-run

# Works with public GitHub registries too.
npx fabcli@latest add owner/repo/item --dry-run

# CSS diffs.
npx fabcli@latest add button --diff globals.css
```

**When to use dry-run:**

- When the user asks "what files will this add?" or "what will this change?": use `--dry-run`.
- Before overwriting existing components: use `--diff` to preview the changes first.
- When the user wants to inspect component source code without installing: use `--view`.
- When checking what CSS changes would be made to `globals.css`: use `--diff globals.css`.
- When the user asks to review or audit third-party registry code before installing: use `--view` to inspect the source.

> **`add --dry-run` vs `view`:** Prefer `npx fabcli@latest add --dry-run/--diff/--view` over `npx fabcli@latest view` when the user wants to preview changes to their project. `view` only shows raw registry metadata. `add --dry-run` shows exactly what would happen in the user's project: resolved file paths, diffs against existing files, and CSS updates. Use `view` only when the user wants to browse registry info without a project context.

#### Updating components

Components belong to the user and may be customized, so an update is a merge:

1. `add <name> --dry-run` lists the files; `add <name> --diff <file>` shows each difference.
2. A file with no local edits can be overwritten once the user approves. A file with edits keeps them: apply the registry's changes by hand.
3. Re-read the result, fix aliases and icon imports, and run the project's checks. `--overwrite` is used only with explicit approval.

### `eject`: Copy one component out of the package

```bash
npx fabcli@latest eject <components...> [--force] [--dry-run]
```

In a package app, copies a component's source from the registry into `components/ui` (`src/components/ui` with a `src` folder), so it can change. Its imports of other parts stay on the package, so only that component is copied. It stops when the installed package isn't the CLI's version (`--force` proceeds), needs Tailwind on the web, installs the file's undeclared dependencies and records the component under `fabricator.ejected` in `package.json`. It prints each import to change (`src/app.tsx:3  @fab-js/react/button → @/components/ui/button`) and edits none: change them, then check the screen. Components and blocks only: `registry:ui` and `registry:component`. Package components that use it inside (Dialog uses Button) keep the package's version. In a package app, `add <block>` explains that blocks are copy-in only.

### `search`: Search the @fabricator registry

```bash
npx fabcli@latest search [query] [options]
```

Fuzzy search over `@fabricator` items. Also aliased as `npx fabcli@latest list`. Without a query, lists all items. Works without a `components.json` too. To browse other registries, use `view @namespace/item`, `add @namespace/item --dry-run`, or the [MCP server](./mcp.md).

| Flag                | Short | Description                                                       | Default |
| ------------------- | ----- | ----------------------------------------------------------------- | ------- |
| `--query <query>`   | `-q`  | Search query (same as the positional `[query]`)                   | none    |
| `--type <type>`     | `-t`  | Filter by item type (e.g. `ui`, `block`, `hook`); comma-separated | none    |
| `--limit <number>`  | `-l`  | Max items to display                                              | none    |
| `--offset <number>` | `-o`  | Items to skip                                                     | `0`     |
| `--json`            |       | Output as JSON                                                    | `false` |
| `--cwd <cwd>`       | `-c`  | Working directory                                                 | current |

### `view`: View item details

```bash
npx fabcli@latest view <items...> [options]
```

Displays item info including file contents. Bare names resolve to `@fabricator`. Examples:
`npx fabcli@latest view button`,
`npx fabcli@latest view @acme/login-form`,
`npx fabcli@latest view owner/repo/item`.

| Flag          | Short | Description                                | Default |
| ------------- | ----- | ------------------------------------------ | ------- |
| `--cwd <cwd>` | `-c`  | Working directory                          | current |
| `--upstream`  |       | View bare names from the upstream registry | `false` |

### `docs`: Get component documentation URLs

```bash
npx fabcli@latest docs <components...> [options]
```

Outputs the documentation, example, and API reference URLs for one or more components, for the project's base. Fetch the URLs to get the actual content. Docs pages are also available as markdown by appending `.md`, e.g. `https://fabricator.sharphaw.com/docs/components/button.md`. The full docs are at `https://fabricator.sharphaw.com/llms-full.txt`.

| Flag            | Short | Description                                                        | Default       |
| --------------- | ----- | ------------------------------------------------------------------ | ------------- |
| `--base <base>` | `-b`  | The base to use: `base`                                            | the project's |
| `--json`        |       | Output as JSON (`{ base, results: [{ component, base, links }] }`) | `false`       |
| `--cwd <cwd>`   | `-c`  | Working directory                                                  | current       |
| `--upstream`    |       | Show the upstream docs instead                                     | `false`       |

Some components include an `api` link to the underlying library (e.g. `cmdk` for the command component).

### `diff`: Compare your copy with the registry

```bash
npx fabcli@latest diff <item> [options]
```

Shows what changed between the registry version of an item and the project's copy. Equivalent to `add <item> --diff`. For a single file, use `add <item> --diff <file>`.

| Flag          | Short | Description       | Default |
| ------------- | ----- | ----------------- | ------- |
| `--cwd <cwd>` | `-c`  | Working directory | current |

### `info`: Project information

```bash
npx fabcli@latest info [options]
```

Displays project info, `components.json` configuration, and installed components. Run this first to discover the project's framework, aliases, Tailwind version, and resolved paths.

| Flag          | Short | Description       | Default |
| ------------- | ----- | ----------------- | ------- |
| `--json`      |       | Output as JSON    | `false` |
| `--cwd <cwd>` | `-c`  | Working directory | current |

**`project` fields:**

| Field              | Type      | Meaning                                      |
| ------------------ | --------- | -------------------------------------------- |
| `framework`        | `string`  | Detected framework (e.g. `Next.js`, `Vite`)  |
| `frameworkVersion` | `string`  | Framework version (e.g. `16.3.3`)            |
| `srcDirectory`     | `boolean` | Whether the project uses a `src/` directory  |
| `rsc`              | `boolean` | Whether React Server Components are enabled  |
| `typescript`       | `boolean` | Whether the project uses TypeScript          |
| `tailwindVersion`  | `string`  | `"v3"` or `"v4"` (Fabricator UI requires v4) |
| `tailwindCss`      | `string`  | Path to the global CSS file                  |
| `importAlias`      | `string`  | Import alias prefix (e.g. `@`, `~`)          |

**`config` fields (from `components.json`):**

| Field                | Type      | Meaning                                                                                                                                                                                                                                                       |
| -------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `style`              | `string`  | `<base>-<style>`, e.g. `base-nova`                                                                                                                                                                                                                            |
| `base`               | `string`  | Primitive library: `base` (Base UI)                                                                                                                                                                                                                           |
| `rsc`                | `boolean` | RSC flag from config                                                                                                                                                                                                                                          |
| `typescript`         | `boolean` | TypeScript flag                                                                                                                                                                                                                                               |
| `iconLibrary`        | `string`  | Icon library: determines icon import package (e.g. `lucide-react`, `@tabler/icons-react`), unless the `@fabricator` registry entry has `params.icons`: `"fabricator"` means `@fabricator-ui/icons`, `"fabricator-themed"` means `@fabricator-ui/icons/themed` |
| `rtl`                | `boolean` | Whether RTL support is enabled                                                                                                                                                                                                                                |
| `aliases.components` | `string`  | Component import alias (e.g. `@/components`)                                                                                                                                                                                                                  |
| `aliases.utils`      | `string`  | Utils import alias (e.g. `@/lib/utils`)                                                                                                                                                                                                                       |
| `aliases.ui`         | `string`  | UI component alias (e.g. `@/components/ui`)                                                                                                                                                                                                                   |
| `aliases.lib`        | `string`  | Lib alias (e.g. `@/lib`)                                                                                                                                                                                                                                      |
| `aliases.hooks`      | `string`  | Hooks alias (e.g. `@/hooks`)                                                                                                                                                                                                                                  |
| `resolvedPaths`      | `object`  | Absolute file-system paths for each alias, plus `tailwindCss`                                                                                                                                                                                                 |
| `registries`         | `object`  | Configured registries, including `@fabricator`                                                                                                                                                                                                                |

**`components`:** array of installed component names.

### `doctor`: Check the project setup

```bash
npx fabcli@latest doctor [options]
```

Checks that the project is ready for Fabricator UI and prints a fix for each problem: `components.json` is valid, `style` is a valid style id on a current base, the `@fabricator` registry is configured, Tailwind CSS v4, React 19, the global CSS imports `shadcn/tailwind.css`, and `cn` is installed. Exits with code 1 when a check fails.

| Flag          | Short | Description       | Default |
| ------------- | ----- | ----------------- | ------- |
| `--cwd <cwd>` | `-c`  | Working directory | current |

### `mcp`: MCP server

```bash
npx fabcli@latest mcp                       # run the server over stdio
npx fabcli@latest mcp init --client claude  # write editor config
```

`mcp init --client` accepts `claude`, `cursor`, `vscode`, `codex`, `opencode`. See [mcp.md](./mcp.md).

---

## Global Options and Environment

| Option / variable         | Description                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| `--verbose`               | Print the underlying commands as they run                                                        |
| `--version`, `-v`         | Print the CLI version                                                                            |
| `FABRICATOR_REGISTRY_URL` | Registry host to use instead of `https://fabricator.sharphaw.com` (e.g. `http://localhost:4000`) |

---

## Templates

| Value          | Framework      | Monorepo support |
| -------------- | -------------- | ---------------- |
| `next`         | Next.js        | Yes              |
| `vite`         | Vite           | Yes              |
| `start`        | TanStack Start | Yes              |
| `react-router` | React Router   | Yes              |
| `astro`        | Astro          | Yes              |
| `laravel`      | Laravel        | No               |

Pass `--monorepo` with a template to scaffold a monorepo (the app lives in `apps/web`). When neither `--monorepo` nor `--no-monorepo` is passed, the CLI prompts interactively. Laravel does not support monorepo scaffolding.

---

## Presets

Three ways to specify a preset via `init --preset` or `apply [preset]`:

1. **Named:** `fabricator` (the default)
2. **Code:** `a2r6bw` (version-prefixed base62 string, e.g. `a2r6bw` or `b0`)
3. **URL:** `"https://fabricator.sharphaw.com/init?base=base&preset=fabricator&..."`

> **IMPORTANT:** Never try to decode, fetch, or resolve preset codes manually. Preset codes are opaque; pass them directly to `npx fabcli@latest init --preset <code>` or `npx fabcli@latest apply <code>` and let the CLI handle resolution.

## Switching Presets

Ask the user first: **overwrite**, **partial**, **merge**, or **skip** existing components?

- **Overwrite / Re-install** → `npx fabcli@latest apply <preset>`. Applies theme and fonts, then reinstalls installed components from `@fabricator`. Use when the user hasn't customized components.
- **Partial** → `npx fabcli@latest apply <preset> --only theme,font`. No component reinstall.
- **Merge** → `npx fabcli@latest init --preset <preset> --force --no-reinstall`, then run `npx fabcli@latest info` to get the list of installed components and use the [merge workflow](#updating-components) to update them one by one, preserving local changes. Use when the user has customized components.
- **Skip** → `npx fabcli@latest init --preset <preset> --force --no-reinstall`. Only updates config and CSS variables, leaves existing components as-is.

Always run preset commands inside the user's project directory. `apply` only works in an existing project with a `components.json` file. The CLI preserves the current base (`base`) from `components.json`. If you must use a scratch/temp directory (e.g. for `--dry-run` comparisons), pass `--base <current-base>` explicitly: preset codes do not encode the base.

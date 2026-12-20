# fabricator-ui

The command-line tool for [Fabricator UI](https://fabricator.sharphaw.com), an open-source React component library. It installs the components as one package, themed by one `fabricator.theme.ts`, or copies their source into your project.

## Usage

Run it with the package manager you already use:

```bash
npx fabricator-ui@latest create my-app
pnpm dlx fabricator-ui@latest create my-app
yarn dlx fabricator-ui@latest create my-app
bunx --bun fabricator-ui@latest create my-app
```

Requires Node.js 22.12 or later (or Bun). Projects need React 19 and Tailwind CSS v4.

## Commands

### `create`

One command for a project or a monorepo: it creates the app, installs your look and components, wires the App Shell and sounds into your root layout, and sets up your AI assistants.

```bash
# A monorepo with a Next.js app, and every default
npx fabricator-ui@latest create my-app --yes

# Web, mobile and desktop, one look, two assistants
npx fabricator-ui@latest create my-app -t vite --mobile --desktop tauri --agents claude,codex --yes

# Bun by default; Vite+, Biome or ESLint and Prettier, and Turborepo, on request
npx fabricator-ui@latest create my-app --tooling biome --runner turborepo --yes

# A backend in packages/backend that every app calls: convex, supabase or hono
npx fabricator-ui@latest create my-app --mobile --backend convex --yes

# One app in one folder
npx fabricator-ui@latest create my-app --no-monorepo --yes

# Only a React Native app, in apps/mobile
npx fabricator-ui@latest create my-app --mobile --no-web --yes

# A plain Expo project, with no monorepo
npx fabricator-ui@latest create my-app -t expo --yes

# See what it would do
npx fabricator-ui@latest create my-app --mobile --dry-run
```

The setup page at https://fabricator.sharphaw.com/create writes this command for you. If a step fails, run the same command again to pick up where it stopped.

Each app depends on `@fabricator-ui/react` or `@fabricator-ui/react-native` and reads your look from `fabricator.theme.ts`. `--distribution source` copies the components' code into the project instead. The package serves a monorepo whose web app is Next.js or Vite. Any other setup, and `--icons` or `--spinner`, copies the components in and says why.

### `apps add`, `agents add`, `update`

```bash
npx fabricator-ui@latest apps add mobile          # add an app to a monorepo
npx fabricator-ui@latest apps add desktop tauri
npx fabricator-ui@latest agents add claude codex  # Fabricator UI's skill and your stack's
npx fabricator-ui@latest update                   # packages, icons and components to latest
```

### `init`

Set up an existing project. It changes only what its flags name.

```bash
npx fabricator-ui@latest init --shell --sounds --agents claude --yes
npx fabricator-ui@latest init
```

In a React or Expo app, `init` installs the package, writes `fabricator.theme.ts` and wraps the app in `FabricatorRoot`. It copies the components in instead when the project has a `components.json`, when you name components, with `--distribution source`, or when an option needs their code (`--spinner`, `--icons`, `--rtl`, …), and says which applied.

Copying in, `init` configures your theme and adds the `@fabricator` registry to `components.json`. With `--template`, it creates the project in `<cwd>/<name>` (default name `<template>-app`, or `apps/web` for monorepos) with a starter button.

If the directory already has a `components.json`, you are asked whether to:

1. **Add the `@fabricator` registry only** and keep your current theme. Fabricator components use your theme's colours. `--yes` picks this option.
2. **Apply the Fabricator theme** and reinstall your components.

| Option                                                        | Description                                                                       |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `-t, --template <template>`                                   | Create a new project: `next`, `start`, `vite`, `react-router`, `laravel`, `astro` |
| `-b, --base <base>`                                           | Component library: `base` (Base UI, default)                                      |
| `--distribution <mode>`                                       | `package` (default where it fits) or `source`, to copy components in              |
| `-p, --preset <preset>`                                       | Preset name (default `fabricator`), preset code, or a full init URL               |
| `--monorepo`, `--no-monorepo`                                 | Scaffold a monorepo, or skip the prompt                                           |
| `--rtl`, `--no-rtl`                                           | Enable or disable RTL support                                                     |
| `--pointer`                                                   | Use a pointer cursor for buttons                                                  |
| `--css-variables`, `--no-css-variables`                       | Theme with CSS variables (default) or not                                         |
| `-n, --name <name>`                                           | Name of the new project                                                           |
| `-y, --yes`, `-f, --force`, `-s, --silent`, `-c, --cwd <cwd>` | Skip prompts, overwrite config, mute output, set the working directory            |
| `--dry-run`                                                   | Print the underlying commands instead of running them                             |

In an Expo or React Native project, `init` sets up the React Native components instead: Uniwind, the theme and a `@fabricator` registry for native. `--platform web|native` overrides the detection.

### `add`

```bash
npx fabricator-ui@latest add button dialog
```

Bare names resolve to the Fabricator registry (`button` becomes `@fabricator/button`). Namespaced items (`@acme/card`), GitHub addresses (`owner/repo/item`), URLs and local `.json` files pass through unchanged. If `components.json` has no `@fabricator` registry, it is added first.

- `--all` installs every Fabricator UI component.
- `--upstream` installs bare names from the upstream registry instead.
- `-y`, `-o/--overwrite`, `-p/--path`, `-s`, `-c`, `--dry-run`, `--diff [path]` and `--view [path]` work as you'd expect. Read-only runs (`--dry-run`, `--diff`, `--view`) leave `components.json` unchanged.

In a package app, `add` prints the import to use and installs any native modules a React Native component needs. Blocks aren't in the package; `add <block>` points to the block's page to copy its code.

### `eject <components…>`

```bash
npx fabricator-ui@latest eject button
```

Copies a component's source into a package app, for the package version installed, installs the packages it imports that the app doesn't declare, and records it under `fabricator.ejected` in `package.json`. It stops when the registry serves another version (`update` first, or `--force`), and when a web app lacks Tailwind CSS 4. It prints each import to point at the new file and edits none. `update` and `doctor` list ejected components. `--force` replaces an earlier eject; `--dry-run` writes nothing.

### `apply [preset]`

Apply a Fabricator preset to an existing project. Use `--only theme,font` to apply parts of it.

### `search [query]` (alias `list`), `view <items…>`, `docs <components…>`

Browse the Fabricator registry:

```bash
npx fabricator-ui@latest search date
npx fabricator-ui@latest view button
npx fabricator-ui@latest docs dialog
```

### `diff <item>`

Compare your copy of an item with the registry version.

### `doctor`

In a package app, checks that the package resolves, React matches it and its stylesheet is loaded, and lists ejected components. In a copy-in project, checks that your project is ready for Fabricator UI and prints a fix for each problem: `components.json` is valid, `style` is a valid style id, the `@fabricator` registry is configured, Tailwind CSS v4, React 19, your CSS imports `shadcn/tailwind.css`, and `cn` is installed. Exits with code 1 when a check fails.

### `mcp`

`mcp` runs the Fabricator MCP server over stdio, so AI assistants can browse, search and install `@fabricator` items. `mcp init --client <claude|cursor|vscode|codex|opencode>` adds a `fabricator` server to your editor's MCP configuration and makes sure `@fabricator` is configured.

### `info`

Prints information about your project.

## Options

| Option / variable         | Description                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------- |
| `--verbose`               | Print the underlying commands as they run                                                               |
| `FABRICATOR_REGISTRY_URL` | Registry host to use instead of `https://fabricator.sharphaw.com` (for example `http://localhost:4000`) |

## How it works

The CLI is built on the official shadcn CLI, pinned to a tested version. It builds the Fabricator init URL and registry addresses, and delegates resolution and installation. Your `components.json` stays compatible with the shadcn toolchain; see [Registry](https://fabricator.sharphaw.com/docs/registry) for using it directly.

## Acknowledgements

Fabricator UI is built on [shadcn/ui](https://github.com/shadcn-ui/ui), released under the MIT license.

## License

MIT

# Fabricator UI CLI

Create an app with [Fabricator UI](https://fabricator.sharphaw.com), or add it to one you have. Fabricator UI is an open-source component library for React, React Native and desktop.

```bash
npx fabcli@latest create my-app   # a new project
npx fabcli@latest init            # an existing React or Expo app
```

`pnpm dlx`, `yarn dlx` and `bunx --bun` work too. The CLI needs Node.js 22.12 or later. It is published as `fabcli` and `fabricator-ui`: the same release and the same commands.

[Get started](https://fabricator.sharphaw.com/create) · [CLI reference](https://fabricator.sharphaw.com/docs/cli) · [Components](https://fabricator.sharphaw.com/docs/components) · [Changelog](https://fabricator.sharphaw.com/docs/changelog)

## Commands

| Command                            | What it does                                                           |
| ---------------------------------- | ---------------------------------------------------------------------- |
| [`create [name]`](#create)         | Create a project or a monorepo                                         |
| [`init [components…]`](#init)      | Set up an existing project                                             |
| [`add [items…]`](#add)             | Add components and blocks                                              |
| [`eject <components…>`](#eject)    | Copy a component's source into a package app, to change it             |
| [`update [items…]`](#update)       | Update packages, icons and copied-in components (alias `upgrade`)      |
| [`auth add [provider]`](#auth-add) | Add sign-in with Convex Auth or Supabase Auth                          |
| `apps add <app> [runtime]`         | Add a mobile or desktop app to a monorepo                              |
| `agents add <assistants…>`         | Install skills for `claude`, `cursor`, `vscode`, `codex` or `opencode` |
| `mcp`, `mcp init`                  | Run the MCP server, or add it to your editor or agent                  |
| `html new <file>`                  | Start a wireframe page in plain HTML                                   |
| `apply [preset]`                   | Apply a preset to a copy-in project (`--only theme,font` for parts)    |
| `search [query]`                   | Search the registry (alias `list`)                                     |
| `view <items…>`                    | Print an item's files before you install it                            |
| `docs <components…>`               | Get a component's docs and examples (`--html` for wireframes)          |
| `diff <item>`                      | Compare your copy of an item with the registry's                       |
| `doctor`                           | Check the project and print a fix for each problem                     |
| `info`                             | Print the project's framework, versions and components                 |

`npx fabcli@latest <command> --help` lists every option.

## `create`

Creates the apps, installs your theme and components, adds the App Shell and sounds to the root layout, and writes a `README.md`, `DESIGN.md` and `AGENTS.md`. In a terminal it asks about what your flags leave open; `--yes` takes the defaults.

```bash
# Next.js in a monorepo, with every default
npx fabcli@latest create my-app --yes

# Web, mobile and desktop from one theme
npx fabcli@latest create my-app -t vite --mobile --desktop tauri \
  --primary violet --radius large --yes

# With a backend, sign-in and two ready-made pages
npx fabcli@latest create my-app --backend convex --auth --blocks finance-01,settings-01 --yes

# Only a React Native app, as a plain Expo project
npx fabcli@latest create my-app -t expo --yes

# Print the plan and write nothing
npx fabcli@latest create my-app --mobile --dry-run
```

| Option                      | Values                                                                        |
| --------------------------- | ----------------------------------------------------------------------------- |
| `-t, --template`            | `next` (default), `vite`, `start`, `react-router`, `astro`, `laravel`, `expo` |
| `--mobile`                  | Adds `apps/mobile`, with Expo                                                 |
| `--desktop`                 | `electron` or `tauri`                                                         |
| `--no-web`, `--no-monorepo` | Leave out the website, or make one app in one folder                          |
| `--backend`                 | `convex`, `supabase` or `hono`                                                |
| `--auth [provider]`         | `convex` or `supabase`; the backend's own by default                          |
| `--blocks`, `--all`         | Pages to start from, or every component                                       |
| `--agents`                  | `claude`, `cursor`, `vscode`, `codex`, `opencode`, comma-separated            |
| `--distribution`            | `package` (default where it fits) or `source`                                 |
| `--tooling`                 | `bun` (default), `vite-plus`, `biome`, `eslint-prettier`                      |
| `--runner`                  | `bun` (default), `vite-plus`, `turborepo`                                     |
| `--no-shell`, `--no-sounds` | Leave out the App Shell or the interface sounds                               |
| `--dry-run`, `--json`       | Print the plan, or machine-readable output for agents                         |

Bun's tooling and runner need Bun 1.5 or later, and the project then installs with Bun. To keep npm, pnpm or Yarn, use `--tooling biome --runner turborepo`.

If a step fails, run the same command again. It picks up where it stopped.

### Package or source

By default each app depends on `@fab-js/react` or `@fab-js/react-native` and reads its theme from `fabricator.theme.ts`. That covers Next.js and Vite monorepos, and Expo. Other setups, and the `--icons` option, copy the components' source into your project instead, and the CLI says why. `--distribution source` always copies. See [Package or copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods).

### Theme flags

`create` and `init` take one flag per theme key: `--surface`, `--primary`, `--secondary`, `--info`, `--success`, `--warning`, `--destructive`, `--radius`, `--density`, `--motion`, `--loader`, `--spinner`, `--icon-style`, `--font` and `--font-heading`. `--look` takes them all in one value.

```bash
npx fabcli@latest create my-app --surface slate --primary "#7c3aed" --radius large
npx fabcli@latest create my-app --look primary=violet,radius=large
```

Quote a hex: the shell reads `#` as the start of a comment. The values are in [Theme](https://fabricator.sharphaw.com/docs/foundations/theme).

## `init`

Sets up an existing project and changes only what your flags name:

```bash
npx fabcli@latest init
npx fabcli@latest init --shell --sounds --agents claude --yes
```

- **In a Next.js App Router, Vite React or Expo app,** it installs the package, writes `fabricator.theme.ts` and wraps the app in `FabricatorRoot`.
- **It copies source instead** when the project has a `components.json`, when you name components, or when an option needs their code, such as `--rtl` or `--icons`.
- **With a `components.json` already there,** it asks whether to add the `@fabricator` registry only, which leaves your theme alone and is what `--yes` picks, or to apply the Fabricator theme and reinstall your components.
- **When it doesn't recognise a root layout,** it leaves the file alone and prints what to add.

## `add`

```bash
npx fabcli@latest add button dialog
npx fabcli@latest add settings-01
```

In a package app the components are already installed, so `add` prints the import to use, and installs any native modules a React Native component needs. Blocks are always copied in, to `blocks/<name>`, with a page at their own address when it's free.

In a copy-in project `add` writes the source. Bare names come from the Fabricator registry (`button` is `@fabricator/button`). Other registries (`@acme/card`), GitHub addresses, URLs and local `.json` files work too. Use `--dry-run`, `--diff` or `--view` to look first, `--all` for every component, and `--app web,mobile` at a monorepo's root to choose the apps.

## `eject`

```bash
npx fabcli@latest eject button
```

Copies the component's source into `components/ui`, at the package version you have installed, and adds the dependencies it needs. It then lists each import to change, with file and line, and leaves those edits to you. If the registry has moved on from your version, it stops: run `update` first. A web app needs Tailwind CSS 4. `update` and `doctor` list what you ejected, and `--dry-run` shows what would happen.

## `update`

```bash
npx fabcli@latest update --dry-run
npx fabcli@latest update
```

Updates the Fabricator UI packages in every app of the project, then reinstalls copied-in components, so your own edits show up as a git diff. It stops on uncommitted work unless you pass `--force`. Ejected components are listed and left alone.

## `auth add`

```bash
npx fabcli@latest auth add convex
```

Adds sign-up, sign-in, email confirmation and password reset at `/auth`, connected to Convex Auth or Supabase Auth. Without a provider it uses the project's backend. It never replaces a sign-in you already have.

The sign-in page keeps people out of pages, not out of data: check who is asking in your Convex functions or Supabase row level security policies.

## AI assistants

```bash
npx fabcli@latest agents add claude codex
npx fabcli@latest mcp init --client claude
```

`agents add` installs the [Fabricator UI skill](https://fabricator.sharphaw.com/docs/skills) and the official skills for your stack. `mcp init` connects an assistant to the [MCP server](https://fabricator.sharphaw.com/docs/mcp), to browse, search and install components.

## Environment

| Option or variable        | Use                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| `--verbose`               | Print the underlying commands as they run                                                            |
| `FABRICATOR_REGISTRY_URL` | Another registry host, such as `http://localhost:4000`; `https://fabricator.sharphaw.com` by default |

The CLI installs Fabricator packages or source directly. Existing `components.json` files and the [registry](https://fabricator.sharphaw.com/docs/registry) remain compatible with the shadcn CLI. For other registries, the CLI prints a command to run separately and exits without installing anything.

## License

[MIT](https://github.com/gabrielespinheira/fabricator-ui/blob/main/LICENSE.md). Fabricator UI is built on [shadcn/ui](https://github.com/shadcn-ui/ui); see [`NOTICE.md`](https://github.com/gabrielespinheira/fabricator-ui/blob/main/NOTICE.md).

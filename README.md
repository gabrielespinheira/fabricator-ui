<div align="center">

<a href="https://fabricator.sharphaw.com">
  <img src="apps/web/public/icon.svg" alt="Fabricator UI" width="64" height="64" />
</a>

# Fabricator UI

**One design system for your apps.**

Open-code components for web, mobile and desktop, with built-in motion and one set of colours, type and icons on every platform. React and React Native components, fully compatible with shadcn/ui.

**[fabricator.sharphaw.com](https://fabricator.sharphaw.com)**

[![npm version](https://img.shields.io/npm/v/fabricator-ui?color=09090b&label=npm)](https://www.npmjs.com/package/fabricator-ui)
[![CI](https://github.com/gabrielespinheira/fabricator-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrielespinheira/fabricator-ui/actions/workflows/ci.yml)
[![skills.sh](https://img.shields.io/badge/skills.sh-fabricator-09090b)](https://www.skills.sh/gabrielespinheira/fabricator-ui/fabricator)
[![License: MIT](https://img.shields.io/badge/license-MIT-09090b)](LICENSE.md)

[Website](https://fabricator.sharphaw.com) · [Get started](https://fabricator.sharphaw.com/create) · [Docs](https://fabricator.sharphaw.com/docs/installation) · [Components](https://fabricator.sharphaw.com/docs/components) · [Blocks](https://fabricator.sharphaw.com/blocks) · [Icons](https://fabricator.sharphaw.com/icons) · [Agent skill](https://www.skills.sh/gabrielespinheira/fabricator-ui/fabricator) · [Changelog](https://fabricator.sharphaw.com/docs/changelog)

<br />

<a href="https://fabricator.sharphaw.com">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://github.com/user-attachments/assets/24f5a525-9b59-4c39-ba61-c10beadc84a4" />
    <img src="https://github.com/user-attachments/assets/a485c64a-6175-4c12-9346-dd024a8ee5f7" alt="The Fabricator UI homepage, with the finance dashboard screen block" width="100%" />
  </picture>
</a>

</div>

## Why Fabricator UI

- **One dependency, one theme.** Install the components as a package and set colours, radius, density, motion and fonts in one `fabricator.theme.ts`. Need to change a component? `eject` copies its source into your app. Prefer every component as source? Copy-in installs them all into your project.
- **One design, every platform.** The same components, names, variants and look on the web, in Electron and Tauri desktop apps, and on iOS, iPadOS and Android with React Native.
- **A design language of its own.** Fluid hover, sliding selection, layered surfaces, optional sounds and haptics. Colour, motion speed, density and corner radius are tokens you switch at runtime. See the [design guide](DESIGN.md).
- **Built for real apps.** 100+ components and 46 blocks: forms, overlays, navigation, data tables, charts, an event calendar, a kanban board, a node canvas, chat and AI, a Markdown editor, video, code, file trees and an App Shell that handles phones, panels, shortcuts and desktop windows.
- **Whole screens to start from.** Sign-in, sign-up, password reset, finance dashboard, AI assistant, messenger, mail and calendar screens install as working blocks. Preview them at desktop, tablet and phone widths in the [Blocks gallery](https://fabricator.sharphaw.com/blocks).
- **Built on Base UI.** Every web component is built on [Base UI](https://base-ui.com) primitives.
- **Fabricator Icons included.** Fabricator UI's rounded Outline, Fill and Duotone icons for React, React Native and SVG, with web animations, brand marks, and file and folder icons.
- **Accessible by default.** Keyboard and ARIA behaviour come from the primitives, every colour pair meets WCAG 2.2 AA in light and dark, and motion honours reduced-motion settings.
- **Works where you work.** Next.js, Vite, React Router, TanStack Start, Astro, Laravel and Expo, on React 19 and Tailwind CSS v4, in a single app or a monorepo, with Bun, ESLint and Prettier, Biome or Vite+.
- **Built for AI tools.** An MCP server, an agent skill, a `DESIGN.md` your agent can follow, `llms.txt` and a Markdown export of every docs page.

## Quick start

Create a project with the Fabricator look, or pick your colours, shell and framework on the [Get started page](https://fabricator.sharphaw.com/create) and copy the command it writes:

```bash
npx fabcli@latest create my-app -t next
```

Add `--mobile` for a React Native app and `--desktop electron` or `--desktop tauri` for a desktop app in the same monorepo. `--tooling biome` or `--tooling vite-plus` picks the linter and formatter.

Or set up an existing React or Expo project (run it in the project root):

```bash
npx fabcli@latest init
```

Next.js, Vite and Expo apps get the package and a theme file; import components by name:

```tsx
import { Button } from "@fab-js/react/button"

export function Example() {
  return <Button variant="outline">Click me</Button>
}
```

```ts
// fabricator.theme.ts, written by the CLI
import { defineTheme } from "@fab-js/theme"

export const theme = defineTheme({ primary: "260_0.15", radius: "large" })
```

`fabcli` and `@fab-js/*` are the short npm names; the same releases are also published as `fabricator-ui` and `@fabricator-ui/*`.

To change one component's code, `npx fabcli@latest eject button` copies it into your app. To own every component's source, add `--distribution source` to `create` or `init`, then copy components in with `npx fabcli@latest add button dialog`. Other frameworks (React Router, TanStack Start, Astro, Laravel) copy components in.

Works the same with `pnpm dlx`, `yarn dlx` and `bunx --bun`. Guides per framework are in the [installation docs](https://fabricator.sharphaw.com/docs/installation).

## CLI

| Command              | What it does                                                                     |
| -------------------- | -------------------------------------------------------------------------------- |
| `create [name]`      | Create a project or a monorepo with web, mobile and desktop apps, in one command |
| `init`               | Set up an existing project: web or React Native                                  |
| `add <items…>`       | Add components, blocks or hooks (`--all` for every component)                    |
| `eject <component>`  | Copy one component's source into a package app, to change it                     |
| `update [items…]`    | Update Fabricator UI packages, icons and components to their latest versions     |
| `apply [preset]`     | Apply a Fabricator look to an existing project (`--only theme,font`)             |
| `apps add`           | Add a mobile app, or a desktop app with Electron or Tauri                        |
| `agents add`         | Set up AI assistants in the project                                              |
| `search [query]`     | Search the registry (alias `list`)                                               |
| `view <items…>`      | Print an item's files before installing                                          |
| `docs <components…>` | Show the documentation for components                                            |
| `diff <item>`        | Compare your copy with the registry version                                      |
| `doctor`             | Check that the project is ready and print a fix for each problem                 |
| `mcp`                | Run the MCP server; `mcp init --client claude` adds it to your editor            |
| `info`               | Print information about your project                                             |

Pick the primitive library with `--base base | radix | aria`. Every flag is in the [CLI reference](https://fabricator.sharphaw.com/docs/cli).

## Already using shadcn/ui?

Fabricator UI is a drop-in for shadcn/ui projects. Components keep every upstream name, prop, variant and `data-slot`, and only add to them. Run `init` in your project and choose one of two options:

- **Add the registry only:** keep your current theme. Fabricator components use its colours, radius and fonts.
- **Apply the Fabricator theme:** switch to the Fabricator theme and reinstall your components with it.

The registry also works with the shadcn CLI directly. See [Registry](https://fabricator.sharphaw.com/docs/registry).

## AI assistants

- **MCP:** `npx fabcli@latest mcp init --client <claude|cursor|vscode|codex|opencode>` lets your assistant browse, search and install components. See [MCP](https://fabricator.sharphaw.com/docs/mcp).
- **Agent skill:** `npx skills add gabrielespinheira/fabricator-ui` teaches your assistant to design product screens and to add, compose and style Fabricator components. See [Agent Skill](https://fabricator.sharphaw.com/docs/skills) and its [skills.sh page](https://www.skills.sh/gabrielespinheira/fabricator-ui/fabricator).
- **Design guide:** copy [`DESIGN.md`](DESIGN.md) into your project, and your agent designs screens the Fabricator way: which component fits, layout, states and patterns.
- **Docs for models:** [`llms.txt`](https://fabricator.sharphaw.com/llms.txt), [`llms-full.txt`](https://fabricator.sharphaw.com/llms-full.txt), and `.md` on any docs URL.

## Documentation

| Topic              | Link                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation       | [Web frameworks](https://fabricator.sharphaw.com/docs/installation) · [React Native](https://fabricator.sharphaw.com/docs/installation/react-native) · [Monorepos](https://fabricator.sharphaw.com/docs/monorepo)                                                                                                                                                                                                                         |
| Components         | [Components](https://fabricator.sharphaw.com/docs/components) · [Blocks](https://fabricator.sharphaw.com/blocks)                                                                                                                                                                                                                                                                                                                          |
| Icons              | [Fabricator Icons](https://fabricator.sharphaw.com/docs/icons)                                                                                                                                                                                                                                                                                                                                                                            |
| Design foundations | [Colors](https://fabricator.sharphaw.com/docs/foundations/colors) · [Typography](https://fabricator.sharphaw.com/docs/foundations/typography) · [Density](https://fabricator.sharphaw.com/docs/foundations/density) · [Motion](https://fabricator.sharphaw.com/docs/foundations/motion) · [Fluid hover](https://fabricator.sharphaw.com/docs/foundations/fluid-hover) · [Sounds](https://fabricator.sharphaw.com/docs/foundations/sounds) |
| Dark mode          | [Dark mode](https://fabricator.sharphaw.com/docs/dark-mode)                                                                                                                                                                                                                                                                                                                                                                               |

## Repository

This monorepo holds the component registry, the CLI, Fabricator Icons, the website that documents and serves the registry, and a runnable demo per framework.

| Path                                               | What                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)                             | The website (Next.js, Fumadocs) and the registry it serves at `/r`                          |
| [`apps/web/registry`](apps/web/registry)           | Component source for each primitive library and React Native, and the styles                |
| [`demos`](demos/README.md)                         | A runnable demo per framework, and their commands                                           |
| [`demos/react`](demos/react)                       | Every React web component, example and block in a Vite app                                  |
| [`demos/electron`](demos/electron)                 | The web components in an Electron window                                                    |
| [`demos/tauri`](demos/tauri)                       | The web components in Tauri desktop and mobile apps                                         |
| [`demos/react-native`](demos/react-native)         | React Native with Expo                                                                      |
| [`packages/cli`](packages/cli)                     | The CLI, published as [`fabcli`](https://www.npmjs.com/package/fabcli) and `fabricator-ui`  |
| [`packages/react`](packages/react)                 | `@fabricator-ui/react`, the web components as one package; `react-native` beside it         |
| [`packages/theme`](packages/theme)                 | `@fabricator-ui/theme`, the theme every package and wireframe applies                       |
| [`packages/setup`](packages/setup)                 | Project setup shared by the CLI and the website: commands, plans, agent prompts             |
| [`packages/icons`](packages/icons)                 | Fabricator Icons for React; `icons-core`, `icons-react-native` and `icons-static` beside it |
| [`packages/editor-native`](packages/editor-native) | The native text view behind the React Native editor                                         |
| [`packages/sweep-native`](packages/sweep-native)   | The native module behind the React Native Sweep                                             |
| [`packages/tests`](packages/tests)                 | End-to-end install tests against real framework templates                                   |
| [`skills/fabricator`](skills/fabricator)           | Agent skill for projects that use Fabricator UI                                             |
| [`docs`](docs)                                     | How the repository works: components, styles, platforms, registry, releases                 |

## Development

Requires [Bun](https://bun.sh) 1.4 or later and Node.js 22.12 or later.

```bash
git clone https://github.com/gabrielespinheira/fabricator-ui.git
cd fabricator-ui
bun install
bun run registry:build   # once on a fresh clone
bun run dev              # http://localhost:4000
```

`bun run check` lints, typechecks and checks formatting; `bun run test` runs the unit tests. The demos run with `bun run demo <command>`, such as `react`, `electron` or `react-native:ios`; [`demos/`](demos/README.md) lists each one. Every other task is in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Contributing

Contributions are welcome. Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for the workflow and [`AGENTS.md`](AGENTS.md) for the rules every change follows (they apply to people and coding agents alike). Details per area are in [`docs/`](docs/), with how Fabricator works across platforms in [`docs/PLATFORMS.md`](docs/PLATFORMS.md).

Found a bug or have an idea? [Open an issue](https://github.com/gabrielespinheira/fabricator-ui/issues).

## Acknowledgements

Fabricator UI is built on [shadcn/ui](https://github.com/shadcn-ui/ui) by shadcn, which is MIT licensed. See [`NOTICE.md`](NOTICE.md).

## License

[MIT](LICENSE.md)

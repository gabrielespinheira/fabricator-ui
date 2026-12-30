<div align="center">

<a href="https://fabricator.sharphaw.com">
  <img src="apps/web/public/icon.svg" alt="Fabricator UI" width="64" height="64" />
</a>

# Fabricator UI

**One design system for web, mobile and desktop apps.**

100+ open-source components for React and React Native, themed by one file. Install them as a package, and eject the source of any component you want to change.

[![npm version](https://img.shields.io/npm/v/fabcli?color=09090b&label=npm)](https://www.npmjs.com/package/fabcli)
[![CI](https://github.com/gabrielespinheira/fabricator-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/gabrielespinheira/fabricator-ui/actions/workflows/ci.yml)
[![skills.sh](https://img.shields.io/badge/skills.sh-fabricator-09090b)](https://www.skills.sh/gabrielespinheira/fabricator-ui/fabricator)
[![License: MIT](https://img.shields.io/badge/license-MIT-09090b)](LICENSE.md)

[Get started](https://fabricator.sharphaw.com/create) · [Docs](https://fabricator.sharphaw.com/docs) · [Components](https://fabricator.sharphaw.com/docs/components) · [Blocks](https://fabricator.sharphaw.com/blocks) · [Icons](https://fabricator.sharphaw.com/icons) · [Changelog](https://fabricator.sharphaw.com/docs/changelog)

<br />

<a href="https://fabricator.sharphaw.com/blocks">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/blocks/saas-01-dark.webp" />
    <img src="apps/web/public/blocks/saas-01-light.webp" alt="A SaaS app built from Fabricator UI blocks: a sidebar with thirteen apps, a customer renewal, a revenue chart and today's meetings" width="100%" />
  </picture>
</a>

</div>

## Quick start

Create a project. This one starts a monorepo with a Next.js app, the App Shell and your theme:

```bash
npx fabcli@latest create my-app
```

Or set up a React or Expo app you already have, from its folder:

```bash
npx fabcli@latest init
```

Then import components by name:

```tsx
import { Button } from "@fab-js/react/button"

export function Example() {
  return <Button variant="outline">Click me</Button>
}
```

Prefer to choose visually? [Get started](https://fabricator.sharphaw.com/create) lets you pick the framework, colours and extras, then writes the command for you.

## One theme for every app

The CLI writes your look to `fabricator.theme.ts`. Web, desktop and React Native apps all read the same keys:

```ts
import { defineTheme } from "@fab-js/theme"

export const theme = defineTheme({
  surface: "slate",
  primary: "#7c3aed",
  radius: "large",
  density: "compact",
  motion: "snappy",
  font: "geist",
})
```

Buttons use your exact brand colour in light and dark, and the theme works out readable label, hover and text colours from it. `useTheme().setTheme({ density: "spacious" })` changes any key while the app runs. See [Theme](https://fabricator.sharphaw.com/docs/foundations/theme).

## What's included

- **Components for whole products.** Forms, overlays and navigation, plus data tables, charts, an event calendar, a kanban board, a canvas, a Markdown editor, media players and AI chat. [Browse components](https://fabricator.sharphaw.com/docs/components).
- **Screens to start from.** Dashboards, mail, messaging, settings, billing, onboarding, sign-in and landing pages arrive as code in your app, with sample data to replace. [Browse blocks](https://fabricator.sharphaw.com/blocks).
- **An App Shell.** Sidebar, tabs, panels, shortcuts and a phone layout. In Electron and Tauri it lays out the window too. [App Shell](https://fabricator.sharphaw.com/docs/components/app-shell).
- **React Native versions.** The same names, variants and tokens, with touch and haptics. The few gaps are listed in [React Native differences](https://fabricator.sharphaw.com/docs/installation/react-native-differences).
- **Icons and emoji.** 2,300+ icons in Outline, Fill, Duotone and Animated, 230+ brand marks, 240+ file icons and all 1,914 Unicode 17 emoji. [Fabricator Icons](https://fabricator.sharphaw.com/docs/icons).
- **Motion and sound.** Fluid hover, sliding selection and optional interface sounds. Motion follows the system's reduced-motion setting.
- **Accessible foundations.** Web components are built on [Base UI](https://base-ui.com), which handles keyboard, focus and screen readers.

## Package or source

|                      | Package (default)                                           | Copy-in                                              |
| -------------------- | ----------------------------------------------------------- | ---------------------------------------------------- |
| **You get**          | One dependency, `@fab-js/react` or `@fab-js/react-native`   | Every component's source in your project             |
| **Works with**       | Next.js and Vite, including in Electron and Tauri, and Expo | Also React Router, TanStack Start, Astro and Laravel |
| **Change one**       | `npx fabcli@latest eject button`                            | Edit the file                                        |
| **Update**           | `npx fabcli@latest update`                                  | `npx fabcli@latest update`, reviewed as a diff       |
| **How to choose it** | Nothing to add                                              | `--distribution source` on `create` or `init`        |

Projects need React 19, and Tailwind CSS 4 for copy-in, ejected components and blocks. Details are in [Package or copy-in](https://fabricator.sharphaw.com/docs/installation/install-methods).

## A full stack in one command

```bash
npx fabcli@latest create my-app --mobile --desktop tauri \
  --backend convex --auth --blocks finance-01,settings-01
```

| Flag                               | Adds                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------------------------- |
| `-t vite`                          | Another framework: `next`, `vite`, `start`, `react-router`, `astro`, `laravel` or `expo` |
| `--mobile`                         | A React Native app with Expo                                                             |
| `--desktop electron\|tauri`        | A desktop window around the web app                                                      |
| `--backend convex\|supabase\|hono` | A backend every app calls                                                                |
| `--auth`                           | Working sign-up, sign-in and password reset, with Convex or Supabase                     |
| `--blocks <names>`                 | Ready-made pages, each at its own address                                                |
| `--agents claude,codex`            | Skills for your AI assistants                                                            |
| `--primary violet --radius large`  | Your theme, one flag per key                                                             |

New monorepos use Bun 1.5 or later to lint, format and run tasks. To keep npm, pnpm or Yarn, add `--tooling biome --runner turborepo`. Every command and flag is in the [CLI reference](https://fabricator.sharphaw.com/docs/cli).

## Built for AI assistants

- **Skill:** `npx fabcli@latest agents add claude codex` teaches your assistants to design and build screens with Fabricator UI, and installs the official skills for your stack. [Agent skill](https://fabricator.sharphaw.com/docs/skills).
- **MCP server:** `npx fabcli@latest mcp init --client claude` lets an assistant browse, search and install components. [MCP](https://fabricator.sharphaw.com/docs/mcp).
- **Design guide:** new projects include [`DESIGN.md`](DESIGN.md), the rules for layout, states and component choice.
- **HTML wireframes:** `npx fabcli@latest html new home.html` starts a clickable prototype from the real components, with no build step. [HTML wireframes](https://fabricator.sharphaw.com/docs/html).
- **Docs as text:** [`llms.txt`](https://fabricator.sharphaw.com/llms.txt), [`llms-full.txt`](https://fabricator.sharphaw.com/llms-full.txt), or add `.md` to any docs URL.

## Already using shadcn/ui?

Fabricator UI installs its own packages and source. Existing projects can keep their aliases, theme and registry entries. Run `npx fabcli@latest init` and choose the registry-only option. External registry requests print a separate command for you to run.

Fabricator UI keeps its component names, props, CSS variables and `components.json`. Run `init` in your project and choose:

- **Add registry only:** keep your theme and components, and add Fabricator's beside them.
- **Apply theme:** switch to the Fabricator theme and reinstall your components.

Projects on Radix UI or React Aria need to [migrate to Base UI](https://fabricator.sharphaw.com/docs/installation/migrate-to-base-ui) first. See [Registry](https://fabricator.sharphaw.com/docs/registry).

## Packages

| Package                                                                                                          | For                                                      |
| ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [`fabcli`](packages/cli)                                                                                         | The CLI: create, set up, add, eject and update           |
| [`@fab-js/react`](packages/react)                                                                                | Components for React on the web, Electron and Tauri      |
| [`@fab-js/react-native`](packages/react-native)                                                                  | Components for Expo and React Native                     |
| [`@fab-js/theme`](packages/theme)                                                                                | The theme every app reads                                |
| [`@fab-js/icons`](packages/icons), [`@fab-js/icons-react-native`](packages/icons-react-native)                   | Icons, brand marks, file icons and emoji                 |
| [`@fabricator-ui/icons-static`](packages/icons-static)                                                           | The same artwork as SVG files, sprites and PNGs          |
| [`@fabricator-ui/html`](packages/html)                                                                           | Components as HTML elements, for wireframes              |
| [`@fabricator-ui/editor-native`](packages/editor-native), [`@fabricator-ui/sweep-native`](packages/sweep-native) | Native modules the React Native Editor and Sweep install |
| [`@fabricator-ui/code-editor-native`](packages/code-editor-native)                                               | The page the React Native Code Editor draws its code in  |

`fabcli` and `@fab-js/*` are short names for `fabricator-ui` and `@fabricator-ui/*`: the same releases, published under both. Use one scope per app.

## Development

You need [Bun](https://bun.sh) 1.5 and the Node.js version in [`package.json`](package.json).

```bash
git clone https://github.com/gabrielespinheira/fabricator-ui.git
cd fabricator-ui
bun install
bun run registry:build   # once on a fresh clone
bun run dev              # http://localhost:4000
```

| Path                                     | What                                                                |
| ---------------------------------------- | ------------------------------------------------------------------- |
| [`apps/web`](apps/web)                   | The website, and the registry it serves at `/r`                     |
| [`apps/web/registry`](apps/web/registry) | Component source for web and React Native, where most changes start |
| [`packages`](packages)                   | The npm packages, the setup model and the end-to-end tests          |
| [`demos`](demos/README.md)               | A runnable demo for each framework                                  |
| [`skills/fabricator`](skills/fabricator) | The agent skill                                                     |
| [`docs`](docs)                           | How each area of the repository works                               |

## Contributing

Read [`CONTRIBUTING.md`](CONTRIBUTING.md) for setup, checks and pull requests, and [`AGENTS.md`](AGENTS.md) for the rules people and coding agents both follow. Found a bug or have an idea? [Open an issue](https://github.com/gabrielespinheira/fabricator-ui/issues).

## License

[MIT](LICENSE.md). Fabricator UI began as a fork of [shadcn/ui](https://github.com/shadcn-ui/ui) by shadcn, also MIT licensed. See [`NOTICE.md`](NOTICE.md).

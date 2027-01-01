# AGENTS.md

Fabricator UI is an open-source component library for React web, React Native and desktop. By default people install it as a package (`@fab-js/react`, `@fab-js/react-native`) themed by one `fabricator.theme.ts`; the CLI also installs editable source from the compatible registry, and `eject` copies one component's source into a package app. This repo holds the registry, the `fabricator-ui` CLI, the packages, Fabricator Icons and the website (fabricator.sharphaw.com) that documents and serves the registry. These rules bind every agent and contributor. `CLAUDE.md` imports this file. When a convention changes, update the doc that owns it in the same change.

## Read before you work

| When you                                                       | Read                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------ |
| Design a screen, demo, block or site page                      | [`DESIGN.md`](DESIGN.md)                               |
| Write or change a component, example or block                  | [`COMPONENTS.md`](COMPONENTS.md)                       |
| Add a component, or place one in the docs sidebar and gallery  | [`docs/COMPONENT-GROUPS.md`](docs/COMPONENT-GROUPS.md) |
| Change a look, token, motion, density or colour                | [`docs/STYLES.md`](docs/STYLES.md)                     |
| Touch the theme, a package, `FabricatorRoot` or `eject`        | [`docs/THEME.md`](docs/THEME.md)                       |
| Touch React Native, Tauri, desktop or icons                    | [`docs/PLATFORMS.md`](docs/PLATFORMS.md)               |
| Declare an item, run the registry build, touch generated files | [`docs/REGISTRY.md`](docs/REGISTRY.md)                 |
| Touch the CLI, `/init`, `/create` or project setup             | [`docs/CLI.md`](docs/CLI.md)                           |
| Work on the website outside the registry                       | [`docs/WEBSITE.md`](docs/WEBSITE.md)                   |
| Bump a pinned tool, release or deploy                          | [`docs/MAINTAINING.md`](docs/MAINTAINING.md)           |
| Set up the repo, run checks, open a pull request               | [`CONTRIBUTING.md`](CONTRIBUTING.md)                   |
| Need the public pitch or the user-facing CLI                   | [`README.md`](README.md)                               |
| Need what shipped in a version                                 | [`CHANGELOG.md`](CHANGELOG.md)                         |
| Plan or resume a large feature                                 | [`docs/plans/`](docs/plans/), one file per feature     |

Scripts live in the root `package.json`; the demos' live in `demos/package.json` and run with `bun run demo <command>`. On a fresh clone: `bun install`, `bun run registry:build`, then `bun run dev` (port 4000).

## Layout

| Path                          | What                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------- |
| `apps/web`                    | The website and the registry it serves (`registry/`, `examples/`, `content/docs/`)    |
| `demos/`                      | Runnable demos, one folder per framework; `demos/package.json` holds their commands   |
| `demos/react`                 | Vite explorer of every React web component, example and block                         |
| `demos/pwa`                   | Installable PWA around the React explorer for iOS, Android and desktop testing        |
| `demos/electron`              | Electron window around the site's `/desktop` route                                    |
| `demos/tauri`                 | Tauri: the React explorer bundled for mobile, and the `/desktop` route in `desktop/`  |
| `demos/react-native`          | Private Expo app; its own install, outside the bun workspace                          |
| `packages/cli`                | The `fabricator-ui` CLI                                                               |
| `packages/html`               | `@fabricator-ui/html`: components as HTML elements, for wireframes                    |
| `packages/react*`             | `@fabricator-ui/react` and `@fabricator-ui/react-native`, generated from the registry |
| `packages/theme`              | `@fabricator-ui/theme`, the theme contract, generated from `registry/fabricator`      |
| `packages/setup`              | Private, pure: one project setup, its command, plan and agent prompt                  |
| `packages/icons*`             | Fabricator Icons: `icons-core` sources, `icons`, `icons-react-native`, `icons-static` |
| `packages/editor-native`      | The Expo module the native `editor` draws with                                        |
| `packages/sweep-native`       | The Expo module the native `sweep` plays with                                         |
| `packages/code-editor-native` | The page the native `code-editor` draws its code in, built from the web one           |
| `packages/tests`              | CLI end-to-end tests against real templates                                           |
| `skills/fabricator`           | Agent skill for projects that use the library                                         |
| `skills/showcase`             | Internal agent skill: motion films of components, recorded in headless Chrome         |
| `tmp/`                        | Personal experiments, gitignored, outside the product                                 |

## Vocabulary

- **Upstream:** `shadcn-ui/ui`. Fabricator UI forked it at the commit in `NOTICE.md` and no longer tracks it; "upstream-derived" names files that started as a copy.
- **Base:** Base UI (`base`) supplies the web primitives in `apps/web/registry/bases/base/`.
- **Style:** a visual language compiled in at build time. Only `fabricator` exists. The shadcn style names (`nova`, `vega`, …) survive as ids in `components.json` (contract 2), all installing the Fabricator look.
- **Placeholder:** a `cn-*` class in source (`cn-button-variant-outline`) that the build replaces with the Tailwind classes in the **style map** (`registry/styles/fabricator/`).
- **Native tree:** `apps/web/registry/native/`, the React Native version of every item under the same names. Not a base.
- **Parity:** The same public API across platforms, with documented native exceptions.
- **Look:** a project's visual settings (`registry/fabricator/look.ts`): surface, colour roles, radius, motion, density, loader, spinner, icon style and fonts. Its text form is `primary=260_0.15,radius=large`.
- **Theme:** a look as an app holds it: `defineTheme({...})` in `fabricator.theme.ts`, applied by `FabricatorRoot` as `data-*` attributes and colour seeds ([`docs/THEME.md`](docs/THEME.md)).
- **Short names:** `fabcli` and `@fab-js/*`, the same releases as `fabricator-ui` and `@fabricator-ui/*` under shorter npm names, published from one build ([`docs/CLI.md`](docs/CLI.md#react-package-setup)). New projects install them.
- **Eject:** `fabricator-ui eject <component>` copies one component's source into a package app, which then imports it instead of the package's.

## The contract

A change that breaks one of these is a bug, even if everything builds. Code comments cite them by number.

1. **One API.** Preserve item names, target paths, exports, props, variant names and public `data-slot` values. Renaming or removing one requires a breaking change and changelog entry. Additions are optional.
2. **Valid shadcn style ids only.** A `components.json` we write has `"style": "<base>-<shadcn style>"` (`base-nova`), so external registry clients can resolve it. The Fabricator look comes from the `/r/fabricator/` registry URL. A custom id would 404 every bare name.
3. **Namespaced dependencies.** `registryDependencies` name our items `@fabricator/<name>`. The CLI resolves bare names locally. External requests return a command for the caller to run separately.
4. **Token contract.** Every shadcn CSS variable keeps its name and meaning (`background`, `primary`, `border`, `ring`, `radius`, `chart-*`, `sidebar-*`, `font-*`, …). Fabricator tokens get new names and ship in the `cssVars` of the items that use them.
5. **One web foundation.** Use Base UI for web primitives. Previews and installed components use the same implementation.
6. **Generated output is rebuilt, never hand-edited.** [`docs/REGISTRY.md`](docs/REGISTRY.md) lists what is generated.
7. **Bun is the toolchain.** `bun install`, `bun run`, `bunx --bun`, one `bun.lock`. Only `scripts/publish.sh` uses `npm publish`.
8. **Attribution.** Upstream-derived files stay MIT, with shadcn's copyright in `LICENSE.md` and `NOTICE.md`.
9. **Platform parity.** A web change to a component's API, variants or look lands in the native tree in the same change, or adds a dated entry to `registry/native/parity-exceptions.json`. Native registry source never imports from `demos/react-native`.
10. **Docs follow components.** Every published component has one page, at `/docs/components/<item name>`, with no base or platform in the path. The page documents the React web component; React Native installs the same item, and its differences live in the React Native differences guide. An item that belongs to a foundation is documented on that foundation's page instead (Blueprint on `/docs/foundations/loader`, Density on its own). `apps/web/lib/component-page-set.test.ts` compares the page set with both registries.
11. **One theme contract.** Every surface reads a theme with the same functions (`registry/fabricator/theme.ts`, published as `@fabricator-ui/theme`: `parseTheme`, `getThemeAttributes`, `getThemeStyle`) and applies it as `data-radius`, `data-density`, `data-motion`, `data-loader`, `data-spinner`, `data-icon-style`, `data-font`, `data-font-heading` and the `--<role>-hue`/`--<role>-chroma` seeds. A package app's theme never writes resolved tokens; copy-in projects keep `/init`'s cssVars (contracts 2 and 4). A new look field lands on web, native and HTML in the same change ([`docs/THEME.md`](docs/THEME.md)).

## Brand

Write "Fabricator UI", "the CLI" (`npx fabcli@latest …`), "the registry" and "styles". User-facing commands and imports use the short npm names, `fabcli` and `@fab-js/*`; the workspace and the copy-in registry keep `fabricator-ui` and `@fabricator-ui/*`. The shadcn name appears only in attribution (`LICENSE.md`, `NOTICE.md`, READMEs, the docs' Acknowledgements, the Version 0.2.0 changelog page), compatibility notes (docs introduction, Registry page, one line on the CLI page and CLI README), technical identifiers (legacy stylesheet detection, external CLI examples) and internal docs and code. Demo content uses the identity in `scripts/rebrand.ts`; CI runs `bun scripts/rebrand.ts --check`.

The logo is the nested F, a surface with one component in its corner (`LOGO_PATHS` in `apps/web/components/icons.tsx`). The surface is `foreground` and the component is `focus-ring`, each in its light or dark value. In the site's header and docs sidebar the component takes the visitor's primary, and `focus-ring` while that is neutral; icon files and share images keep the fixed blue. Use one colour only where a platform tints the icon, keep the mark flat below about 200px, and never put it on a blue ground. App icons and favicons hold the same drawing: small ones fill 20 of 32 units so every edge lands on a pixel, large ones 18.

## Definition of done

Report each applicable line as passed, or name what wasn't run and why.

- [ ] `bun run check` and `bun run test` pass; a change to `demos/` also passes `bun run demo check`. Neither CI nor a root script runs the demos, and nothing outside `demos/` imports from them.
- [ ] Authored registry changes are followed by a full `bun run registry:build`; committed indexes are updated and no gitignored output is staged.
- [ ] The contract holds, and the area doc's own checks pass (each doc ends with a **Done when** list).
- [ ] UI was checked in the running site: light and dark, keyboard only, phone and desktop widths, axe clean on touched pages.
- [ ] User-visible registry changes have a section in `apps/web/content/docs/changelog/unreleased.mdx`, and the component is listed in its `new` or `updated` frontmatter for the sidebar badge ([`docs/WEBSITE.md`](docs/WEBSITE.md#docs)). Versions and `CHANGELOG.md` change only in a `/release` commit.
- [ ] Docs that own a changed convention are updated.

## Git

- Conventional Commits with a scope: `feat(registry): add stepper`. Types: `feat`, `fix`, `refactor`, `docs`, `build`, `test`, `ci`, `chore`. Scopes: `registry`, `styles`, `tokens`, `native`, `icons`, `web`, `docs`, `cli`, `setup`, `desktop`, `mobile`, `tests`, `release`, `deps`.
- One logical change per commit; a component with its examples and docs is one change.
- Topic branches reach `main` through a pull request with green CI. The PR says what changed and why, the platforms and styles touched, screenshots for visual changes, and the definition of done.

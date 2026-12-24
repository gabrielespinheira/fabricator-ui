# Theme contract and package-first install

Status: approved 2026-12-18 (decisions 7b, 8b, 9b). Built 2026-12-18, uncommitted; the open items are under **Progress**. The current design is in [`docs/THEME.md`](../THEME.md), and the diagram below is the proposal it started from.

## Goal and scope

Make Fabricator UI a single-dependency design system: one install, one theme that every surface follows, and editable source only where a project asks for it. Three parts.

1. **Fix what the 0.12.0 consumer lab found** (`tmp/package-lab/FINDINGS.md`, gitignored; fact numbers below refer to it). Wireframes crash with a density set, React Native warns on launch and draws Pill with flat sides, package apps render in the host's font, and generated projects start with lint errors.
2. **Ship `@fabricator-ui/theme`**, one theme contract that the React package, React Native package, HTML runtime, CLI and website all read. A theme is the existing look (`registry/fabricator/look.ts`: surface, colour roles, shape, motion, density, loader, font, heading font). On a page it becomes a handful of `data-*` attributes plus colour seeds, never a dump of resolved tokens. Each platform gets one root, `FabricatorRoot`, that applies it, loads the font and mounts the app-level providers.
3. **Make the package the default install.** `create` and `init` install `@fabricator-ui/react` or `@fabricator-ui/react-native` unless asked for copy-in. `fabricator-ui eject <component>` copies one component's editable source from the registry into the project when it needs to change. Blocks stay copy-in.

In scope: `packages/theme` (new), `packages/react`, `packages/react-native`, `packages/html`, `packages/setup`, the CLI, Get started, the website's settings, area docs, `README.md`, `AGENTS.md` and the agent skill. Copy-in keeps working through `--distribution source`: `/init` still writes cssVars for registry projects (contracts 2 and 4), only the changed values, as today.

Out of scope, each a follow-up: HTML-friendly APIs for the 40 items without wireframe examples (fact 14), shipping the icon packages in one module format (165 MB web, 124 MB native, facts 9 and 21; dropping CommonJS breaks Jest setups), lazy-loading the App Shell's drag-and-drop and command palette (fact 9), installing blocks into package apps (decision 9), and package support for frameworks other than Next.js, Vite and Expo, or for single-project setups.

## Decisions

| #   | Decision                               | Choice                                                                                                                                                     | Status  |
| --- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | When to start                          | Now, in parallel with the typography pass, on the shared tree                                                                                              | settled |
| 2   | Where the theme source lives           | Stays in `apps/web/registry/fabricator/*`; `packages/theme/dist` is generated from it, as `packages/react` is                                              | settled |
| 3   | Package as the default install         | In this plan, with `eject`                                                                                                                                 | settled |
| 4   | Author text in examples and wireframes | Examples move to the type styles (`type-sm`, `Text`) under a usage check; Tailwind's `text-*` sizes stay Tailwind's                                        | settled |
| 5   | How a package app declares its theme   | A typed `fabricator.theme.ts` (`defineTheme({...})`) passed to `<FabricatorRoot theme>`, with `getThemeAttributes(theme)` on `<html>` for server rendering | settled |
| 6   | When `AGENTS.md` changes               | At approval, a pointer to this plan; contract 11, the docs row, layout and vocabulary when the theme package lands                                         | settled |
| 7   | Where `eject` gets source              | From the registry, which serves the latest release; `eject` stops when the installed package is a different version                                        | settled |
| 8   | Call sites after `eject`               | The CLI prints each import to change, with file and line; it edits nothing outside the ejected file                                                        | settled |
| 9   | Blocks in package apps                 | Blocks stay copy-in only; `add <block>` in a package app explains that instead of failing on a missing export                                              | settled |

Settled by the code and the contract, not asked:

- **Where the default can't apply.** `getPackageSetupError` (`packages/setup/src/react-package.ts`) allows package mode for Next.js and Vite monorepos, existing Next.js and Vite apps, and Expo. Anything else (React Router, TanStack Start, Astro, Laravel, a single-project `create`) falls back to copy-in with a one-line note, in the CLI and on Get started.
- **One root name.** Web gets `FabricatorRoot`, the name React Native already ships (contracts 1 and 9).
- **Default theme is `DEFAULT_LOOK`.** New copy-in projects and the site start Squircle; package and HTML apps start Rounded only because nothing writes the Squircle vars (fact 3). Packages and HTML adopt `DEFAULT_LOOK`, a visible change for 0.12 package users recorded in the changelog.
- **Attribute names follow the look params.** `data-shape` (the public param is `shape`; the site's private `data-radius` migrates), `data-density`, `data-motion`, `data-loader`, `data-font`, `data-font-heading`. Colours stay CSS variables (`--<role>-hue`, `--<role>-chroma`, `--surface-hue`, `--surface-chroma`) because they are continuous.
- **One text syntax for a look.** The comma form the CLI already takes (`primary=260_0.2,shape=pill`) is also the HTML `data-look` attribute and `?look=` URL parameter, parsed by the same `parseTheme`.
- **Area doc.** The contract gets `docs/THEME.md`, following the repo's area-doc convention, with a **Done when** list.

## Expected behavior

**New project.** `npx fabricator-ui@latest create my-app` makes a monorepo whose web app depends on `@fabricator-ui/react` (and its Expo app on `@fabricator-ui/react-native`), writes `fabricator.theme.ts` from `--look`, mounts `FabricatorRoot`, and copies no component source. `--distribution source` gives today's copy-in project. A framework package mode doesn't support prints `Package install isn't available for Astro yet; using copy-in.` and continues. Get started shows **Install as a package** selected first.

**React web app.**

```tsx
// src/fabricator.theme.ts
import { defineTheme } from "@fabricator-ui/theme"
export const theme = defineTheme({
  primary: "260_0.2",
  shape: "pill",
  font: "geist",
})

// root
import "@fabricator-ui/react/styles.css"
import { FabricatorRoot } from "@fabricator-ui/react/fabricator-root"
;<FabricatorRoot theme={theme} colorScheme="system">
  {app}
</FabricatorRoot>
```

- Components render in the theme's typeface with or without Tailwind (facts 1, 2). An app that wants Fabricator's page base also imports `@fabricator-ui/react/base.css`.
- Setting only `--primary-hue` and `--primary-chroma` recolours Button, Switch, Checkbox, Progress and the text roles together (fact 4).
- `useTheme()` returns the theme and `setTheme(patch)`, which merges, so a settings screen can change density or colour at runtime. Nothing from the theme is frozen into the app's CSS, so a package update reaches every app (fact 5).
- Next.js renders `<html {...getThemeAttributes(theme)}>` on the server, and the color scheme script prevents a flash.

**Eject.** `npx fabricator-ui@latest eject button` in a package app fetches Button from the registry and writes `components/ui/button.tsx` (the app's components folder). Its imports of other Fabricator parts point at the package (`@fabricator-ui/react/density`), so only Button is copied. The registry serves the latest release, so `eject` first compares it with the installed `@fabricator-ui/react` and stops on a mismatch with `Run fabricator-ui update first, or pass --force.` It then lists the app's imports to change (`src/app.tsx:3  @fabricator-ui/react/button → @/components/ui/button`) and changes none of them. Package components that use Button inside (Dialog, Alert Dialog) keep the package's Button. The ejected file looks the same until edited, because its plain Tailwind classes compile against `@fabricator-ui/react/tailwind.css`; an app without Tailwind gets the lines to add before anything is written. Dependencies the file imports that the app doesn't declare (`cn`, `@base-ui/react`) are installed. On Expo, `eject` does the same from the native registry. `update` bumps the package and leaves ejected files alone, listing them.

**Blocks in a package app.** `add login-01` prints `login-01 is a block, and blocks install as source. Open fabricator.sharphaw.com/blocks/login-01 to copy it, or use a copy-in project.` instead of today's missing-export error.

**React Native app.** `FabricatorRoot theme={theme}` applies the same theme through `native-theme.ts`. `useTheme()` and `setTheme(patch)` merge instead of replacing (fact 20). The root mounts `KeyboardProvider`, so the first launch has no yellow box (fact 18). The package's Expo config plugin embeds Inter's weights, and other fonts in `theme.font`, so 400, 500 and 600 render as drawn (fact 17). Pill controls are capsules at the device's density (fact 19).

**HTML wireframe.** `<html data-density="compact">` works (fact 11). `<html data-look="primary=260_0.2,shape=pill,font=geist">` or `?look=…` themes a page with the same params as `/create`, so a share link's look can be pasted into a wireframe (fact 12). Examples and snippets use the type styles, so text in a wireframe follows density (fact 13).

**Generated projects.** They pass their own lint, Expo projects survive `expo install --fix`, the Vite template prints no `"use client"` warnings, and `init` in an Expo app prints Expo next steps (facts 9, 10, 21).

## Technical approach

```mermaid
flowchart TB
  subgraph source["Source (authored, apps/web/registry/fabricator)"]
    modules["look, color-roles, density, motion<br/>radius, typeface, type-scale, native-theme"]
  end
  subgraph theme["@fabricator-ui/theme (proposed, generated; see docs/THEME.md for what shipped)"]
    api["defineTheme, parseTheme<br/>getThemeAttributes, getThemeStyle"]
    css["tokens.css, fonts.css"]
    native["/native: getNativeTheme"]
  end
  subgraph renderers["Renderers"]
    react["@fabricator-ui/react<br/>FabricatorRoot"]
    rn["@fabricator-ui/react-native<br/>FabricatorRoot + plugin"]
    html["@fabricator-ui/html<br/>data-look"]
  end
  subgraph setup["Setup"]
    cli["CLI writes fabricator.theme.ts"]
    site["/create and site settings"]
  end
  modules --> api & css & native
  api --> react & html & cli & site
  css --> react & html
  native --> rn
```

### The theme package

- **Build.** `apps/web/scripts/build-theme-package.mts` bundles the pure modules above (they import nothing outside `registry/fabricator` except `shared/lib/spring-model.ts`) into typed ESM in the gitignored `packages/theme/dist`, writes `exports` and `dependencies`, and fails on any import of React, the DOM or the website. `packages/react` and `packages/react-native` depend on `@fabricator-ui/theme` at the lockstep version and import it instead of carrying their own copies (`./lib/fabricator/look`, `./lib/fabricator/native-theme` in the native package today).
- **API.** `defineTheme(input)` fills defaults from `DEFAULT_LOOK` and validates with the `parseLook` rules (statuses clamped to their hue family). `parseTheme(text | URLSearchParams)` reads the comma or query form. `themeToSearchParams`. `getThemeAttributes(theme)` returns only non-default `data-*` attributes; `getThemeStyle(theme)` only changed seeds. `@fabricator-ui/theme/native` re-exports `getNativeTheme`, `getNativeCssVariables` and `getNativeRuntimeVariables`.
- **CSS.** `tokens.css` holds every token at the default theme plus one block per switch: `[data-density]`, `[data-motion]`, `[data-loader]` (as today), `[data-shape="rounded|pill"]` (from `toChangedShapeVars`, moved out of the site-only part of `toFabricatorStylesheet` in `foundations.ts`) and `[data-font]` (from `typeface.ts`). The palette is linked to the role and surface recipes by default (`ROLE_PALETTE_LINKS`, `SURFACE_PALETTE_LINKS`); a test asserts each linked token equals today's literal at the default seeds, so the default look doesn't move. `fonts.css` loads the typefaces through `@fontsource-variable/inter` (opsz), `geist` and `noto-sans`, `font-display: swap`, scoped by `data-font` so only the chosen face downloads.

### Renderers

- **React package.** `build-react-package.mts` takes the token block from the theme package. The scoped reset in `package-styles.ts` (`baseRules`) adds `font-family: var(--font-sans)` and the body type style to package elements, so components never inherit Times New Roman. A new `base.css` export reuses `getPageBase` (`scripts/html-package/page-css.ts`). The web `fabricator-root` item (new, `registry/fabricator/shared/ui/fabricator-root.tsx`) sets attributes and seeds on `document.documentElement`, owns light, dark and system modes with a pre-paint script, and mounts the Direction, Tooltip and Toast providers. `native:parity` keeps its props equal to the native root's.
- **React Native package.** `registry/native/ui/fabricator-root.tsx` gains `theme`, `useTheme`, a merging `setTheme` and `KeyboardProvider` (`react-native-keyboard-controller` moves from optional to required peer; every CLI Expo setup already installs it). `DeviceDensity` recomputes `getNativeRadii(shape, deviceDensity)`, because radii come from the web's 36px control while phones draw 44pt (fact 19). A config plugin (`app.plugin.js`) adds `expo-font`'s embedded fonts for `theme.font` from `@expo-google-fonts/*`.
- **HTML runtime.** `build-html-package.mts` bundles every provider `start.tsx` loads (`density`, `direction`, `tooltip`, `toast`) whatever its registry type; today only `registry:ui` and `registry:component` are bundled and `density` is a `registry:lib`. A missing provider becomes a diagnostic, not a failed island. `start.tsx` reads `data-look` and `?look=` through `parseTheme` and applies attributes and seeds before the first island renders.
- **Website.** `SiteSettingsEffects` and the inline settings script (`lib/site-settings.ts`) call `getThemeAttributes` and `getThemeStyle`, so the site dogfoods the contract and `data-radius` becomes `data-shape`.

### Package-first setup

- **Default.** `distribution` in `packages/setup` defaults to `package` when `getPackageSetupError` returns nothing, `source` otherwise with the note. Saved setups and share links with `distribution=source` keep copy-in; links without the parameter take the new default.
- **Theme file.** `fetchPackageLook` (`packages/cli/src/setup/package-install.ts`) is replaced by writing `fabricator.theme.ts` through `parseTheme`, with no network. `/init?distribution=package` keeps its `light`/`dark` response for 0.12 CLIs.
- **`eject` (decisions 7 and 8).** New `packages/cli/src/commands/eject.ts`. It finds the package app (`readComponentPackage`, already used by `add`), reads the installed package version, and refuses a mismatch with the CLI's own version, which ships in lockstep with the packages and the registry deploy, unless `--force`. It fetches the built item (`fabricatorItemUrl` for web, the native registry URL for Expo), rejects anything but `registry:ui` and `registry:component`, rewrites `@/registry/…` imports to package subpaths with `toPackageImports` (moved from `app/(view)/app-shell/_lib/package-item.ts` to `packages/setup`, shared by the site and the CLI), and writes the files into the components folder the App Shell setup already resolves. It installs undeclared `dependencies`, records the item under `fabricator.ejected` in the app's `package.json` so `update` and `doctor` can list it, and prints every import of the package subpath in the app's source with the replacement (`@/` alias when `tsconfig` has one). `--dry-run` prints without writing.
- **Blocks (decision 9).** `add` in a package app checks the item's type before resolving exports and prints the copy-in message for `registry:block`.
- **Get started.** `setupParsers`, `toProjectSetup` and the Project step's **Install components** cards put the package first; the copy-in card explains it's for editing every component. `flags.test.ts` keeps every emitted command parseable.

### Rollout and compatibility

All additions are new exports, props, commands or endpoints (contract 1). Behaviour changes, each in `apps/web/content/docs/changelog/unreleased.mdx`: `create` and `init` default to the package, package apps default to Squircle, components take the theme's font, and `--primary` follows its seeds. Copy-in output is unchanged apart from the shared module. `@fabricator-ui/theme` publishes before `@fabricator-ui/react` and `@fabricator-ui/react-native`, and those before the CLI (`scripts/publish.sh`).

## Implementation

The typography pass edits the same foundation files in parallel (decision 1). Before editing a file, check `git status` and `git diff` for another session's uncommitted changes, build on them rather than overwriting, and keep each change to hunks this plan owns.

- [x] Add the pointer to this plan in `AGENTS.md` (decision 6).
- [x] Add an `html:smoke` case that renders one page per page setting (`data-density` × theme × `dir="rtl"`) and fails on a component that couldn't load; watch it fail on the density crash.
- [x] Bundle the runtime's providers in `build-html-package.mts` regardless of item type, and turn a missing provider into a diagnostic in `packages/html/src/start.tsx` (unit test in `packages/html`).
- [x] Add a native test that resolves Pill radii at phone density (44pt control → 22pt corner); watch it fail; recompute radii in `DeviceDensity`.
- [x] Mount `KeyboardProvider` in the native `FabricatorRoot`, make `react-native-keyboard-controller` a required peer in the native package builder, and add it to `expo.install.exclude` in the CLI's Expo setup.
- [x] Fix the scaffold: the raw-text and anchor-content lint errors in the generated Expo `index.tsx` and web `app-shell-root.tsx`, the Expo template font variables, Expo next steps for `init`, and a `MODULE_LEVEL_DIRECTIVE` filter in the generated Vite config. Find why `create` didn't fetch the Electron binary and fix or document it. Cover each in `packages/cli` tests.
- [x] Write the `packages/theme` tests first: round-trips through `parseTheme` and `themeToSearchParams`, attributes and styles holding only non-defaults, the linked palette equal to the literal palette at default seeds in light and dark, and a build that rejects React or DOM imports.
- [x] Add `build-theme-package.mts` and a `theme:build` script; wire it into `react:build`, `react-native:build`, `html:build`, CI and `scripts/publish.sh`; switch the native package to import it.
- [x] Move the `data-shape` switch from the site-only stylesheet into the foundations CSS, add the `data-font` switch, link the palette to its seeds in `tokens.css`, and migrate the site's `data-radius` to `data-shape`.
- [x] Ship `fonts.css` and the scoped font rule in the React package and add the `base.css` export; record new budgets with `react:size --update` and the reason.
- [x] Add the web `fabricator-root` item (theme, color scheme, providers, `useTheme`) with tests, an example and its docs page; extend the native root with `theme`, `useTheme` and a merging `setTheme`; pass `native:parity --strict`.
- [x] Add the Expo config plugin for fonts and check weights 400, 500 and 600 on the simulator. The CLI writes expo-font's own entry instead of a package plugin (see **Where the build differs**); 400 to 700 checked on the iOS simulator.
- [x] Read `data-look` and `?look=` in the HTML runtime.
- [x] Switch `SiteSettingsEffects` and the settings script to the theme package. `SiteSettingsEffects` applies `siteSettingsToTheme(settings)` with `getThemeAttributes` and `getThemeStyle` (`applyTheme` in `lib/site-settings.ts`). The inline script can't import, so `lib/site-settings-theme.test.ts` runs it for every setting and requires the same attributes and seeds.
- [x] Replace `fetchPackageLook` with the generated `fabricator.theme.ts` and `FabricatorRoot` wiring for web and Expo, keeping the old `/init?distribution=package` response; update `packages/cli` tests.
- [x] Move `toPackageImports` and `toPackageItem` to `packages/setup` with their tests, and point the App Shell route at it.
- [x] Add `eject` with tests for the file write, the version guard and `--force`, the printed imports, `--dry-run`, the no-Tailwind stop, dependency install and `fabricator.ejected`; teach `update` and `doctor` to list ejected files.
- [x] Make `add <block>` in a package app print the copy-in message, with a CLI test.
- [x] Make the package the default in `packages/setup`, the CLI flags and Get started, with the copy-in fallback note; update `flags.test.ts`, the setup tests and the e2e matrix (package default for Next.js, Vite and Expo; fallback for Astro; `--distribution source`).
- [x] Move author text sizes in `examples/base` to the type styles or `Text` (decision 4), extend the density usage test to examples, and point Markdown's prose sizes (`registry/styles/fabricator/markdown.css`) at the type styles; recapture affected previews.
- [x] Write `docs/THEME.md` (schema, attributes, seeds, fonts, each root, eject, CLI, HTML, native, a **Done when** list, the diagram above as current); trim STYLES.md's look section to a link; update REGISTRY.md (theme package), PLATFORMS.md (native theme and root), CLI.md (default distribution, `eject`, blocks in package apps, theme file), `README.md`, the three package READMEs, the docs site's installation, theming, package-imports and HTML pages, the skill's `setup/theming.md`, `setup/cli.md` and `wireframes.md`, and the changelog.
- [x] Update `AGENTS.md`: the opening paragraph (package by default, copy-in and `eject` for editable source), contract 11 (one theme contract), a "Read before you work" row for `docs/THEME.md`, `packages/theme` in the layout table, and Theme, Look and Eject in the vocabulary.
- [x] Rerun the consumer lab against packed tarballs (`tmp/package-lab/measure.mjs`, `audit-snippets.mjs`, the Expo probe, a fresh `create`) and record the results here.
- [x] Check `docs/THEME.md`'s links and diagram against the implementation.

## Progress

Built 2026-12-18 in one run, beside the typography session's uncommitted work.

**Where the build differs from the plan**

- **No `tokens.css` or `fonts.css`.** The tokens stay in each renderer's stylesheet, built from the same modules: the React package's base layer, the HTML bundle and the foundations item. The palette links (`PALETTE_LINKS`, `foundation-tokens.ts`) and the `[data-font]` switch (`package-fonts.ts`) ship in the package and HTML CSS. Fonts come from Fontsource stylesheets that the CLI installs and imports (`getPackageFont`). The HTML runtime loads them from jsDelivr.
- **Only the React package imports the theme package.** `@fabricator-ui/react` depends on `@fabricator-ui/theme`, and its `FabricatorRoot` imports it. The native package and the HTML runtime bundle the same `registry/fabricator/*` modules themselves. All three run the same code, but the modules ship in more than one place.
- **No pre-paint script in the web `FabricatorRoot`.** Server rendering puts `getThemeAttributes` on `<html>`. `colorScheme` toggles `.dark` after hydration, so an app that must not flash keeps its own colour-scheme script. The root mounts the Tooltip provider, and Toast keeps its `Toaster`.
- **Copy-in projects lack `data-font` and the colour seeds.** Their palette is written at install (`/init` cssVars, contracts 2 and 4), and their fonts come from the framework's font loader. Shape, density, motion and loader switch at runtime there too. Recorded in `docs/THEME.md`.
- **The HTML theme reader loads lazily.** Bundling it eagerly added 10.4 KB gzip to the runtime's first script, which failed the `html:smoke` budget. It now loads only for a page with `data-look` or `?look=`.
- **The Electron binary downloads on first start.** Electron 45 has no install script. `create` names this in the desktop next step instead of fetching it during install.
- **Expo fonts through expo-font's entry, not a package plugin.** `writeNativeEnvironment` adds `["expo-font", …]` to `app.json` with Inter 400 to 700 as module paths (`registerNativeFonts`). A plugin of our own would call expo-font's plugin, which runs once per app and so would do nothing after an app's own `expo-font` entry. It would also have to be ESM in a `"type": "module"` package that Expo `require`s. The entry merges into an existing one, works in copy-in Expo apps too, and expo-font resolves module paths wherever the install put them. `expo-font` and `@expo-google-fonts/inter` became required peers of `@fabricator-ui/react-native`. Native keeps Inter for every `font` (the typography session's rule in PLATFORMS.md); 700 joined because Text's `weight="bold"` uses it.
- **Init picks the install method itself.** `getInitDistribution` installs the package in a React or Expo app unless `components.json`, named components, `--distribution source` or a copy-in-only option (`--spinner`, `--icons`, `--rtl`, `--preset`, …) says otherwise, and prints why.

**Evidence**

- `bun run check`: all 31 tasks pass.
- `bun run test`: 14 of 15 packages pass. The web suite fails 2 of 353 files, neither from this plan:
  - `calendar.test.tsx` expects no "Today" on 2026-12-18, which is today's date.
  - `markdown-corpus.test.ts` reads a Python cache under the gitignored `tmp/relay-review/`.
- `packages/cli`: 437 passed (prompts, init's install method, tooling, package theme, Expo fonts, eject and its imports, update, add blocks). `packages/html`: 49 passed.
- `packages/setup`: 158 passed, including target-aware next steps, `toPackageImports` and the package tree with `fabricator.theme.ts`. `DISTRIBUTIONS` moved to `setup.ts`: with `react-package.ts` loaded first, the import cycle left it undefined.
- `apps/web`:
  - The `(create)`, App Shell and create preview tests: 183 passed.
  - Theme and palette-link tests: `theme.test.ts`, and `palette-links.test.ts`, whose links draw the literal palette at the default seeds. A changed seed fails it.
  - `read-theme.test.ts`, `density-usage.test.ts` (the examples' text sizes), `component-page-set.test.ts` and `native/lib/density-scale.test.ts` (Pill at 44pt has a 22pt corner).
- `registry:build`, `react:build`, `react-native:build`, `html:build` and `html:check` pass. The `react:size` budgets were updated, because 121 exports' CSS grew 1–4 KB from the palette links, typefaces and shapes; gzip stayed within tolerance.
- `html:smoke`: the page-setting pages (compact, spacious RTL, `?look=`) and the size budget pass. The only failure is the typography session's `message-response-states` example.
- `native:parity --strict`: `fabricator-root` is clean. The only failures are the typography session's `text` gaps.
- The scaffold lint was checked in `/tmp/fab-lab/cli-app` with Biome 2.6.9: the Expo `index.tsx` and the router-less App Shell roots are clean.
- Expo fonts in the lab app (`/tmp/fab-lab/cli-app/apps/mobile`, hoisted install):
  - A clean `expo prebuild` resolved the module paths. iOS lists the four files in `UIAppFonts` and the Xcode project. Android writes `xml_inter.xml` and registers family "Inter".
  - On the iOS simulator, Inter at 17pt measured 260, 262.7, 266.3 and 268.3 pt wide at 400, 500, 600 and 700. System measured 269.7 to 288.3, so every cut is embedded and picked by weight.
- Site settings with stored pill, compact, snappy, blueprint, Geist and tints: the attributes and seeds before hydration equal those after. A reset leaves `data-shape="squircle"` and no seeds.
- `bun.lock` was stale from `@fabricator-ui/theme` joining `packages/react`, so `bun install --frozen-lockfile` failed. It is current again.
- Consumer lab rerun (`tmp/package-lab/measure-v2.mjs`):
  - Setup: a fresh Vite app (`/tmp/fab-lab/v2-web`) installed from the packed `@fabricator-ui/theme` and `@fabricator-ui/react` tarballs, with Inter and Geist from Fontsource as the CLI adds them, and the HTML runtime built from this checkout.
  - Looks: default, compact, spacious, dark, pill, primary `260_0.2` and Geist.
  - Surfaces: Tailwind with `tailwind.css`, `styles.css` alone, and HTML with `?look=`.
  - React and HTML agree on 1,183 of 1,197 measured values (19 probes, 9 values, 7 looks). The other 14 are Progress, which has no text of its own and inherits the page's body size.
  - `styles.css` alone matches the Tailwind build on every component's height, corner, colour, font, size, weight and line height. Only the layout differs, because the probe's own `className` utilities need the app's Tailwind.
  - Against the first lab:
    - Components draw Inter or Geist instead of the system font or Georgia.
    - The seeds recolour Button to `oklch(0.48 0.195 260)`, with chroma clamped to the gamut.
    - Pill rounds a 36px control by 18px.
    - Compact and spacious HTML pages render; before, they failed to load their components.
  - One gap was found and fixed: an HTML page without a look drew Rounded corners (8px), while an app's default theme draws Squircle (12.15px). The runtime now applies the default theme's attributes, computed at build time (`defaultAttributes`).
  - `tmp/theme-contract/lab-react.png` and `lab-html.png` (pill, primary, Geist, compact) match apart from the probe's own Select label.
- Snippet audit rerun (`tmp/package-lab/audit-snippets.mjs`, 413 HTML snippets at three densities, axe in dark):
  - Every snippet loads, and dark contrast has no failures.
  - Snippets whose text stays fixed across densities fell from 120 to 70, and those with fixed controls from 82 to 78.
  - Off-scale text rose from 26 to 42 snippets. The new cases are Message's 16px reading text and Markdown's em-based sizes against the 15px body. Both come from the typography session's type scale, not from this plan.
  - Two snippets log errors: the typography session's `message-response-states`, and `video-player-captions`, whose captions file is cross-origin to the lab page.
- End-to-end fixes found by the package scenarios:
  - Bun caches manifests and tarballs by name, version and registry. A repacked 0.12.0 therefore installed an earlier run's files, which had no `fabricator-root` and no `theme` prop. With those entries deleted, the install failed its integrity check against the cached manifest. Each run now gets its own `BUN_INSTALL_CACHE_DIR`.
  - `eject` installed only the registry item's `dependencies` (`cn`). Under Bun's isolated install, the app couldn't resolve `@base-ui/react` or `class-variance-authority`. It now also installs every package the ejected source imports that the app doesn't declare, at the installed package's versions (`importedPackages`).
  - With both fixes, `package-mobile`, `package-next` and `package-vite` pass.
- `bun run test:e2e`: all 36 scenarios pass against the dev server. `monorepo-pnpm-electron` skips itself because pnpm isn't installed on this machine.
- `html:smoke` now fails a page whose `<html>` ends without `data-shape`: a page without a look gets the default theme.
- UI, using Relay's browser and headless Chrome (`tmp/theme-contract/axe-pages.mjs`):
  - Pages: the docs introduction, Theme, Install methods, CLI, HTML, Package Imports and Get started.
  - Checked in light and dark, at 390 and 1280 px. Nothing overflows.
  - Get started is axe-clean. The docs pages report only the docs shell's `region` landmark issue, which untouched pages share.
  - On Get started the package card comes first and is selected. The arrow keys switch install method, and the tree and plan follow.

**Open**

- Android: the prebuild output is checked, but the fonts weren't checked on a device; another session was using the emulator.
- Gallery previews: no block uses the migrated example classes, and docs previews render live. `pages:capture` uploads to GitHub attachments, so it waits for approval.

## Acceptance Criteria

| Observable outcome                   | Verification                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Density on a wireframe page          | `html:smoke` page-settings case: `<html data-density="compact">` renders every snippet with no "couldn't load" diagnostic; buttons measure 28px                                                                                                                                                                                                      |
| Missing provider doesn't kill a page | Unit test: `wrapInProviders` with no density chunk renders the island and records one diagnostic                                                                                                                                                                                                                                                     |
| Package font without Tailwind        | Fresh Vite app with only `styles.css`: Button's computed `font-family` starts with the theme's typeface, never a serif; repeated with Tailwind and with `font: "geist"`                                                                                                                                                                              |
| Seeds recolour everything            | Set `--primary-hue: 260; --primary-chroma: .2` on `:root` in the probe: Button, Switch, Checkbox and Progress backgrounds all change; at default seeds every token equals 0.12.0's literal (theme test)                                                                                                                                              |
| Default look matches the site        | Package and HTML Button corners equal the site's at default (`superellipse(1.5)` where supported); changelog entry present                                                                                                                                                                                                                           |
| Runtime theme change                 | Web probe: `setTheme({ density: "compact" })` turns controls to 28px without a reload and keeps the colour seeds; `setTheme({ primary })` keeps shape and density; the same on React Native                                                                                                                                                          |
| No flash with server rendering       | Next.js fixture renders `<html data-shape="pill">` from `getThemeAttributes`; with JavaScript disabled the page still shows the pill look                                                                                                                                                                                                            |
| HTML look param                      | `probe.html?look=primary=260_0.2,shape=pill` and `<html data-look="…">` give the same computed button colour and radius as the React probe with that theme                                                                                                                                                                                           |
| Package by default                   | `create my-app --yes` (Vite and Next.js, with `--mobile`): web and mobile depend on the packages, no `components/ui` copies, `fabricator.theme.ts` present, the app builds                                                                                                                                                                           |
| Fallback to copy-in                  | `create my-app -t astro --yes` prints the fallback note and produces today's copy-in project; `--distribution source` does the same for Vite                                                                                                                                                                                                         |
| Theme file without network           | `create --look primary=260_0.2` with the registry host unreachable succeeds and writes `fabricator.theme.ts`; no `fabricator-theme.css`                                                                                                                                                                                                              |
| Old CLI still works                  | `/init?distribution=package&primary=260_0.2` returns the 0.12 `light`/`dark` shape (route test)                                                                                                                                                                                                                                                      |
| Eject                                | In a package app on the registry's version: `eject button` writes `components/ui/button.tsx` with only package and npm imports, prints each `@fabricator-ui/react/button` import with file and line, changes no other file; after switching those imports by hand, the ejected Button's computed styles equal the package Button's in light and dark |
| Eject guards                         | `eject button --dry-run` writes nothing; with the installed package on another version it exits non-zero naming both versions, and `--force` proceeds; in an app without Tailwind it exits non-zero with the lines to add; `eject login-01` refuses a block                                                                                          |
| Ejected files survive update         | After `eject button`, `update` bumps the package, leaves `button.tsx` unchanged and lists it                                                                                                                                                                                                                                                         |
| Blocks in a package app              | `add login-01` in a package app exits with the copy-in message, not a missing-export error                                                                                                                                                                                                                                                           |
| React Native launches clean          | Fresh package Expo app on the iOS simulator: no yellow box and no `KeyboardProvider` warning in 60 seconds of use                                                                                                                                                                                                                                    |
| Inter weights on device              | Probe text at 400, 500 and 600 measures three different widths, matching the embedded-Inter widths from the lab                                                                                                                                                                                                                                      |
| Pill on phones                       | Phone at default density: default and large Buttons have a corner radius of half their height, by test and screenshot                                                                                                                                                                                                                                |
| `expo install --fix` is safe         | In a fresh package Expo app, keyboard-controller stays at the package's version                                                                                                                                                                                                                                                                      |
| Clean scaffold                       | `create` for web, Expo and Electron, then the project's own `check`: zero errors; Vite build prints no `MODULE_LEVEL_DIRECTIVE` warnings                                                                                                                                                                                                             |
| Examples follow density              | The extended usage test fails on `text-sm` in `examples/base`; the snippet audit reports no author text fixed across densities                                                                                                                                                                                                                       |
| Parity                               | `bun run --cwd apps/web native:parity --strict` passes with the web `FabricatorRoot`                                                                                                                                                                                                                                                                 |
| Get started                          | The Project step selects **Install as a package** by default; choosing Astro shows the fallback note; every emitted command parses in `flags.test.ts`; checked at phone and desktop widths, light and dark, keyboard only, axe clean                                                                                                                 |
| Docs agree                           | `docs/THEME.md`, CLI.md and `AGENTS.md` name the same API, commands and files as the code; every relative link resolves                                                                                                                                                                                                                              |

## Definition of Done

Every task above is checked and every criterion verified, with evidence recorded in this plan. These pass: `bun run check`, `bun run test`, a full `bun run registry:build` (committed indexes updated, nothing gitignored staged), `bun run react:build` and `bun run --cwd apps/web react:size`, `bun run react-native:build`, `bun run html:build` with `html:check` and `html:smoke`, `bun run --cwd apps/web native:parity --strict`, `bun run test:e2e` with the dev server running, and `bun run demo check` if a demo changed. The touched UI was checked in the running site and the lab apps in light and dark, keyboard only, at phone and desktop widths, with axe clean, and on the iOS simulator. The changelog's unreleased page lists the user-visible changes, and `AGENTS.md`, `docs/THEME.md` and the area docs describe what shipped.

# Registry

Declaring items, building them, and which files are authored or generated. Endpoints that serve setup (`/init`, `/create`) are in [CLI.md](CLI.md).

## Authored and generated

Paths under `apps/web/`. Edit only the authored sources; rebuild the rest (contract 6).

| Authored                                                               | What                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| `registry/bases/base/`                                                 | Base UI components, blocks, hooks, libs, `_registry.ts`      |
| `registry/fabricator/shared/`                                          | Base-agnostic source; wins over a base file at the same path |
| `registry/styles/fabricator/*.css`                                     | The style map                                                |
| `registry/fabricator/`                                                 | Foundations, tokens, extra items, design spec                |
| `registry/native/`, `registry/styles/native/*.css`, `examples/native/` | The native tree                                              |
| `registry/{bases,styles,themes,fonts,config,presets}.ts`               | Registry metadata, themes, presets, `registry:base`          |
| `examples/base/*.tsx`                                                  | Docs demos, one flat folder                                  |
| `content/docs/**`                                                      | MDX docs                                                     |

| Generated, committed                                                                                                        | Generated, gitignored                          |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `registry/styles/style-fabricator.css`, `style-native.css`                                                                  | `styles/<base>-<style>/`, `styles/native/`     |
| `registry/**/__index__.tsx`, `__components__/`, `__blocks__.json`, `examples/__index__.tsx`, `examples/native/__index__.ts` | `public/r/**` (except small committed indexes) |
| `app/fabricator.css`, `lib/site-icons.tsx`, `lib/site-icons.<library>.ts`                                                   | `examples/__styles__/`                         |
| `registry/icons/__*__.ts`, `skills/fabricator/wireframes/elements.md` (repo root)                                           | `packages/html/dist/` (repo root)              |

The builder writes scratch source to `registry/base-<style>/` and temporary manifests to `registry-*.json`. Git ignores these paths throughout a build, including an interrupted one. The explorer catalog in `generated/explorer/` and the lock and transform cache in `node_modules/.cache/` are local. Keep `styles/README.md`, the per-component CSS inputs in both style directories, and the handwritten `lib/site-icons-runtime.tsx` and `lib/site-icons-display.ts` tracked.

The icon builder also writes the committed icon index. The native differences generator owns `content/docs/installation/react-native-differences.mdx`. CI checks the checkout after running each producer.

`registry/fabricator/shared/lib/agent-sources.ts` is generated and committed too: `bun run --cwd apps/web agent:sources` writes the npm versions the agent runtime installs Claude Code's and Codex's ACP adapters at, with their lockfiles. Rerun it to move either version, then rerun the agent fixture tests.

## Declaring an item

Items are objects in each folder's `_registry.ts`, typed `Registry["items"]` from `@fabricator-ui/setup/schema` and validated at build time.

```ts
{
  name: "stepper",                   // kebab-case
  type: "registry:ui",
  title: "Stepper",
  description: "A multi-step progress indicator with keyboard navigation.",
  dependencies: [],                  // npm deps beyond the base's index item
  registryDependencies: ["@fabricator/button"],
  files: [{ path: "ui/stepper.tsx", type: "registry:ui" }],
  categories: ["navigation"],
  meta: { fabricator: true },        // true for items declared in registry/fabricator
}
```

- **Type:** `registry:ui` (primitive), `:component` (composed), `:block`, `:page` (route), `:hook`, `:lib`, `:theme` (tokens), `:base` (init payload), `:font`, `:file` / `:item` (config or agent files).
- `registry:page` and `registry:file` need an explicit `target`; blocks use `app/<route>/page.tsx`. The CLI remaps per framework.
- **Names:** blocks `<category>-<nn>` (`auth-01`); examples `<component>-example` or `<component>-<intent>`. An item name is public: renaming one is a breaking change.
- New tokens ship in the item's `cssVars` (`theme`, `light`, `dark`); new CSS (`@utility`, `@keyframes`) in `css`.
- Fabricator's screen blocks are declared in `registry/fabricator/blocks.ts`: the page's route, then the block's `components/`, `lib/` and `hooks/` files, named after its subject (`auth-code-form.tsx`) so two blocks never write the same path. Pure `lib/` files get colocated tests, which are not published. Fabricator blocks compile into `styles/<base>-fabricator/blocks/`, and the Fabricator styles' index and component shards list them, so the site previews them at `/view/<base>-fabricator/<name>`. A block's pictures live in `public/media/` and its source names them from the root (`/media/landing/cafe.webp`); the published item points them at the website (`resolveMediaUrls` in `scripts/registry-component-source.ts`), so an installed page shows them until the project adds its own.
- Their React Native versions are declared in `registry/native/items/screen-blocks.ts`, under the same names: the native files in `registry/native/blocks/<name>/`, then the web block's `lib/` and `hooks/` files they share, which the build reads from the web block's own declaration.
- A Base UI file a Fabricator item ships (`ui/hold-button.tsx`) lives in `registry/bases/base/` beside the base's own; shared code reaches it through `@/registry/bases/__base__/…`.

## Build

- **Pipeline:** placeholders + style map → `createStyleMap` / `transformStyle` from `registry/compiler` → validated registry JSON (`apps/web/scripts/build-registry.mts`). The build also rewrites bare `registryDependencies` to `@fabricator/<name>` and points `meta.links` at this site.
- The web and native builds remove TypeScript and JSX comments from published `registry:ui` and `registry:component` files. Keep maintainer notes in the authored source and consumer-facing component documentation on the docs page.
- **Full build** (canonical, formatted; before committing): `bun run registry:build`. It includes React Native and the React and Tauri explorer catalog.
- **Targeted** (fast, iteration only; in `apps/web`): `bun run registry:build --examples | --indexes | --style <id|all> | --registry <id|all>`. Gitignored output is left unformatted; committed output is formatted as the full build does, so a targeted build leaves no diff of its own.
- **Watched:** `bun ./scripts/watch-registry.mts` (in `apps/web`) builds what it's given (`--style <id>`, `--registry <id>`, `--native`), then rebuilds what each saved source needs (`scripts/registry-watch-model.ts`). The website's `bun run dev` (`base-fabricator`), the React and Tauri demos' Vite plugin and the React Native demo's Metro config run it, so nothing they show is older than its source. A native build also rewrites the page the native Code Editor draws its code in ([PLATFORMS.md](PLATFORMS.md#code-editor-native)). Every build, watched or by hand, takes `node_modules/.cache/registry-build.lock` and waits for the one running, since they share the temporary `registry/<style>` trees.
- **React package** runs `bun run --cwd apps/web react:build` after a registry build and emits the package to `packages/react/dist`. It builds `@fabricator-ui/icons` before compiling the React package, which imports its declarations. The catalog is every `registry:ui`, `registry:component`, `registry:hook` and `registry:lib` item in the `icons-themed` payloads, minus `SITE_ONLY_ITEMS` (`apps/web/scripts/package-catalog.ts`): a new component is packaged by the next build with no list to edit. Server-only items stay copy-in and out of both packages through that list (`agent-runtime`, `agent-stream`): they run agents and read the file system, so an app installs them where its server runs. `ui/` and `components/` files become `./<name>`, `lib/` and `hooks/` files `./lib/<name>` and `./hooks/<name>`; two files claiming one subpath fail the build. The builder rewrites `@/registry/...` imports to relative `.js` ones, prefixes every class with `fab:` (JSX `className`, `cn()`, `cva()` and the constants that reach them, plus `.sr-only` selectors), and fails when a string that reads as Tailwind classes is left unprefixed (`scripts/package-class-check.ts`; deliberate exceptions go in `scripts/package-class-exceptions.json`: the strings, or a reason for a file of classes the package only prints). It writes `packages/react/package.json`'s `exports` and `dependencies` (pinned to the versions `apps/web` resolves), so both are generated: CI fails when the build changes them. CodeMirror's packages (`isSharedEngine` in `package-catalog.ts`) keep caret ranges instead: an app passes the editor its own extensions, and two copies of the engine refuse each other's. `OPTIONAL_PEERS` there (`ai`, `@ai-sdk/react`, `@codemirror/lsp-client`) become optional peers instead of dependencies in both packages, at a caret of the tested version, so an app that never imports the AI SDK bindings or the language server client installs nothing for them.
- **Package CSS.** `dist/styles.css` holds the tokens, `@property` rules, keyframes and the layer order; each module imports it and its own `<file>.css`, so a bundler includes only the CSS of imported components. A utility that four or more files use sits in `styles.css` once (`SHARED_BY`): a copy per file would match its elements once per loaded file. As on the site, the `*:` and `**:` rules leave Tailwind's `:is()` wrapper as they are minified (`lib/fast-child-selectors.mjs`), so the browser can skip them by its ancestor filter. Utilities from different files could repeat and reorder the cascade, so every utility sits in a nested layer `components.lN` in Tailwind's class order, a new layer only where a property family conflicts, and `!important` rules in reversed `iN` layers (`scripts/package-styles.ts`). `dist/tailwind.css` is the theme for an app's own Tailwind, and `dist/base.css` the page base (body type and colours) for an app that wants Fabricator's. The palette in `styles.css` is linked to the colour seeds, and its base layer holds the `data-font` switch and gives package elements `var(--font-sans)` with the Inter stack behind it; text inside a `font-mono` element inherits the mono instead. It also does for the package's own elements what Tailwind's preflight does for a page (`ELEMENT_RESET`), because an app may have no Tailwind: a component may count on no margins, bullets, heading sizes or link underlines. The reset finds the package's elements by their `fab:` class, so the build gives `fab:reset` to one that has no class (`BROWSER_STYLED`, `scripts/react-package-source.ts`). A utility that reads Tailwind's `--spacing` reads `--fab-spacing` in the package, since `--spacing` is the app's. The code font's faces are in it too, with their files in `dist/fonts` (`scripts/code-font-files.ts`).
- After building the React package, `bun run --cwd apps/web react:size` checks each export's minified and gzipped JavaScript, with React and React DOM supplied by the app, and the CSS it pulls in, without the code font's files: a page requests those only when it draws code. JavaScript behind an `import()` counts apart (`lazyGzipBytes`), so moving code out of the first load shows. `IMPORTS` in the script adds a line for one part of a file (`./event-calendar#EventCalendar`), as an app imports it: a file that also exports a part few apps use measures the same whether or not that part loads later. A new export fails until it has a budget. For an intentional change, run the command with `--update` and include the reason for the new numbers in the change.
- **React Native package** runs `bun run --cwd apps/web react-native:build` from the themed native payloads (`public/r/native-themed`), builds `@fabricator-ui/code-editor-native` first, and ships `.tsx` source for Uniwind. A dependency with native code (an `ios`/`android` folder, an Expo module config, or a module of this workspace: `@fabricator-ui/editor-native`, `@fabricator-ui/sweep-native`) becomes an optional peer, its tested version in `devDependencies`, and `fabricator.peers` lists each export's optional peers from its import closure. `OPTIONAL_PEERS` join them with a caret range.
- **Theme package** (`@fabricator-ui/theme`, [THEME.md](THEME.md)) runs `bun run --cwd apps/web theme:build` (`scripts/build-theme-package.mts`); `react:build` and `react-native:build` run it first. It compiles `registry/fabricator/theme.ts`, `native-theme.ts` and `package-fonts.ts` with their import closure into the gitignored `packages/theme/dist`, rewriting `@/registry/fabricator/*` imports to relative ones and failing on any other import, writes `code-font.css`, `hand-font.css` and `fonts/`, and writes `packages/theme/package.json`'s `exports`.
- **React Native package** runs `bun run --cwd apps/web react-native:build` after a fresh registry build. It follows the supported exports through `public/r/native-themed`, resolves package-relative imports and emits typed modules and Uniwind CSS into the gitignored `packages/react-native/dist`. The build resolves dependencies from the package workspace first, then from the Expo demo and web workspace for newly used dependencies. A frozen root install supplies the versions CI checks. Copy-in and package installs share the native compiler and authored source.
- **HTML package** (`@fabricator-ui/html`, wireframes in plain HTML) runs `bun run --cwd apps/web html:build` after a registry build (`apps/web/scripts/build-html-package.mts`). It reads the Base UI items from `public/r/styles/icons-themed/base`, reads every export's props with the TypeScript checker into `manifest.json`, converts the static docs examples in `examples/base` to HTML snippets (`scripts/html-package/example-to-html.ts`), bundles a chunk per item with the runtime in `packages/html/src`, and writes the gitignored `packages/html/dist`. It also writes the skill's committed `skills/fabricator/wireframes/elements.md`. `packages/html/exceptions.json` lists items left out and items with no example that converts, each with a reason and a review date; entries over 180 days old fail the build. `html:check` fails when `elements.md` is stale, an item has no converted example and no exception, or an exception has gone stale; `html:smoke` renders every snippet in Chrome in both themes, failing on load errors, runtime errors, axe violations missing from `packages/html/axe-baseline.json` (`--update-axe` rewrites it) and growth past `packages/html/size-baseline.json`. A new component needs none of this by hand: a static docs example becomes its HTML example.
- Editing an existing example needs no rebuild; adding, removing or renaming one needs `--examples` (the watcher runs it).
- `registry:native --check` compiles without writing; the full `registry:native` waits on the build lock like any other build.
- `--indexes` and the full build write `generated/explorer/catalog.json` from the registry declarations. The React demo and the Tauri mobile bundle use it to find component examples and blocks.

## Output

| Output                                         | Path                                                                       | Served at                                                |
| ---------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------- |
| Published items                                | `public/r/styles/<base>-fabricator/<name>.json`                            | `/r/fabricator/<base>-<style>/<name>.json`               |
| The same with Fabricator Icons                 | `public/r/styles/icons-fabricator/<base>/<name>.json`                      | the same URL with `?icons=fabricator`                    |
| The same, following the theme's icon style     | `public/r/styles/icons-themed/<base>/<name>.json`                          | the same URL with `?icons=fabricator-themed`             |
| Native items                                   | `public/r/native/`                                                         | `/r/fabricator/native/<name>.json`                       |
| Native items, following the theme's icon style | `public/r/native-themed/`                                                  | the same URL with `?icons=fabricator-themed`             |
| Catalogs                                       | `public/r/index.json`, `public/r/config.json`, `public/r/icons/index.json` | `/r/index.json`, `/r/config.json`, `/r/icons/index.json` |

The themed copies import from `@fabricator-ui/icons/themed` and `@fabricator-ui/icons-react-native/themed/<name>`, whose icons draw the theme's [icon style](THEME.md#what-a-theme-is); the packages, eject and blocks in a package app use them. The build writes both copies from one source (`toThemedIconsImports`, `toThemedNativeIconsImports` in `registry/fabricator/fabricator-icons.ts`). Metro doesn't drop unused exports, so the native copy imports one module per icon.

Rewrites are in `next.config.mjs`; the retired blend-mode URLs redirect to the Fabricator one. Endpoints under `/r/**` return `application/json` with permissive CORS and long CDN caching.

## Done when

- [ ] A full `bun run registry:build` ran; the committed indexes changed with it and nothing gitignored is staged.
- [ ] A new placeholder has a rule under `registry/styles/fabricator/`. No lint checks this since the upstream reference map left; look at the compiled class list in `styles/base-fabricator/ui/`.
- [ ] `fabcli add --dry-run` of a new or changed item succeeds against the local registry for each base.

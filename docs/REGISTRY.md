# Registry

Declaring items, building them, and which files are authored or generated. Endpoints that serve setup (`/init`, `/create`) are in [CLI.md](CLI.md).

## Authored and generated

Paths under `apps/web/`. Edit only the authored sources; rebuild the rest (contract 6).

| Authored                                                                   | What                                                |
| -------------------------------------------------------------------------- | --------------------------------------------------- |
| `registry/bases/{base,radix,aria}/`                                        | Components, blocks, hooks, libs, `_registry.ts`     |
| `registry/styles/fabricator/*.css`, `registry/styles/style-<upstream>.css` | Style maps                                          |
| `registry/fabricator/`                                                     | Foundations, overrides, extra items, design spec    |
| `registry/native/`, `registry/styles/native/*.css`, `examples/native/`     | The native tree                                     |
| `registry/{bases,styles,themes,fonts,config,presets}.ts`                   | Registry metadata, themes, presets, `registry:base` |
| `examples/{base,radix,aria}/*.tsx`                                         | Docs demos, flat folders                            |
| `content/docs/**`                                                          | MDX docs                                            |

| Generated, committed                                                                                                        | Generated, gitignored                          |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `registry/styles/style-fabricator.css`, `style-native.css`                                                                  | `styles/<base>-<style>/`, `styles/native/`     |
| `registry/**/__index__.tsx`, `__components__/`, `__blocks__.json`, `examples/__index__.tsx`, `examples/native/__index__.ts` | `public/r/**` (except small committed indexes) |
| `app/fabricator.css`, `lib/site-icons*.ts(x)`                                                                               | `examples/__styles__/`, `.upstream-registry/`  |
| `skills/fabricator/wireframes/elements.md` (repo root)                                                                      | `packages/html/dist/` (repo root)              |

## Declaring an item

Items are objects in each folder's `_registry.ts`, typed `Registry["items"]` from `shadcn/schema` and validated at build time.

```ts
{
  name: "stepper",                   // kebab-case; upstream's name when it replaces one
  type: "registry:ui",
  title: "Stepper",
  description: "A multi-step progress indicator with keyboard navigation.",
  dependencies: [],                  // npm deps beyond the base's index item
  registryDependencies: ["@fabricator/button"],
  files: [{ path: "ui/stepper.tsx", type: "registry:ui" }],
  categories: ["navigation"],
  meta: { fabricator: true },        // true when the item doesn't exist upstream
}
```

- **Type:** `registry:ui` (primitive), `:component` (composed), `:block`, `:page` (route), `:hook`, `:lib`, `:theme` (tokens), `:base` (init payload), `:font`, `:file` / `:item` (config or agent files).
- `registry:page` and `registry:file` need an explicit `target`; blocks use `app/<route>/page.tsx`. The CLI remaps per framework.
- **Names:** blocks `<category>-<nn>` (`login-01`); examples `<component>-example` or `<component>-<intent>`. Check exclusive names against upstream's catalog.
- New tokens ship in the item's `cssVars` (`theme`, `light`, `dark`); new CSS (`@utility`, `@keyframes`) in `css`.
- Fabricator's screen blocks are declared in `registry/fabricator/blocks.ts`: the page's route, then the block's `components/`, `lib/` and `hooks/` files, named after its subject (`sign-in-form.tsx`) so two blocks never write the same path. Pure `lib/` files get colocated tests, which are not published. Fabricator blocks compile into `styles/<base>-fabricator/blocks/`, and the Fabricator styles' index and component shards list them, so the site previews them at `/view/<base>-fabricator/<name>`.
- A Fabricator item whose registry dependencies differ by base lists the extras in `meta.baseRegistryDependencies` (`{ base: ["toast"], radix: ["sonner"], aria: ["sonner"] }` on Event Calendar); the build adds each base's to its `registryDependencies`.

## Build

- **Pipeline:** placeholders + style map → `createStyleMap` / `transformStyle` from `shadcn/utils` → `shadcn build` (`apps/web/scripts/build-registry.mts`). The build also rewrites bare `registryDependencies` to `@fabricator/<name>` and points `meta.links` at this site.
- **Full build** (canonical, formatted; before committing): `bun run registry:build`. It includes React Native and the React and Tauri explorer catalog.
- **Targeted** (fast, iteration only; in `apps/web`): `bun run registry:build --examples | --indexes | --style <id|all> | --registry <id|all>`. Gitignored output is left unformatted; committed output is formatted as the full build does, so a targeted build leaves no diff of its own.
- **Watched:** `bun ./scripts/watch-registry.mts` (in `apps/web`) builds what it's given (`--style <id>`, `--registry <id>`, `--native`), then rebuilds what each saved source needs (`scripts/registry-watch-model.ts`). The website's `bun run dev`, the React and Tauri demos' Vite plugin and the React Native demo's Metro config run it, so nothing they show is older than its source. Every build, watched or by hand, takes `node_modules/.cache/registry-build.lock` and waits for the one running, since they share the temporary `registry/<style>` trees.
- **React package** runs `bun run react:build` to refresh the Base UI payloads and emit the package to `packages/react/dist`. CI uses `bun run --cwd apps/web react:build` with its existing registry output. Both commands build `@fabricator-ui/icons` before compiling the React package, which imports its declarations. The builder walks the Fabricator Icons registry closure for the supported exports, compiles package-prefixed styles, and emits ESM and TypeScript declarations. The registry and package share authored component source.
- **React Native package** runs `bun run react-native:build` from the root, or `bun run --cwd apps/web react-native:build` after a fresh registry build. It follows the supported exports through `public/r/native`, resolves package-relative imports and emits typed modules and Uniwind CSS into the gitignored `packages/react-native/dist`. Copy-in and package installs share the native compiler and authored source.
- **HTML package** (`@fabricator-ui/html`, wireframes in plain HTML) runs `bun run html:build` from the root, or `bun run --cwd apps/web html:build` after a registry build (`apps/web/scripts/build-html-package.mts`). It reads the Base UI items from `public/r/styles/icons-fabricator/base`, reads every export's props with the TypeScript checker into `manifest.json`, converts the static docs examples in `examples/base` to HTML snippets (`scripts/html-package/example-to-html.ts`), bundles a chunk per item with the runtime in `packages/html/src`, and writes the gitignored `packages/html/dist`. It also writes the skill's committed `skills/fabricator/wireframes/elements.md`. `packages/html/exceptions.json` lists items left out and items with no example that converts, each with a reason and a review date; entries over 180 days old fail the build. `html:check` fails when `elements.md` is stale, an item has no converted example and no exception, or an exception has gone stale; `html:smoke` renders every snippet in Chrome in both themes, failing on load errors, runtime errors, axe violations missing from `packages/html/axe-baseline.json` (`--update-axe` rewrites it) and growth past `packages/html/size-baseline.json`. A new component needs none of this by hand: a static docs example becomes its HTML example.
- Editing an existing example needs no rebuild; adding, removing or renaming one needs `--examples` (the watcher runs it).
- `registry:native --check` compiles without writing; the full `registry:native` waits on the build lock like any other build.
- `--indexes` and the full build write `generated/explorer/catalog.json` from the registry declarations. The React demo and the Tauri mobile bundle use it to find component examples and blocks.

## Output

| Output                         | Path                                                  | Served at                                  |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------ |
| Published items                | `public/r/styles/<base>-fabricator/<name>.json`       | `/r/fabricator/<base>-<style>/<name>.json` |
| The same with Fabricator Icons | `public/r/styles/icons-fabricator/<base>/<name>.json` | the same URL with `?icons=fabricator`      |
| Native items                   | `public/r/native/`                                    | `/r/fabricator/native/<name>.json`         |
| Upstream styles, parity only   | `.upstream-registry/<base>-<style>/<name>.json`       | never published                            |
| Catalogs                       | `public/r/registry.json`, `index.json`, `config.json` |                                            |

Rewrites are in `next.config.mjs`; the retired blend-mode URLs redirect to the Fabricator one. Endpoints under `/r/**` return `application/json` with permissive CORS and long CDN caching.

## Done when

- [ ] A full `bun run registry:build` ran; the committed indexes changed with it and nothing gitignored is staged.
- [ ] Every placeholder has a rule in every style map it needs (the build's coverage lint).
- [ ] `shadcn add --dry-run` of a new or changed item succeeds against the local registry for each base.

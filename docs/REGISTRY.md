# Registry

Declaring items, building them, and which files are authored or generated. Endpoints that serve setup (`/init`, `/create`) are in [CLI.md](CLI.md).

## Authored and generated

Paths under `apps/web/`. Edit only the authored sources; rebuild the rest (contract 6).

| Authored                                                               | What                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------ |
| `registry/bases/{base,ui-sdk}/`                                        | Per-base components, blocks, hooks, libs, `_registry.ts`     |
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
| `app/fabricator.css`, `lib/site-icons.tsx`, `lib/site-icons.<library>.ts`                                                                               | `examples/__styles__/`                         |
| `registry/icons/__*__.ts`, `skills/fabricator/wireframes/elements.md` (repo root)                                                                      | `packages/html/dist/` (repo root)              |

The builder writes scratch source to `registry/base-<style>/` and `registry/ui-sdk-<style>/` and temporary manifests to `registry-*.json`. Git ignores these paths throughout a build, including an interrupted one. The explorer catalog in `generated/explorer/` and the lock and transform cache in `node_modules/.cache/` are local. Keep `styles/README.md`, the per-component CSS inputs in both style directories, and the handwritten `lib/site-icons-runtime.tsx` and `lib/site-icons-display.ts` tracked.

The icon builder also writes the committed icon index. The native docs generator owns `content/native-docs/`, component pages marked as native-only and `content/docs/installation/react-native-differences.mdx`. CI checks the checkout after running each producer.

## Declaring an item

Items are objects in each folder's `_registry.ts`, typed `Registry["items"]` from `shadcn/schema` and validated at build time.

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
- **Names:** blocks `<category>-<nn>` (`login-01`); examples `<component>-example` or `<component>-<intent>`. An item name is public: renaming one is a breaking change.
- New tokens ship in the item's `cssVars` (`theme`, `light`, `dark`); new CSS (`@utility`, `@keyframes`) in `css`.
- Fabricator's screen blocks are declared in `registry/fabricator/blocks.ts`: the page's route, then the block's `components/`, `lib/` and `hooks/` files, named after its subject (`sign-in-form.tsx`) so two blocks never write the same path. Pure `lib/` files get colocated tests, which are not published. Fabricator blocks compile into `styles/<base>-fabricator/blocks/`, and the Fabricator styles' index and component shards list them, so the site previews them at `/view/<base>-fabricator/<name>`.
- A Fabricator item whose registry dependencies differ by base lists the extras in `meta.baseRegistryDependencies` (`{ base: ["combobox-window"], "ui-sdk": ["combobox-dialect"] }` on Multi Select); the build adds each base's to its `registryDependencies`.
- A Fabricator item that exists on some bases only names them in `meta.bases` (`["base"]` on Combobox Window, `["ui-sdk"]` on Combobox Dialect and Popup Dialect); the build leaves it out of the others. UI SDK's versions of Base UI items swap and add dependencies in `registry/bases/ui-sdk/ui/_registry.ts`.
- A per-base file a Fabricator item ships (`ui/hold-button.tsx`) lives in `registry/bases/<base>/` beside the base's own; shared code reaches it through `@/registry/bases/__base__/…`.
- On `ui-sdk`, the build renames Base UI's slot and state selectors to UI SDK's (`registry/bases/ui-sdk/slot-dialect.ts`) in compiled source and in every item's `css`. The site's `app/fabricator.css` carries both names, since docs pages render both bases.

## Build

- **Pipeline:** placeholders + style map → `createStyleMap` / `transformStyle` from `shadcn/utils` → `shadcn build` (`apps/web/scripts/build-registry.mts`). The build also rewrites bare `registryDependencies` to `@fabricator/<name>` and points `meta.links` at this site.
- The web and native builds remove TypeScript and JSX comments from published `registry:ui` and `registry:component` files. Keep maintainer notes in the authored source and consumer-facing component documentation on the docs page.
- **Full build** (canonical, formatted; before committing): `bun run registry:build`. It includes React Native and the React and Tauri explorer catalog.
- **Targeted** (fast, iteration only; in `apps/web`): `bun run registry:build --examples | --indexes | --style <id|all> | --registry <id|all>`. Gitignored output is left unformatted; committed output is formatted as the full build does, so a targeted build leaves no diff of its own.
- **Docs previews on UI SDK.** UI SDK has no demos of its own: the build compiles `examples/base` against it (`examples/__styles__/ui-sdk-fabricator/`, skipping demos that import Base UI). Besides the server shards, `examples/__components__/<style>.client.tsx` maps those demos for the client, so a docs page loads them only when a reader picks UI SDK (`components/base-preview.tsx`). `registry/__components__/ui-sdk-fabricator.tsx` holds the Fabricator blocks only, for `/view/ui-sdk-fabricator/<block>`. Component shards leave out hooks and libs: they never render, and a hook's named React import can't sit in the server module graph.
- **Watched:** `bun ./scripts/watch-registry.mts` (in `apps/web`) builds what it's given (`--style <id>`, `--registry <id>`, `--native`), then rebuilds what each saved source needs (`scripts/registry-watch-model.ts`). The website's `bun run dev` (both docs bases, `base-fabricator` and `ui-sdk-fabricator`), the React and Tauri demos' Vite plugin and the React Native demo's Metro config run it, so nothing they show is older than its source. Every build, watched or by hand, takes `node_modules/.cache/registry-build.lock` and waits for the one running, since they share the temporary `registry/<style>` trees.
- **React package** runs `bun run react:build` to refresh the Base UI payloads and emit the package to `packages/react/dist`. CI uses `bun run --cwd apps/web react:build` with its existing registry output. Both commands build `@fabricator-ui/icons` before compiling the React package, which imports its declarations. The builder walks the Fabricator Icons registry closure for the supported exports, compiles package-prefixed styles, and emits ESM and TypeScript declarations. The registry and package share authored component source.
- After building the React package, `bun run --cwd apps/web react:size` checks the minified and gzipped size of each JavaScript export with React and React DOM supplied by the app. For an intentional change, run the command with `--update` and include the reason for the new numbers in the change.
- **React Native package** runs `bun run react-native:build` from the root, or `bun run --cwd apps/web react-native:build` after a fresh registry build. It follows the supported exports through `public/r/native`, resolves package-relative imports and emits typed modules and Uniwind CSS into the gitignored `packages/react-native/dist`. Copy-in and package installs share the native compiler and authored source.
- **HTML package** (`@fabricator-ui/html`, wireframes in plain HTML) runs `bun run html:build` from the root, or `bun run --cwd apps/web html:build` after a registry build (`apps/web/scripts/build-html-package.mts`). It reads the Base UI items from `public/r/styles/icons-fabricator/base`, reads every export's props with the TypeScript checker into `manifest.json`, converts the static docs examples in `examples/base` to HTML snippets (`scripts/html-package/example-to-html.ts`), bundles a chunk per item with the runtime in `packages/html/src`, and writes the gitignored `packages/html/dist`. It also writes the skill's committed `skills/fabricator/wireframes/elements.md`. `packages/html/exceptions.json` lists items left out and items with no example that converts, each with a reason and a review date; entries over 180 days old fail the build. `html:check` fails when `elements.md` is stale, an item has no converted example and no exception, or an exception has gone stale; `html:smoke` renders every snippet in Chrome in both themes, failing on load errors, runtime errors, axe violations missing from `packages/html/axe-baseline.json` (`--update-axe` rewrites it) and growth past `packages/html/size-baseline.json`. A new component needs none of this by hand: a static docs example becomes its HTML example.
- Editing an existing example needs no rebuild; adding, removing or renaming one needs `--examples` (the watcher runs it).
- `registry:native --check` compiles without writing; the full `registry:native` waits on the build lock like any other build.
- `--indexes` and the full build write `generated/explorer/catalog.json` from the registry declarations. The React demo and the Tauri mobile bundle use it to find component examples and blocks.

## Composite library

`bun run composite:build` generates `@fabricator-ui/composite` from the Base UI registry payload and its dependency tree. After a full registry build, CI uses `bun run --cwd apps/web composite:build`, `bun run --cwd apps/web composite:check` and `bun run --cwd apps/web composite:size`. The size budget covers the full module, the stylesheet and a sample using four named imports. Review changes before updating the baseline with `--update`. The package exposes the shared entry point and `./styles.css`. Keep internal dependencies private. Write utility strings in `className`, `cn` or `cva` so the package compiler can prefix them, including values stored in lookup tables.

`composite` is one shared web `registry:lib` item. Its entry point is `lib/composite.tsx`. Keep the supporting files in the same declaration in `registry/fabricator/registry.ts`. Reuse the installed controls through namespaced dependencies. The Composite CSS in `registry/fabricator/composite-theme.ts` scopes inversion and corner roles to Composite primitives. Derive the roles from `radius.ts` and keep the site’s default shape independent. Emit those selectors through both the Composite registry item and the site foundations. Keep density, tint and motion inherited. The lessons live under `/composite/docs` and leave the component page set unchanged. Verify the copied library with both web bases. Track the native adapter separately in the parity exceptions.

## Output

| Output                         | Path                                                  | Served at                                  |
| ------------------------------ | ----------------------------------------------------- | ------------------------------------------ |
| Published items                | `public/r/styles/<base>-fabricator/<name>.json`       | `/r/fabricator/<base>-<style>/<name>.json` |
| The same with Fabricator Icons | `public/r/styles/icons-fabricator/<base>/<name>.json` | the same URL with `?icons=fabricator`      |
| Native items                   | `public/r/native/`                                    | `/r/fabricator/native/<name>.json`         |
| Catalogs | `public/r/index.json`, `public/r/config.json`, `public/r/icons/index.json` | `/r/index.json`, `/r/config.json`, `/r/icons/index.json` |

Rewrites are in `next.config.mjs`; the retired blend-mode URLs redirect to the Fabricator one. Endpoints under `/r/**` return `application/json` with permissive CORS and long CDN caching.

## Done when

- [ ] A full `bun run registry:build` ran; the committed indexes changed with it and nothing gitignored is staged.
- [ ] A new placeholder has a rule under `registry/styles/fabricator/`. No lint checks this since the upstream reference map left; look at the compiled class list in `styles/base-fabricator/ui/`.
- [ ] `shadcn add --dry-run` of a new or changed item succeeds against the local registry for each base.

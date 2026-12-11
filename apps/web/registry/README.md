# Registry

This directory is the source of the component registry. The build
(`../scripts/build-registry.mts`) reads the authored source here and writes the
runtime indexes, the local `styles/` the docs app renders, and the installable
output under `public/r/`. [`docs/REGISTRY.md`](../../../docs/REGISTRY.md) owns
the rules; this file maps the folders.

## Authored

- **`bases/base/`**: the Base UI tree. `registry.ts` plus `ui/`, `lib/`,
  `hooks/`, `blocks/`, `examples/`, `components/` and `internal/`, each with its
  `_registry.ts`. Every per-base file lives here, Fabricator's included.
- **`fabricator/shared/`**: base-agnostic source (`ui/`, `lib/`, `hooks/`,
  `blocks/`). A shared file wins over a base file at the same path. Shared files
  import per-base parts through `@/registry/bases/__base__/…`, which the build
  points at each base.
- **`fabricator/`**: foundations, tokens, motion, looks, the extra items
  (`registry.ts`, `blocks.ts`) and the design spec.
- **`styles/fabricator/*.css`**: the style map, split by component. The build
  joins it into `styles/style-fabricator.css`.
- **`native/`**: the React Native tree, under the same item names.
- **`../examples/base`, `../examples/native`**: the docs demos. See
  [`../examples/README.md`](../examples/README.md).

## Generated

Committed:

- `bases/__index__.tsx`, `__index__.tsx`, `__components__/`, `__blocks__.json`:
  runtime lookups.
- `../examples/__index__.tsx`, `../examples/native/__index__.ts`: demo lookups.
- `styles/style-fabricator.css`, `styles/style-native.css`.

Gitignored:

- `../styles/base-fabricator/`: compiled components the docs app imports.
- `../examples/__styles__/`: demos rewritten onto the compiled components.
- `../public/r/**`: installable registry JSON, except the small committed
  indexes.

Temporary, removed after each build: `base-fabricator/` (the per-style
registry) and `../registry-base-fabricator.json`.

## Styles

`STYLES` in `styles.tsx` lists the style ids a `components.json` may carry
(`nova`, `vega`, …), because the shadcn CLI engine only accepts those
(contract 2). They are names only. Every one installs the Fabricator look,
compiled from `styles/style-fabricator.css` into `public/r/styles/base-fabricator`.

## Registry URLs

Rewrites are in `next.config.mjs`.

| URL                                        | Serves                                                                |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `/r/fabricator/<base>-<style>/<name>.json` | The item for the project's base (`public/r/styles/<base>-fabricator`) |
| `/r/styles/<base>-fabricator/<name>.json`  | The raw build output                                                  |
| `/r/<base>-<style>/<name>.json`            | Retired URLs: permanent redirects to `/r/fabricator/…`                |
| `/init?…`                                  | The `registry:base` payload for `fabricator-ui init`                  |

## Building

From the repo root, `bun run registry:build` runs the full, formatted build.
Run it before committing. In `apps/web`, targeted flags rebuild one artifact
for quick iteration:

```bash
bun run registry:build --examples                 # examples/__index__.tsx
bun run registry:build --indexes                  # runtime registry indexes
bun run registry:build --style base-fabricator    # styles/base-fabricator/ui
bun run registry:build --registry base-fabricator # public/r/styles/base-fabricator
```

| Flag                      | Rebuilds                                                                         | Run after                            |
| ------------------------- | -------------------------------------------------------------------------------- | ------------------------------------ |
| `--examples`              | `../examples/__index__.tsx`                                                      | adding, removing, or renaming a demo |
| `--indexes`               | `bases/__index__.tsx`, `__index__.tsx`, `__blocks__.json`, `public/r/index.json` | changing registry or block metadata  |
| `--style <style\|all>`    | `../styles/<style>/ui`                                                           | editing component source             |
| `--registry <style\|all>` | `../public/r/styles/<style>`                                                     | changing what the CLI installs       |

Flags combine. Editing an existing example needs no rebuild; adding, removing
or renaming one does. Unknown targets fail with the list of valid ids.

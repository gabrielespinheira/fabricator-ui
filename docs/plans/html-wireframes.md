# Fabricator UI in plain HTML: wireframes

**Status** Planned, 2026-12-08. Nothing built yet.

## Goal

Anyone, person or agent, writes a static HTML file, adds one `<script>` tag, and uses every Fabricator UI component as an HTML element. There's no React code, build step, install or copied source.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <script
      type="module"
      src="https://cdn.jsdelivr.net/npm/@fabricator-ui/html@0.11.0/dist/fabricator.js"
    ></script>
  </head>
  <body class="p-6">
    <fab-card class="max-w-sm">
      <fab-card-header
        ><fab-card-title>Invite people</fab-card-title></fab-card-header
      >
      <fab-card-content class="grid gap-3">
        <fab-input placeholder="name@company.com"></fab-input>
        <fab-button wf-toast="Invite sent">Send invite</fab-button>
      </fab-card-content>
    </fab-card>
  </body>
</html>
```

The bar is that nobody touches this feature when a component is added, changed or removed. Element names, attributes, allowed values, docs snippets, the skill's reference and the smoke tests all come from the registry and its examples. The only hand-kept file is a dated exceptions list for components that can't work in HTML. CI fails on any registry component that is in neither the bundle nor that list.

## What exists today

- **Probe, 2026-12-08** (`tmp/wireframe-probe/index.html`). The published `@fabricator-ui/react@0.10.0` renders in a static page with jsDelivr CSS, esm.sh modules and `htm`. It still means writing React through `htm`, covers only the 12 preview components and depends on esm.sh building modules on demand. The first load is slow.
- **`packages/react`** is built by `apps/web/scripts/build-react-package.mts` from the Fabricator Icons Base UI payloads (`public/r/styles/icons-fabricator/base/`). `readPackageRegistryFiles` walks an item's registry closure, and `transformPackageSource` rewrites `@/` imports and prefixes every class with `fab:`. The new builder reuses both.
- **The registry** has 124 `registry:ui` items, 4 `registry:component` items and 46 blocks in that payload. None imports `next/*`. The only framework-flavoured dependency is `next-themes` (Sonner), which works in plain React.
- **The docs examples** (828 files under `examples/base/`) are mostly static JSX with literal props, as in `dialog-demo.tsx`. That makes them convertible to HTML.
- **The plan wireframes** in `docs/plans/chat-expansion/` use a hand-made `wireframe.css` that copies the tokens and has already drifted from the real components.

## Decisions

| Decision                | Pick                                                                                                        | Why                                                                                                                        | Alternatives                                                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rendering               | The real React components, bundled with React into one runtime that turns `fab-*` elements into React trees | The look and behaviour can't drift, and there's no second implementation to maintain                                       | Lit or vanilla web components: a second copy of every component, so drift is guaranteed. CSS-only classes: overlays, menus and selects wouldn't open |
| Package                 | `@fabricator-ui/html`                                                                                       | The runtime is the library in plain HTML; wireframes are its first use, not its only one                                   | `@fabricator-ui/wireframes`: too narrow once people prototype with it                                                                                |
| Component tags          | `fab-` + the kebab-cased export name: `DialogTrigger` → `<fab-dialog-trigger>`                              | Derived, never chosen, so new components need no mapping. Maps 1:1 back to code                                            | Item-scoped names (`fab-dialog-trigger` from item `dialog`): the same thing with an extra rule                                                       |
| Wireframe kit tags      | `wf-` prefix (`wf-note`, `wf-frames`, `wf-placeholder`) and `wf-*` attributes for actions                   | Keeps the few hand-written wireframe tools apart from the generated component tags                                         | Mixing them into `fab-`: an agent couldn't tell which tags exist in real code                                                                        |
| Base                    | Base UI only                                                                                                | It's the primary base, the one the React package uses, and the docs examples are written for it                            | All three bases: triples the bundle and CI for no gain in a wireframe                                                                                |
| Component CSS           | Precompiled from the closure, `fab:`-prefixed, the same compiler as the React package                       | No runtime cost, and it can't collide with the author's classes                                                            | Compiling component classes in the browser: slow and causes a flash of unstyled content                                                              |
| Author layout classes   | `@tailwindcss/browser` at the version the repo pins, loaded by the runtime and fed the Fabricator `@theme`  | `class="grid gap-4 text-muted-foreground"` behaves exactly as in the app, so the layout carries over to code               | Curated layout utilities: hand-kept, and always missing the one class needed                                                                         |
| Dependencies            | Bundled, resolved from `apps/web`'s installs                                                                | The site already installs every registry dependency to render previews, so a new component's dependency needs no edit here | Declaring them in `packages/html`: a manual step on every new dependency                                                                             |
| Hosting                 | npm, served by jsDelivr at versioned URLs; the site redirects `/html.js` to the current version             | Immutable versions, CORS, global CDN, and `npm install` gives an offline copy                                              | The site alone: no immutable history, and Vercel serves big static bundles worse than a CDN                                                          |
| Docs snippets and tests | Generated by converting the Base UI docs examples to HTML                                                   | Every component that has examples gets HTML snippets and smoke tests without anyone writing them                           | Hand-written HTML per component: exactly the manual upkeep this plan avoids                                                                          |

## The HTML API

These rules let an agent write correct markup knowing only a component's React API.

1. **Tags.** Every exported React component of a registry item is `fab-<kebab-export>`: `Card` → `fab-card`, `SidebarMenuButton` → `fab-sidebar-menu-button`. Hooks, `cva` variant functions, constants and types have no tag. Icons are `<fab-icon name="house">`, using the icon's catalog name. A block is `<fab-block name="sidebar-07">`.
2. **Attributes are props, in kebab case.** `default-value` → `defaultValue`, `side-offset` → `sideOffset`. `class` → `className`, `for` → `htmlFor`. `aria-*`, `data-*`, `id`, `style` and `role` pass through. HTML lowercases attribute names, so camelCase can't work.
3. **Values are typed from the manifest.** For booleans, presence means `true` and `="false"` means `false`. Numbers are parsed. String-literal unions are checked against their allowed values. Arrays and objects take JSON (`data='[{"month":"Jan","visitors":186}]'`), or a child `<script type="application/json" slot="data">` for anything longer than a line.
4. **ReactNode props are slots.** A child with `slot="<prop>"` becomes that prop. For Base UI's `render`, `<fab-button slot="render" variant="outline"></fab-button>` inside `<fab-dialog-trigger>` equals `render={<Button variant="outline" />}`. For several nodes, use `<template slot="<prop>">…</template>`.
5. **Children are children.** Plain HTML inside a `fab-*` element becomes React host elements, so `<form>`, `<div class="flex gap-2">` and `<a href>` keep working inside components.
6. **Always close tags.** `<fab-input />` is an open tag in HTML and swallows its next siblings. The runtime detects this for components that take no children and moves the swallowed nodes back as siblings, with a warning that names the line. The docs and the skill teach `<fab-input></fab-input>`.
7. **Function props don't exist in HTML.** Interactivity comes from uncontrolled defaults (`default-value`, `default-open`) and the `wf-*` actions below. A component whose required props are functions is listed in the exceptions with its reason.
8. **Behaviour comes with the component.** Dialogs open, menus navigate by keyboard, tabs switch, and accordions and selects work, because they are the real components.

### Wireframe actions

These are generic attributes, so no component needs special handling.

| Attribute                                                      | Does                                                                                                      | Works on                                                                                                                                          |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wf-open="<id>"`, `wf-close="<id>"`, `wf-toggle="<id>"`        | Clicking sets the `open` state of the element with that `id`                                              | Any component whose manifest has `open` and `onOpenChange` (Dialog, Sheet, Drawer, Popover, Collapsible, Command dialog…), detected automatically |
| `wf-toast="<message>"`, `wf-toast-type="success"`              | Shows a toast through a Toaster the runtime mounts once                                                   | Any clickable element, and `<form>` on submit                                                                                                     |
| `href` on plain `<a>`, or `<a slot="render" href>` in a button | Navigates between wireframe pages                                                                         | Multi-page flows                                                                                                                                  |
| `<form>` without `action`                                      | Submit is prevented (wireframes have no backend). Native validation still shows                           | Forms                                                                                                                                             |
| `wf-state="loading"` on any island                             | Renders its `Skeleton`/pending variant where the component has one, otherwise it's ignored with a warning | States review                                                                                                                                     |

### Wireframe kit

This is the only hand-written UI, and it's kept small on purpose.

- `<wf-note>`: an annotation pinned beside an element (`for="<id>"`) or inline. It's hidden with `?notes=off` and in print with `@media print and (--wf-notes: off)`.
- `<wf-placeholder ratio="16/9" label="Hero image">`: a neutral box for media that doesn't exist yet. Its size is set before load, so nothing shifts.
- `<wf-frames widths="390,768,1440">`: renders the same page in fixed-width iframes, `?wf-frame=<width>`, side by side. It's the way to review phone, tablet and desktop in a browser that can't resize, including Relay's.
- `<wf-states>`: renders its `<template state="empty">`, `<template state="error">`… children as labelled panels, so every state of a region sits on one page.

### Page-level settings

These are set on `<html>`. They read the same tokens the app uses, so they need no upkeep.

- `class="dark"` or `?theme=dark`; `dir="rtl"` (the runtime wraps islands in `DirectionProvider`).
- `data-density="compact|default|spacious"` wraps islands in `DensityProvider`.
- `data-fidelity="low"` maps the colour roles and chart series to greys, flattens shadows and swaps images for placeholders. It's for reviews where colour distracts from structure. It only sets token values, so the token contract keeps it in sync.

## Runtime architecture

Ports and adapters, so the logic is pure and tested without a browser.

| Layer           | Module (`packages/html/src/`)                  | Responsibility                                                                                                                                                                                                                                                                                           |
| --------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain, pure    | `convert/node-to-element.ts`                   | Turns a neutral node tree (`{ tag, attributes, children, text }`) plus the manifest into an element description: component id, typed props, slot props, children. Returns diagnostics: unknown tag with the closest match, unknown attribute with the valid ones, invalid enum value, swallowed siblings |
| Domain, pure    | `convert/coerce.ts`                            | Attribute string → typed value from the manifest type: boolean, number, enum, JSON, string                                                                                                                                                                                                               |
| Domain, pure    | `actions/model.ts`                             | `wf-*` action parsing and target resolution                                                                                                                                                                                                                                                              |
| Adapter, DOM    | `dom/read.ts`                                  | Reads a live element into the neutral node tree, and reads `<template>` and JSON script slots                                                                                                                                                                                                            |
| Adapter, React  | `react/render.ts`                              | Element description → `createElement` with the lazily imported component; per-island error boundary; root providers                                                                                                                                                                                      |
| Adapter, loader | `loader.ts`                                    | Finds islands, imports their chunks in parallel, renders, sets readiness                                                                                                                                                                                                                                 |
| Generated       | `generated/manifest.ts`, `generated/chunks.ts` | Tag → chunk, tag → props schema. Written by the builder, never edited                                                                                                                                                                                                                                    |

**Islands.** An island is an outermost `fab-*` element. Its whole subtree, plain HTML included, becomes one React tree. That keeps compound components in one context: Dialog parts, Sidebar provider and children, Field and Label. Plain HTML outside islands is left alone.

**Custom elements as the hook.** The runtime defines every manifest tag as a light custom element. `connectedCallback` schedules a render for the outermost unrendered ancestor, so markup added later (by DevTools, an agent, or a script) renders too, and `:not(:defined)` hides unrendered islands. The host element becomes `display: contents`, holds React's output and keeps the source tree in memory. A `MutationObserver` on attributes re-renders the island, so editing an attribute in DevTools updates the component.

**Root providers.** Each island renders inside the providers the library expects at app level: Direction, Density, the Tooltip provider and the toast host. The list is `react/root-providers.ts`, the one hand-kept module besides the kit. Smoke tests fail if any component throws a "must be used within" error, so a missing provider surfaces in CI.

**Readiness.** `document.documentElement.dataset.fabReady` is set and `window.fabricator.ready` (a Promise) resolves after every island and the Tailwind pass have rendered. Screenshot tools, Relay and puppeteer wait on it.

**One runtime per page.** A second copy finds `window.fabricator`, logs which versions collided and exits.

## Build pipeline

`apps/web/scripts/build-html-package.mts`, with pure helpers in `apps/web/scripts/html-package/` and their colocated tests. It mirrors `build-react-package.mts`.

1. **Select items.** From the Fabricator Icons Base UI payload, take every `registry:ui`, `registry:component` and `registry:block` item, minus the entries in `packages/html/exceptions.json`. Fail when an exception names an item that no longer exists, or is older than 180 days without a renewed date, so the list can't silently rot.
2. **Collect source.** Use `readPackageRegistryFiles` for the closure, then `transformPackageSource` to prefix classes and resolve `@/` imports, the same as the React package.
3. **Read the API.** A TypeScript program over the transformed source does the following for every item:
   - lists the exported components, meaning values whose type is a function or an exotic component returning a React node;
   - reads each one's props, including types, required flags, string-literal unions (`cva` variants resolve through the type checker), ReactNode props (they become slots) and function props (unsupported);
   - fails on two items exporting the same component name, since tags would collide.

   The output is `manifest.json`: tag, export, item, props with kind and allowed values, slots, whether it takes children, and whether it has `open` and `onOpenChange`.

4. **Generate entries.** One entry module per item re-exports its components. `generated/chunks.ts` maps tag → `import("./items/<item>.js")`. `generated/manifest.ts` holds the slimmed manifest the runtime validates against.
5. **Bundle.** `Bun.build` with `splitting`, ESM, browser target and minification, resolving packages from `apps/web`. React, React DOM and shared libraries land in shared chunks, so a page loads React once plus the chunks of the components it uses. A second build writes `fabricator.standalone.js`, a single non-module file with everything, for `file://` pages opened without a server.
6. **Styles.** Compile `fabricator.css` with the React package's `buildStyles` and the full candidate set. Extract `buildStyles` from `build-react-package.mts` into a shared module, since this is its second use. Add a scoped page base for the `wf-` kit, and the default fonts as `@font-face` with the files shipped in `dist/fonts/`.
7. **Convert examples.** See the next section. Write `dist/snippets/<example>.html`, the skill's reference and the smoke pages.
8. **Report.** Print added, removed and changed tags against the last published `manifest.json` (fetched from jsDelivr; skipped offline). The release step fails if a tag was removed and the unreleased changelog doesn't mention it.

Outputs: `packages/html/dist/` (gitignored, published), `skills/fabricator/wireframes/elements.md` (committed and generated, because the skill must work offline), and smoke pages under `tmp/` (gitignored).

Commands: `bun run html:build` builds; `bun run html:build --check` compares committed generated files and fails on drift. It runs in CI after `react:build`, with the same registry output.

## Examples to HTML

`apps/web/scripts/html-package/example-to-html.ts` is a pure function from a TSX example's source to HTML, or a reason it can't convert.

- **Converts:** JSX elements whose names are imported from the registry become `fab-*`. Literal props become attributes (`{3}`, `{true}`, strings, and object or array literals as JSON). JSX-valued props become slots, `className` becomes `class`, and host elements and text are kept. Module-level `const` arrays used in `.map()` with literal JSX bodies are unrolled.
- **Refuses, with the reason:** hooks, state, event handlers, non-literal expressions, local components and imports from outside the registry. A refused example is reported but doesn't fail the build.
- **Coverage rule:** every item in the bundle needs at least one converted example, or an exceptions entry that says so. This is what makes a new component's HTML support provable in CI without anyone writing HTML for it.

The converted snippets feed four places: the smoke tests, the HTML tab in the docs, `elements.md` in the skill, and `fabricator-ui docs <name> --html`.

## Scenarios

| Scenario                                     | Behaviour                                                                                                                                                                                                                           |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First load or slow network                   | Unrendered islands are hidden by `:not(:defined)` until their chunk renders. Plain HTML shows at once. After 8 s, islands are revealed raw and a small `wf` banner says which chunks are still loading. Nothing stays blank forever |
| CDN unreachable or script blocked            | The page shows raw content. The starter template's 6-line inline script shows "Fabricator runtime didn't load: <url>" when `fabReady` isn't set after 10 s                                                                          |
| `file://` page                               | The CDN module works where the browser allows a module script from an opaque origin (verify in phase 0). Offline `file://` uses `fabricator.standalone.js`                                                                          |
| Unknown tag (`fab-buton`)                    | A dashed error box in place says "Unknown element fab-buton. Did you mean fab-button?", plus a console warning with the source snippet                                                                                              |
| Unknown attribute or bad value               | The component still renders. The console warns once per tag and attribute, with the valid names or values. `?wf-strict` turns warnings into error boxes, for agents checking their own output                                       |
| Self-closing tag                             | Swallowed siblings are moved back, with a warning (rule 6)                                                                                                                                                                          |
| Component throws                             | The island's error boundary shows the message and the tag. The rest of the page renders                                                                                                                                             |
| Missing provider                             | The root providers cover it; if a new one is needed, the smoke tests catch it                                                                                                                                                       |
| Plain `<table>` or `<select>` around `fab-*` | The HTML parser moves the custom elements out of them. The runtime detects `fab-*` directly after a `<table>` that's missing its expected children, and warns to use `fab-table` parts                                              |
| Inline `onclick` inside an island            | Dropped, with a warning pointing to `wf-*` actions. The runtime never evaluates attribute strings                                                                                                                                   |
| `<script>` inside an island                  | Ignored. JSON slots are the only scripts read, with `JSON.parse`                                                                                                                                                                    |
| Dark, RTL, density, reduced motion           | `class="dark"`, `dir`, `data-density`, and the components' own `prefers-reduced-motion` rules                                                                                                                                       |
| Phone and desktop review                     | `<wf-frames>`. Real viewport widths in a normal browser work too                                                                                                                                                                    |
| Print or PDF export                          | `@media print` reveals every island, expands `wf-states` panels and keeps notes unless they're turned off                                                                                                                           |
| Many islands (a 40-section page)             | One `createRoot` per island, chunks fetched in parallel and deduplicated. The smoke suite includes a stress page with a recorded time-to-ready                                                                                      |
| Two runtimes on one page                     | The second exits with a version warning                                                                                                                                                                                             |
| Author classes on a component                | Passed as `className` and compiled by Tailwind browser after React renders (it watches DOM mutations). Readiness waits for that pass                                                                                                |
| A component the library doesn't have yet     | Plain HTML and Tailwind classes sit next to `fab-*` islands, as the chat-expansion wireframes need                                                                                                                                  |
| Strict Content Security Policy               | Needs `script-src cdn.jsdelivr.net` and `style-src 'unsafe-inline'` (Tailwind browser injects styles). Documented; self-hosting from npm avoids the CDN entry                                                                       |

## Distribution

- **npm:** `packages/html`, published with the release by adding it to the loop in `scripts/publish-icons.sh`, with `bun run html:build` as its build step. `scripts/check-versions.ts` adds it to the release unit that bumps `@fabricator-ui/react`.
- **URLs:** `https://cdn.jsdelivr.net/npm/@fabricator-ui/html@<version>/dist/fabricator.js` is the one to pin, and the starter pins it. `https://fabricator.sharphaw.com/html.js` redirects (302) to the current version, for quick experiments. Its CORS and cache headers follow the `/r/:path*` rule in `next.config.mjs`.
- **The repo's own plans:** `bun run dev` serves the unreleased build at `localhost:4000/html/dev/fabricator.js`. The registry watcher's model rebuilds it when component source changes, so plan wireframes can use components before they ship.
- **Cost:** React and React DOM load once, plus each used component's chunk, plus Tailwind browser and the CSS. The build records gzip sizes for a Button-only page, a dashboard block page and the full stress page in `packages/html/size-baseline.json`. A test fails on growth over 10% unless the baseline is updated in the same change, the same pattern as the icon size budget.

## CLI

- `fabricator-ui html new <file>` writes a starter page pinned to the CLI's version: the script tag, the load-failure check, a `wf-frames` toggle and a sample App Shell. `--block <name>` starts from a block instead.
- `fabricator-ui docs <name> --html` prints the converted snippets for a component.
- `fabricator-ui html check <file>` loads the page in headless Chrome, waits for readiness and prints the runtime's diagnostics (unknown tags, attributes, values, errors) as a list. It exits non-zero on errors, so agents can check their own wireframes. It reuses the `puppeteer-core` capture code under `apps/web/scripts/` through a shared module.
- `docs/CLI.md` documents the commands, and the setup package's agent prompt mentions `html new` when the user asks for wireframes.

## Skill

- **`skills/fabricator/wireframes.md`** is hand-written and stable, because it covers conventions, not components:
  - when to wireframe in HTML: exploring a screen before code, plan docs, reviews with people who don't run the app;
  - the starter page;
  - the eight API rules, the actions and the kit;
  - that steps 1 to 6 of the skill's process and the house rules still apply;
  - every state as a `wf-states` panel;
  - checking with `wf-frames` at 390, 768 and 1440 in both themes and in `data-fidelity="low"`;
  - running `fabricator-ui html check`;
  - moving a wireframe to code: tag → export, kebab attribute → camel prop, slot → JSX prop, `wf-*` → real handlers.
- **`skills/fabricator/wireframes/elements.md`** is generated: every tag grouped as in `lib/component-groups.ts`, with its props, allowed values, slots, whether it takes children, and its first converted snippet. Agents grep it for the tag they need. `html:build --check` keeps it current.
- **`SKILL.md`** gets a "Read when" row: "A wireframe, mock-up or HTML prototype → [wireframes.md](wireframes.md)". Step 7 (Build) says that when the deliverable is a wireframe, the build is HTML from `wireframes.md`. Step 8 still applies.
- **`components.md`** keeps choosing components by need. Each name maps to a tag by rule 1, so it needs no change.
- **`evals/evals.json`** gets three cases: a settings page wireframe, a list with an empty and an error state, and a create dialog flow across two pages. Each expects correct tags, closed tags, no function attributes, `wf-states` and a passing `html check`.
- The CLI already copies `skills/fabricator` into projects (`packages/cli/src/setup/skill.ts`), so the generated reference ships with it.

## Website

- **Get started → "HTML and wireframes"** (`content/docs/(root)/html.mdx`, listed after `package-imports` in `meta.json`) covers the starter, the API rules, actions, the kit, settings, offline use, CSP and limits.
- Each component page gets an **HTML** tab beside the code tab for every example that converted, built from `dist/snippets`. Examples that didn't convert show no tab.
- `llms.txt` and the page's `.md` route include the HTML page.
- An unreleased changelog section; `@fabricator-ui/html` is listed under a new distribution heading.

## When the library changes

| Change                    | What happens, with no edit to this feature                                                                                                                                 |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| New component             | Its tags, manifest, chunk, CSS, snippets, docs tab, skill entry and smoke test are generated. CI fails only if none of its examples convert and it has no exceptions entry |
| New prop or variant       | The manifest picks up the new values, so validation, the skill and snippets update                                                                                         |
| New npm dependency        | It resolves from `apps/web`, where the site already installed it                                                                                                           |
| Renamed or removed export | The tag changes or disappears. The build report shows it, and the release fails without a changelog line                                                                   |
| New app-level provider    | The smoke tests fail with "must be used within", and `root-providers.ts` gets one line                                                                                     |
| New token                 | It's in the foundations CSS the builder compiles                                                                                                                           |
| New block                 | It's available as `<fab-block name="…">`                                                                                                                                   |

## Tests

- **Unit (Vitest, colocated):** `coerce`, `node-to-element` diagnostics, the actions model, `example-to-html` for each construct and refusal, tag naming, manifest extraction on fixture components, exception expiry, and the size budget.
- **Browser (puppeteer-core, as in the existing capture scripts):** one generated page per item from its converted snippets. Each page loads the built runtime, waits for readiness and asserts:
  - every island rendered, with the `data-slot` values the React docs preview renders for the same example;
  - no console errors;
  - axe is clean;
  - the light and dark themes both render.

  It also opens one overlay per component that has `open` (keyboard Enter on its trigger), and covers the stress page, `wf-frames`, `wf-states` and the actions. It runs in CI as `bun run test:html` after `html:build`.

- **Parity:** for a sample of examples, a screenshot of the HTML snippet is compared with the docs preview of the same example within a small pixel tolerance. This proves the HTML path is the real component, not something that looks like it.

## Phases

**0. Spike (verify the risks).** Build a throwaway runtime for Button, Dialog, Select, Sidebar and one chart from local registry output.

Done when each of these has a measured answer:

- a CDN module script works on a `file://` page in Chrome, Safari and Firefox;
- Tailwind browser accepts the Fabricator `@theme`, compiles classes React adds after load, and its time to first pass is known;
- Base UI portals and focus traps work from islands;
- the `display: contents` host breaks no layout in the App Shell;
- the self-closing detection works;
- the ReactNode/function prop split from the type checker matches the docs for those five components.

**1. Runtime core.** Domain modules and adapters, with tests, over the 12 components of the React package. Islands, coercion, slots, diagnostics, readiness, root providers.

Done when the probe page rewritten with `fab-*` tags renders identically to the React docs previews and all unit tests pass.

**2. Full catalog.** Item selection, manifest, chunks, CSS, exceptions, example conversion, smoke pages, `--check` and the size baseline.

Done when every registry component is bundled or listed, the smoke suite and axe pass for every bundled item, and CI runs both.

**3. Wireframe kit.** Actions, `wf-note`, `wf-placeholder`, `wf-frames`, `wf-states`, fidelity, density, RTL, print, the load-failure banner, `?wf-strict` and Tailwind for authors.

Done when one page covers each kit feature and passes its browser test in both themes.

**4. Distribution and docs.** npm package, release scripts, site redirect, dev build route, CLI `html new`, `html check` and `docs --html`, the docs page and HTML tabs, changelog and `llms.txt`.

Done when `npx fabricator-ui@latest html new demo.html` opens a working page from the published CDN URL in a clean directory.

**5. Skill and dogfood.** `wireframes.md`, the generated `elements.md`, the `SKILL.md` row and evals. Rebuild `docs/plans/chat-expansion/tool-approval.html` with the runtime and remove what `wireframe.css` no longer needs for it.

Done when the three evals pass with an agent that has only the skill, and the rebuilt plan page passes `html check`.

**Later.** `fabricator-ui html to-tsx <file>`: the converter in reverse, turning a wireframe into a starting React page. Radix and React Aria builds if someone asks for them.

## Files

- **New:**
  - `packages/html/` (`package.json`, `README.md`, `src/` runtime, `exceptions.json`, `size-baseline.json`);
  - `apps/web/scripts/build-html-package.mts`, `apps/web/scripts/html-package/*` with tests;
  - `skills/fabricator/wireframes.md`, `skills/fabricator/wireframes/elements.md` (generated);
  - `content/docs/(root)/html.mdx`;
  - CLI `html` commands with tests.
- **Changed:**
  - `build-react-package.mts` (extract `buildStyles`);
  - `apps/web/package.json` and the root `package.json` (`html:build`, `test:html`);
  - `.github/workflows/ci.yml`, `scripts/publish-icons.sh`, `scripts/check-versions.ts`;
  - `next.config.mjs` (redirect, headers), `registry-watch-model.ts` (dev rebuild);
  - the docs example renderer (HTML tab), `content/docs/(root)/meta.json`, unreleased changelog, `llms.txt`;
  - `skills/fabricator/SKILL.md`, `evals/evals.json`.
- **Owner docs updated in the same change:** `AGENTS.md` (layout row for `packages/html`), `docs/REGISTRY.md` (build bullet and generated-file list), `docs/CLI.md`, `docs/WEBSITE.md` (HTML tab), `docs/MAINTAINING.md` (publish list).

## Contract check

- **1 Superset and 3 namespaced dependencies:** untouched. The runtime consumes registry output and changes no item.
- **4 Token contract:** fidelity and density only set existing tokens.
- **5 Base parity:** no base tree changes.
- **6 Generated output:** `dist/`, `generated/` and `elements.md` are only ever rebuilt, and `--check` enforces it.
- **7 Bun:** `Bun.build` bundles; only the publish script uses `npm publish`.
- **9 Platform parity:** no component API change. HTML is a web distribution, so native needs no entry.

## As built (2026-12-08)

Status and where the build departs from the plan above.

- **Built:** the package and runtime, the builder with type-read attributes and example conversion, the kit, page settings, the standalone file, the smoke test with axe and size baselines, `html:check` in CI, `html new` and `docs --html` in the CLI, the docs page, the redirects, the skill guide, its generated reference and three evals, and the changelog.
- **Toasts** use the Base UI `toast` item, the native implementation on that base. `sonner` is excluded in `exceptions.json` because both export `Toaster`.
- **Author classes** compile with the bundled `tailwindcss` `compile()` against the Fabricator theme, in a lazy chunk, instead of `@tailwindcss/browser`.
- **Icons** ship as one JSON file each, drawn with `createIcon`. A dynamic import per icon made Bun's chunk manifest add 67 KB to the entry. The standalone file bundles them.
- **Attributes are read once.** Changing an attribute after render doesn't re-render; reload the page.
- **Islands that link by id** (`<label for>`, `aria-labelledby`) render once more after their batch, because Base UI looks the label up on commit and each island is its own root.
- **Axe in the smoke test is a baseline.** Most findings come from the docs examples and registry components and show on the website too (icon-only buttons with no name, `aria-expanded` on Time Input's field, Item Group's list role, muted text contrast at 11 to 13 px). New findings fail. Fixing those components is separate work.
- **The stress page** renders every third snippet. All of them at once take about a minute, because each island's commit makes Base UI's lists read computed styles on an ever larger page; 60 islands are ready in about 1.2 s.
- **Not built yet:** `html check` in the CLI (it needs `puppeteer-core` or an HTML parser as a new CLI dependency), the HTML tab on component docs pages, and the `/html/dev` route for unreleased components.

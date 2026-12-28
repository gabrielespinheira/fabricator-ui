# Make Fabricator UI independent of shadcn and keep Tailwind CSS

Status: planning

## Goal and scope

A developer should be able to install `@fab-js/react`, style a button with their own Tailwind classes, and eject just that button without installing shadcn. An app that uses plain CSS should still get a fully styled button. A maintainer should be able to build the same components, registry and documentation without the shadcn CLI or its libraries.

Keep Tailwind CSS 4, Base UI, React Native with Uniwind, the HTML package, Fabricator Icons and the shared `fabricator.theme.ts` contract. Preserve public imports, types, props, refs, variants, `data-slot` values, tokens, keyboard behavior and appearance. Keep both npm scopes on one build. Leave existing apps in their chosen distribution and retain the [MIT notices](../../NOTICE.md).

## Decisions

Both choices are open. The proposal below uses the recommended defaults so their cost and effects can be reviewed together.

| Decision                          | Status | Proposed default and consequence                                                                                                                                                                                                                                                                                        |
| --------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full source installation          | Open   | Lead with packages and `eject`. Keep explicit `--distribution source`, existing projects and current source fallbacks working. This requires Fabricator to own source installation and the templates those setups use. Retiring it would require replacement templates and a migration for existing users.              |
| Upstream and third-party requests | Open   | Keep publishing compatible JSON. For requests outside Fabricator, show the equivalent external CLI command without running it. This changes existing CLI and MCP behavior and requires a breaking release. An optional adapter could preserve the commands at the cost of retaining an external engine for those users. |

## Expected behavior

| Developer's starting point                | Result                                                                                                                                                                                                                                                          |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js or Vite package app with Tailwind | Import `tailwindcss`, then `@fab-js/react/tailwind.css`. Use normal utilities and Fabricator tokens in the same `className`. Existing `@fabricator-ui/*` apps keep their scope.                                                                                 |
| React package app without Tailwind        | Import `@fab-js/react/styles.css` once. Component imports bring their compiled styles. Rendering requires no Tailwind compiler. Web `eject` still checks for Tailwind 4 and shows setup instructions before writing anything.                                   |
| Package app that needs local edits        | `fabcli add button` reports the package import. `fabcli eject button` writes only that component and keeps shared dependencies on the package. Updates preserve the ejected file. Blocks still become local app code.                                           |
| Expo, Electron or Tauri app               | Expo uses the native package, its optional peers and Uniwind. Desktop uses the same React renderer as web. A shared theme produces the same tokens across these surfaces.                                                                                       |
| Existing source app or source-only setup  | `init` preserves project aliases, unrelated registries and the existing theme by default. `add button` resolves the Fabricator item. `update --dry-run` shows the proposed writes. Existing source stays editable and no project silently changes distribution. |
| External registry client                  | Existing `components.json` files, saved registry links, valid style IDs such as `base-nova`, `@fabricator/*` dependencies and web/native item URLs still resolve. Mixed requests are checked before any writes.                                                 |

## Technical approach

### What still depends on shadcn

The [setup planner](../../packages/setup/src/plan.ts) already selects a Fabricator package installer. The [eject command](../../packages/cli/src/commands/eject.ts) already fetches a registry item and rewrites its imports. Keep both. The earlier dependency review found three remaining points of coupling.

- **React runtime.** Of 470 built JavaScript exports inspected, only `message-scroller`, `thread` and `agent-chat` reached `@shadcn/react`. They share [one scrolling primitive](../../apps/web/registry/fabricator/shared/ui/message-scroller.tsx). The native implementation is separate.
- **CLI startup.** Blocking shadcn imports made even `fabcli --version` fail. [Block handling](../../packages/cli/src/blocks/block-files.ts) eagerly imports `shadcn/icons`. [The command runner](../../packages/cli/src/utils/shadcn.ts) also invokes the pinned CLI for source projects, discovery and MCP.
- **Build and site.** The registry compiler, code formatter and v0 export pass syntax trees to shadcn transformers. An isolated type check with `ts-morph` 29.1.1 and shadcn 4.24.1 on 28 produced eight errors. Remove that shared type boundary before upgrading. Keep the TypeScript compiler API migration separate.

### Proposed ownership

Use one Fabricator compiler for the existing authored web and native trees. Keep the current registry files as the interchange format. The same compiled source should drive package builds, previews and copied files. External clients can keep reading it independently.

```mermaid
flowchart TD
    A["Web and native sources"] --> C["Fabricator compiler"]
    B["Style maps and icons"] --> C
    C --> R["Validated registry items"]
    R --> P["React, native and HTML builds"]
    R --> D["Docs and previews"]
    R --> J["Public registry JSON"]
    J --> F["fabcli source and eject"]
    J --> X["External registry clients"]
    P --> I["Package installs"]
```

### Tailwind and component behavior

**Styles.** Reuse [package-styles.ts](../../apps/web/scripts/package-styles.ts) and the [Fabricator foundations](../../apps/web/registry/fabricator/foundations.ts). Inventory the exported variants, animations and utilities currently supplied by `shadcn/tailwind.css`. Define their supported behavior once in Fabricator CSS. Include legacy public utilities even when no demo exercises them. Keep one scroll-fade implementation. Feed this CSS to the site, package compiler, class checker, HTML build, copied projects, manual setup and v0 export. Keep `tw-animate-css` where used.

For example, the [Button source](../../apps/web/registry/bases/base/ui/button.tsx) references `cn-button-variant-outline`. Expand it from the [style map](../../apps/web/registry/styles/fabricator/button.css) into ordinary classes such as `border-border` and `hover:bg-hover` for copied source. Only the package build adds the internal prefix.

Keep internal package classes prefixed with `fab:` in the components layer. Preserve the order `theme, base, components, utilities` and per-file ordering. Consumers write unprefixed utilities. A Tailwind project gets the theme and utility definitions through the existing CSS entry. A plain CSS project gets compiled output.

**Runtime and docs.** Replace the scrolling primitive behind the existing public components and hooks. Reuse the current unread, history, selection and position logic. Preserve the public TypeScript surface without leaking upstream types. Replace `@shadcn/helpers` in the site bridge and both AI helper demos using the existing SDKs. Use recorded turns for verification. Keep the native implementation and test the same behaviors on both platforms.

### Registry, website and CLI

**Build.** Reuse the current [web compiler](../../apps/web/scripts/build-registry.mts), [native compiler](../../apps/web/scripts/build-native-registry.mts) and [package reader](../../apps/web/scripts/package-registry-files.ts). Replace schema imports with shared Zod definitions for the item types, config and fields Fabricator actually accepts and emits. Replace style expansion, icon resolution and registry emission at their existing call sites. Preserve file targets, dependency order, namespacing, comment handling, themed icon variants, URL rewrites, incremental builds and build locking. Reuse the transforms in [code display](../../apps/web/lib/format-code.ts) and [v0 export](../../apps/web/app/%28app%29/%28create%29/lib/v0.ts), with menu, render and font rewrites where used. Read existing preset links and validate them against captured inputs before changing their encoder.

**CLI.** Keep [setup normalization](../../packages/setup/src/setup.ts), [package installation](../../packages/cli/src/setup/package-install.ts), workspace detection, package manager selection, block routing and native peer alignment. Move the icon lookup out of the shadcn import path. Resolve Fabricator items through one catalog reader shared by CLI commands and MCP. Preserve `search`, `view`, `docs`, `info`, `diff`, `doctor`, JSON output, pagination, exit codes and MCP client configuration. Keep stdout clean for JSON and stdio transport. A handoff for an external request must return a clear unsupported result, never report an installation or run another executable automatically.

**Project setup.** Preserve the [current framework rules](../../packages/setup/src/react-package.ts). Start with package setup for Next.js and Vite monorepos and Expo. Keep source setup for TanStack Start, React Router, Astro, Laravel and options such as `--icons`. Replace the [scaffolding calls](../../packages/cli/src/setup/steps.ts) with tested framework starters and Fabricator setup steps. Where a package request is explicit and unsupported, explain the supported choices before creating files.

**Source compatibility.** Use the existing project and alias readers. Resolve the entire dependency graph before writing. Validate URLs, file targets and workspace boundaries, reject cycles and conflicting targets, and deduplicate shared items. Use the same proposed changes for previews and writes. Preserve prompts, overwrite protections and dirty-tree checks. On partial failure list completed steps, untouched files and the safe retry action. Never reset a user's tree or remove a dependency they may still use. Remove the injected shadcn dependency and CSS import from both [init config](../../apps/web/registry/config.ts) and [base metadata](../../apps/web/registry/bases/base/registry.ts). Generate the required utilities in new source projects. Keep working legacy imports in existing apps until an explicit migration can replace them safely. Teach `doctor` to recognize either setup.

### Rollout and recovery

Capture the current catalog and consumer fixtures before replacing any stage. Run the new compiler beside the existing one in temporary output directories. Compare each payload and compiled example, allowing only reviewed dependency and implementation changes. Keep the old implementation available during comparison and remove it after the replacement passes. Do not ship permanent parallel pipelines.

Test the previous published CLI against the candidate registry and the new CLI against the previous registry, including cached responses. If an old payload still requires shadcn, use a verified compatible artifact or stop before writes with an actionable version message. Keep the old public routes usable by older clients. Publish any breaking CLI behavior only through the normal release process with migration notes. Keep the previous matching registry, package and CLI artifacts available for rollback. Never rewrite a consumer's edited files to roll back a release.

## Implementation

- [ ] Capture reference exports, declarations, registry items, dependency graphs, CSS, preset links, CLI responses and representative generated apps. Add regression cases for the behaviors below and demonstrate the current failures with shadcn imports blocked.
- [ ] Replace the Message Scroller primitive and AI demo helpers. Remove `@shadcn/react` from the [authored registry](../../apps/web/registry/bases/base/ui/_registry.ts), then regenerate the registry and React package. Check the three affected exports and both npm scopes.
- [ ] Replace the upstream Tailwind stylesheet in every build, setup and documentation path. Extend [CSS ordering tests](../../apps/web/scripts/package-styles.test.ts) and replace upstream-dependent CSS tests with consumer compilation and browser checks.
- [ ] Move schema validation, icon metadata, presets and code transforms into Fabricator-owned modules. Replace the `shadcn build` subprocess. Compare full, targeted and watched output across web, native, HTML and demos before switching readers.
- [ ] Remove the eager CLI import. Implement catalog discovery and MCP. Verify package setup, blocks and eject with the external engine absent.
- [ ] Replace source setup and template creation, including `init`, `add`, `apply`, `update`, `apps add` and `--app` routing. Use the confirmed policy for external items. Update Create, its generated command and the agent prompt together.
- [ ] Replace test dependencies on installed shadcn internals. Keep compatibility checks in an isolated consumer fixture with a pinned external client. Remove the dependencies from the [site](../../apps/web/package.json) and [CLI](../../packages/cli/package.json), retire the subprocess runner and regenerate package manifests and lockfiles. Verify no remaining import or spawned command requires shadcn.
- [ ] Upgrade `ts-morph` in a separate tested change without overrides. Check syntax tree transforms, parity analysis, displayed code and v0 export.
- [ ] Update [project contracts](../../AGENTS.md), [maintenance](../MAINTAINING.md), [registry](../REGISTRY.md), [CLI](../CLI.md), [styles](../STYLES.md), [theme](../THEME.md), [platforms](../PLATFORMS.md) and [website](../WEBSITE.md) where ownership changes. Update READMEs, installation and MCP guides, agent skills and unreleased notes. Preserve license notices. Verify all examples, diagrams and links against shipped behavior.
- [ ] Run the acceptance matrix and repository checks. Record actual results, differences, screenshot pairs and any unverified paths here before proposing release.

## Acceptance Criteria

| Starting point and action                                                                                                                                                                                                 | Required result                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| In a clean install, block `shadcn` and `@shadcn/*` resolution and execution. Build the site, registry, CLI and packages, then run `fabcli --version`, `create`, `add` and `eject`.                                        | All succeed. Inspect both lockfiles, packed manifests, JS, declarations, CSS and generated projects. No Fabricator-owned production, build or ordinary test path depends on those packages. Keep attribution, schema URLs and isolated compatibility fixtures.                                |
| Render a button in a 320 px container with `className="w-full rounded-full bg-surface-2 px-6"`. Load app Tailwind before and after the component CSS. Repeat without an app compiler.                                     | Both Tailwind cases fill 320 px, have 24 px horizontal padding at a 16 px root, pill corners and the themed surface color. The plain CSS case retains the styled default button. App-specific utilities require an app compiler.                                                              |
| Build themed Next.js, Vite, Expo and mixed desktop starters. Run `add`, add a block, eject a button, edit it and update. Try eject with mismatched versions or missing web Tailwind.                                      | Test fresh apps with `@fab-js/*` and existing apps with `@fabricator-ui/*`. Shared theme settings survive. The block opens, Expo installs needed peers and updates leave ejected code alone. Invalid eject stops before writing and explains the fix.                                         |
| In a source monorepo, use `apps add desktop` and `apps add mobile`. Target one app with `add --app`.                                                                                                                      | The desktop window mounts once, Expo gets its root and native dependencies, and a targeted add leaves sibling apps unchanged.                                                                                                                                                                 |
| Stream a recorded Agent Chat turn, scroll up, select text, prepend history, resize content above the reader and jump to latest. Repeat with reduced motion and keyboard controls.                                         | Follow mode pauses correctly, the visible message stays anchored, unread counts clear on return, and focus and approval controls remain usable. Public hooks type-check.                                                                                                                      |
| Build every catalog twice. Compare web and native item names, file targets, namespaces, dependencies, icon modes, declarations, rendered examples and HTML snippets with the baseline. Open existing preset and v0 links. | No unexplained drops or diffs, unresolved placeholders, CSS drift or duplicate output. Old links load equivalent settings. Displayed code and exported projects compile.                                                                                                                      |
| In Create, select Next.js, then Astro, then Expo. Compare the selected distribution, displayed command, agent prompt and executed steps. Try an explicit unsupported package setup.                                       | Each supported combination produces the promised app. The command explains any implicit fallback. Explicit unsupported options fail before writes.                                                                                                                                            |
| Run a fresh source install for each supported framework and a pre-existing `components.json` app with aliases and a second registry. Repeat init, preview an update and interrupt an install.                             | Correct web or native files and dependencies land once. Preview writes nothing. Preserve aliases and unrelated registries. A dirty update stops unless forced. Only overwrite files covered by the user's choice. Failures report partial work and retry completes without duplicate imports. |
| Request a missing item, malformed JSON, a cycle, an escaping target and a mixed Fabricator/external batch. Test a read-only query with no results and a network timeout.                                                  | Invalid or unsupported batches write nothing. Empty results are distinct from transport errors. CLI and MCP expose useful errors without revealing credentials. A failed operation releases pending UI and permits retry. External requests follow the confirmed policy.                      |
| Run `bun run --cwd apps/web typecheck`, the registry build, native parity and the site build after upgrading `ts-morph`. Check the package tarballs and the dependency tree.                                              | No cross-version `SourceFile` errors, forced resolutions or imports of private shadcn modules.                                                                                                                                                                                                |
| In a separate external client, dry-run `add @fabricator/button` against the local registry. Check old and new CLI/registry combinations, MCP discovery, search, view, docs, apply and doctor.                             | Public URLs, style IDs, existing config, flags, schemas and result formats work as documented. A version mismatch is reported safely. A handoff clearly tells the user which command to run.                                                                                                  |

## Definition of Done

All decisions settled, every implementation item complete, every criterion verified and the following checks passing. Run against fresh installs, keep generated files under their generators and verify a second build leaves the expected tree unchanged.

- **Workspace and demo** — `bun install --frozen-lockfile`, a separate frozen install in `demos/react-native`, `bun run check`, `bun run test`, `bun run demo check`, `bun run build` and `bun audit` in both installs.
- **Artifacts** — `bun run registry:build`, then in `apps/web` run `bun run icons:build`, `bun run theme:build`, `bun run react:build`, `bun run react:size`, `bun run react-native:build`, `bun run native:parity --strict`, `bun run native:differences`, `bun run html:check`, `bun run html:build`, `bun run html:smoke` and `bun run perf page controls contexts spinner loading`. Run `bun scripts/check-versions.ts`, `bun scripts/rebrand.ts --check` and the [CI generated-output checks](../../.github/workflows/ci.yml) on a clean checkout.
- **CLI** — `bun run --cwd packages/cli build`, start `bun run dev`, then run `bun run --cwd packages/tests test:e2e` against the local registry. Include package, source, mixed, existing-project and retired-base cases from the [scenario list](../../packages/tests/README.md).
- **Behavior** — run `node apps/web/registry/fabricator/__tests__/message-scroller.browser.mjs` against the running site and `bun run demo react-native:check` on built devices. Compare phone and desktop screenshots in light and dark. Verify keyboard navigation and a clean axe scan on affected pages. Check docs Markdown and `llms.txt`, Expo on iOS and Android with screen readers, and Electron and Tauri with a shared theme.

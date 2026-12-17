# Maintaining

Pinned tools, releases and deploys. Most of this is the maintainer's job; contributors need only the toolchain notes.

## Upstream

Fabricator UI is a hard fork of shadcn/ui since 0.12.0: nothing syncs from upstream and nothing is compared with it. A fix or idea from upstream is ported by hand like any other change, and its file keeps shadcn's MIT attribution ([NOTICE.md](../NOTICE.md)). The `shadcn` CLI stays the engine of ours; bump it as a tested change of its own and run the CLI's e2e tests.

## Toolchain

- `bunfig.toml` sets `linker = "hoisted"`. Isolated installs make one copy of a package per peer set (`fumadocs-core` with Zod 3 and Zod 4), which breaks type identity and caused a Fumadocs stack overflow.
- Vite+ lints and formats the repo from the root `vite.config.ts`: Oxlint with type-aware rules, Oxfmt in the old Prettier style (import order, Tailwind class order), and `vp staged` in the pre-commit hook. `bun install` runs `vp config`, which points `core.hooksPath` at `.vite-hooks/_`; `vp hooks disable` turns hooks off in one clone.
- Prettier stays for the registry build alone: it formats generated source with `apps/web/package.json`'s Prettier config. Root `overrides` pin `prettier` and `mdast-util-to-markdown` like every other dependency; bump them as a change of their own and rebuild the registry. The [registry output table](REGISTRY.md#authored-and-generated) lists the generator-owned files. The staged hook formats authored component CSS on edit. CI checks the same CSS against the pull request base or previous push revision. Run `bash scripts/check-style-format.sh` for current working changes.
- `turbo.json` sets `"agentGuidance": false` so `AGENTS.md` stays the only agent guidance.
- Turbo runs icon generation before parallel package checks and builds. Type-aware lint also waits for dependencies' built declarations. The icon packages generate their sources when run directly, too.
- The web typecheck runs Next type generation and checks the web project and registry scripts. Web lint runs afterward so it can resolve the generated Next declarations. Native UI is typechecked by the separately installed Expo demo through `bun run demo check`.
- TypeScript 7 runs every typecheck, and `next build` calls its `tsc`. TypeScript 7.0 has no JavaScript API, so code that reads syntax trees imports `@typescript/typescript6` instead of `typescript`. Move it back to `typescript` once 7.1 ships the new API. Consumer typecheck tests (`registry/fabricator/__tests__/consumer-typecheck.ts`) run the installed `tsc`, so they check what a project on TypeScript 7 sees.
- ts-morph stays on the major the pinned `shadcn` needs; bump them together.
- `create`'s backends pin their versions in `BACKEND_VERSIONS` (`packages/cli/src/setup/backend.ts`): the Convex package and both self-hosted Docker images (one convex-backend commit, so they always match), the Supabase CLI and `@supabase/supabase-js`, Hono and `@hono/node-server`, `tsx`, and `expo-crypto` at the Expo SDK's pin. Bump one as its own change; regenerate `templates/backend-convex/convex/_generated` with `convex codegen` or `templates/backend-supabase/src/database.types.ts` with `db:types` when its CLI changes, then run the `backend-*` e2e scenarios with Docker running.
- Fabricator owns the UI icon catalog. The Lucide import and its compatibility fixtures stay at the recorded version. `icons:compare` reports differences against another tag. `icons:animated` refreshes the animation references and `icons:files` refreshes the Charmed files at a pinned ref. See [Icon contributions](../packages/icons-core/CONTRIBUTING.md).

## Releases

- One version for the whole repository, in lockstep: the root `package.json`, every workspace package (the CLI, icon packages, `editor-native`, private apps and packages), the Tauri and Cargo manifests, `bun.lock` and the root `DESIGN.md`'s `fabricatorVersion` (its `version: alpha` is the DESIGN.md format's and stays). There are no changesets and no release bot.
- `/release` (or `/release X.Y.Z`) cuts it: a version commit that writes every version file and a `## [X.Y.Z]` section at the top of [`CHANGELOG.md`](../CHANGELOG.md), the only changelog, on a `release/v*` branch with its pull request. The same commit renames `apps/web/content/docs/changelog/unreleased.mdx` to `vX-Y-Z.mdx`, titles it `Version X.Y.Z`, dates it, adds the GitHub release link, and leaves a fresh `unreleased.mdx` only when changes remain. Its `new` and `updated` frontmatter moves with it; the docs sidebar badges then roll forward on their own ([`WEBSITE.md`](WEBSITE.md#docs)). Feature PRs never touch versions or `CHANGELOG.md`.
- The separately installed React Native demo follows the same version in `demos/react-native/package.json` and `demos/react-native/app.json`. When the release writer omits it, update these mirrors on the source release branch before cutting. Scaffold templates keep their own starter versions.
- CI runs `bun run release:check`, which fails when a version file is out of step or a `release/v*` branch doesn't carry its version (`bun run test:scripts` tests it).
- CI doesn't run the CLI end-to-end tests: a full run takes about 20 minutes. Before pushing a release branch, run every scenario locally (`bun run build`, `bun run --cwd apps/web react:build`, `bun run --cwd apps/web react-native:build`, `bun run cli:build`, `next start --port 4000` in `apps/web`, then `bun run test:e2e`) and say in the release PR that all scenarios passed ([`packages/tests`](../packages/tests/README.md)).

## Deploy

After the release PR merges, run `bun run deploy` from a clean, pushed `main` (`-- --preview` for a preview). It checks versions, publishes the icon packages and `editor-native` (`release:icons`), builds the site locally and uploads it prebuilt to Vercel, then publishes the CLI to npm, tags `fabricator-ui@X.Y.Z` and creates the GitHub release from the changelog section (`release:publish`, `scripts/publish.sh`, which skips a tag or release `/release` already made). It needs `npm login` and `gh auth login`. Releases are published from the maintainer's machine, so npm shows no provenance.

The same pre-site package publish step builds and publishes `@fabricator-ui/react`, `@fabricator-ui/react-native` and `@fabricator-ui/html` after the icon packages. The site's `/html.js` redirects to the `@fabricator-ui/html` version in `packages/html/package.json` on jsDelivr, so publish the package before the site. Get started includes both install methods in every build. After publishing the CLI, verify the package command from the live site in a fresh project against `fabricator-ui@latest` and both published component packages.

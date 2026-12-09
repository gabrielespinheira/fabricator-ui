# Maintaining

Upstream syncs, pinned tools, releases and deploys. Most of this is the maintainer's job; contributors need only the toolchain notes.

## Upstream sync

- Upstream code enters only through `bun run sync:upstream --ref <sha|tag>`. It writes pristine files to the `upstream/shadcn` vendor branch and records the SHA in `upstream.lock.json`. Merge that branch into `main`; resolve conflicts in the merge commit.
- Then run `bun run rebrand`, the full `bun run registry:build` and `bun run test:parity --styles all`. The parity check applies the same rebrand rules to upstream, so it confirms everything else matches exactly.
- Port upstream's changes into every override: `git diff <old>..<new> -- apps/web/registry/bases/<base>/ui/<component>.tsx`.
- Keep Fabricator changes in new files (style maps, tokens, exclusive items, site components); give upstream-derived files the smallest edit that works. That keeps the next merge small.
- A deliberate divergence (a bug fix) goes in `scripts/parity-exceptions.json` with its reason and date. Report it upstream and remove the entry when upstream ships the fix.

## Toolchain

- `bunfig.toml` sets `linker = "hoisted"`. Isolated installs make one copy of a package per peer set (`fumadocs-core` with Zod 3 and Zod 4), which breaks type identity and caused a Fumadocs stack overflow.
- Vite+ lints and formats the repo from the root `vite.config.ts`: Oxlint with type-aware rules, Oxfmt in the old Prettier style (import order, Tailwind class order), and `vp staged` in the pre-commit hook. `bun install` runs `vp config`, which points `core.hooksPath` at `.vite-hooks/_`; `vp hooks disable` turns hooks off in one clone.
- Prettier stays for the registry build alone. Root `overrides` pin `prettier` 3.6.2 (the build formats generated source with `apps/web/package.json`'s Prettier config; another version breaks parity) and `mdast-util-to-markdown` 2.1.2 to upstream's versions. Bump them only with upstream, then rerun `test:parity`. Oxfmt ignores everything that build writes.
- `turbo.json` sets `"agentGuidance": false` so `AGENTS.md` stays the only agent guidance.
- TypeScript 7 runs every typecheck, and `next build` calls its `tsc`. TypeScript 7.0 has no JavaScript API, so code that reads syntax trees imports `@typescript/typescript6` instead of `typescript`. Move it back to `typescript` once 7.1 ships the new API. Consumer typecheck tests (`registry/fabricator/__tests__/consumer-typecheck.ts`) run the installed `tsc`, so they check what a project on TypeScript 7 sees.
- ts-morph stays on shadcn's major (`shadcn` 4.23 needs ts-morph 26); both move with an upstream sync.
- Fabricator owns the UI icon catalog. The Lucide import and its compatibility fixtures stay at the recorded version. `icons:compare` reports differences against another tag. `icons:animated` refreshes the animation references and `icons:files` refreshes the Charmed files at a pinned ref. See [Icon contributions](../packages/icons-core/CONTRIBUTING.md).

## Releases

- One version for the whole repository, in lockstep: the root `package.json`, every workspace package (the CLI, icon packages, `editor-native`, private apps and packages), the Tauri and Cargo manifests, `bun.lock` and the root `DESIGN.md`'s `fabricatorVersion` (its `version: alpha` is the DESIGN.md format's and stays). There are no changesets and no release bot.
- `/release` (or `/release X.Y.Z`) cuts it: a version commit that writes every version file and a `## [X.Y.Z]` section at the top of [`CHANGELOG.md`](../CHANGELOG.md), the only changelog, on a `release/v*` branch with its pull request. The same commit renames `apps/web/content/docs/changelog/unreleased.mdx` to `vX-Y-Z.mdx`, titles it `Version X.Y.Z`, dates it, adds the GitHub release link, and leaves a fresh `unreleased.mdx` only when changes remain. Its `new` and `updated` frontmatter moves with it; the docs sidebar badges then roll forward on their own ([`WEBSITE.md`](WEBSITE.md#docs)). Feature PRs never touch versions or `CHANGELOG.md`.
- The separately installed React Native demo follows the same version in `demos/react-native/package.json` and `demos/react-native/app.json`. When the release writer omits it, update these mirrors on the source release branch before cutting. Scaffold templates keep their own starter versions.
- CI runs `bun run release:check`, which fails when a version file is out of step or a `release/v*` branch doesn't carry its version (`bun run test:scripts` tests it).
- CI doesn't run the CLI end-to-end tests: a full run takes about 20 minutes. Before pushing a release branch, run every scenario locally (`bun run build`, `bun run --cwd apps/web react:build`, `bun run --cwd apps/web react-native:build`, `bun run cli:build`, `next start --port 4000` in `apps/web`, then `bun run test:e2e`) and say in the release PR that all scenarios passed ([`packages/tests`](../packages/tests/README.md)).

## Deploy

After the release PR merges, run `bun run deploy` from a clean, pushed `main` (`-- --preview` for a preview). It checks versions, publishes the icon packages and `editor-native` (`release:icons`), builds the site locally and uploads it prebuilt to Vercel, then publishes the CLI to npm, tags `fabricator-ui@X.Y.Z` and creates the GitHub release from the changelog section (`release:publish`, `scripts/publish.sh`, which skips a tag or release `/release` already made). It needs `npm login` and `gh auth login`. Releases are published from the maintainer's machine, so npm shows no provenance.

The same pre-site package publish step builds and publishes `@fabricator-ui/react`, `@fabricator-ui/react-native` and `@fabricator-ui/html` after the icon packages. The site's `/html.js` redirects to the `@fabricator-ui/html` version in `packages/html/package.json` on jsDelivr, so publish the package before the site. Keep `FABRICATOR_PACKAGE_SETUP` off for the first production build. After the matching `fabricator-ui@latest` and both component packages pass fresh-install checks, enable it for the next site build to expose the Get started choice.

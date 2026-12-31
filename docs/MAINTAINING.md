# Maintaining

How to release Fabricator UI and bump what it pins.

## Releases

The whole repository shares one version. Feature pull requests never change it, or `CHANGELOG.md`.

1. **Cut.** `/release` opens a `release/v*` pull request into `main`. If it misses one of these, commit it on the source branch before the cut:
   - `demos/react-native/package.json` and `app.json`
   - each Tauri app's `tauri.conf.json`, `Cargo.toml` and `Cargo.lock`
   - `fabricatorVersion` in `DESIGN.md`, not its `version`
   - `skills/fabricator/wireframes/elements.md`, written by `bun run --cwd apps/web html:build`
   - the docs changelog: `unreleased.mdx` becomes `vX-Y-Z.mdx`, with a title, date and GitHub release link ([format](WEBSITE.md#docs))
2. **Test.** CI skips the [CLI end-to-end tests](../packages/tests/README.md), which take about 20 minutes. Run them all and say so in the pull request:

   ```bash
   bun run build
   bun run --cwd apps/web react:build
   bun run --cwd apps/web react-native:build
   bun run --cwd packages/cli build
   bun run --cwd apps/web start # leave running
   bun run --cwd packages/tests test:e2e
   ```

3. **Merge.** On the pull request, Relay runs the checks in [`relay.json`](../relay.json), packs the npm packages and uploads the site without making it live. Merge when it's green.
4. **Publish.** Approve npm in Relay. It then puts the site live, tags the release and syncs `next`.
5. **Verify.** Run the live site's install command in a fresh project, for web and React Native.

Good to know:

- npm goes out before the site, so a new CLI must still work with the previous registry.
- Only a site built from the exact merged code can go live. Without one, publishing stops.
- The upload uses this Mac's Vercel login, on the `sharphaw` team.
- To inspect the npm packages, run `bun run registry:build && bun run pack:npm` and open `dist/npm`. `@fab-js/*` and `fabcli` are the same builds under short names.
- `bun run deploy` is the old flow and also publishes. Never run it alongside Relay. For a manual preview, use `./scripts/deploy.sh --preview`.

## Bumping a pin

Give each bump its own change.

- **Bun:** move `packageManager`, CI's `bun-version` and `@types/bun` together. Installs reject packages newer than 48 hours. If you can't wait, exempt the exact `@types/bun` and `bun-types` versions in `bunfig.toml`, then remove the exemption.
- **Base UI:** stay on 1.9.0 until `bun run --cwd apps/web perf controls` passes on a newer version. In 1.10.0, edge-aligned slider thumbs force a synchronous update on mount.
- **Reanimated and Worklets:** bump together and test the native builds. Stay on 4.8 and 0.14: Expo 58.1.5 can't build Worklets 0.15 on Android.
- **TypeScript:** the generators stay on `@typescript/typescript6`, because 7.1 has a different compiler API. To move them, port them and compare their output.
- **`ts-morph`:** check the registry build, native parity, displayed code and v0 export.
- **Prettier and `mdast-util-to-markdown`:** rebuild the registry. Prettier formats only generated source; `bun fmt` does the rest.
- **`css-select` and `minimatch`:** overridden in the root and `demos/react-native`. Drop the first when `react-native-svg` resolves a patched version, the second when the Expo and Vercel tools do. Then run `bun audit` in both and check SVG styles and Expo bundling.
- **`create` backends:** versions are in `BACKEND_VERSIONS`. After a bump, regenerate that template's files in `packages/cli/templates`, then run the `backend-*` end-to-end tests with Docker running.
  - Convex: `backend-convex/convex/_generated`, with `convex codegen`
  - Convex Auth: `auth/convex/backend/_generated`, then try the sign-in flow
  - Supabase: `backend-supabase/src/database.types.ts`, with `db:types`
- **Agent skills `create` installs:** run `bun run --cwd packages/cli skills:sync` and read the diff before committing, because agents follow these files. Add or rename a skill in `SKILL_SETS`.
- **Lucide:** frozen. `bun run --cwd packages/icons-core compare --ref <version>` shows what changed since our import.

## Toolchain traps

- `bun run check` skips React Native UI. `bun run demo check` covers it, and CI runs its type check.
- Source that people copy must compile in stricter apps: no enums, parameter properties, unused imports or unchecked index access. `apps/web/tsconfig.copied.json` and `strict-consumer.test.ts` check it on the web, `demos/react-native/tsconfig.copied.json` in React Native. The native npm package ships TypeScript, so an error there fails the type check of every app that installs it.
- In a `package.json` script, `bun lint`, `fmt`, `check` and `compile` run the script of that name if there is one, which can loop until the machine runs out of processes. Pass `--no-script`.
- The pre-commit hook stages the whole of a partly staged file. `git config --unset core.hooksPath` turns hooks off until the next `bun install`.
- Keep the web tests at four workers. With more, they time out during builds.
- The generated-file checks need a clean Git tree. The HTML and performance checks need Chrome.

## Upstream

Fabricator UI is a hard fork of shadcn/ui since 0.12.0. Nothing syncs from it. Port a fix by hand and keep shadcn's MIT attribution ([NOTICE.md](../NOTICE.md)).

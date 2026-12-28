# @fabricator-ui/tests

End-to-end tests for installing Fabricator UI. Each scenario creates a real app with this checkout's CLI, adds components from a running registry, then type-checks and builds the app.

CI doesn't run them, because a full run takes about 20 minutes. Run the scenarios your change touches before its pull request, and all of them before a release ([`docs/MAINTAINING.md`](../../docs/MAINTAINING.md#releases)).

## Run

Start the registry and leave it running:

```bash
bun run dev   # http://localhost:4000
```

In a second terminal, build what the scenarios install, then run them:

```bash
bun run registry:build
bun run --cwd packages/cli build
bun run --cwd apps/web react:build
bun run --cwd apps/web react-native:build

bun run --cwd packages/tests test:e2e --only create-next,package-vite
```

| Option                    | Use                                                       |
| ------------------------- | --------------------------------------------------------- |
| `--only <names>`          | Run some scenarios, comma-separated. Without it, all run  |
| `--keep`                  | Keep the apps, which are otherwise removed when they pass |
| `FABRICATOR_REGISTRY_URL` | Test another registry; `http://localhost:4000` by default |

Apps are created in the system's temporary folder. The workspace's own packages install from local tarballs (`src/local-npm.ts`) and the rest from npm, so the tests cover this checkout, published or not.

The npm and pnpm scenarios choose Biome and Turborepo because the default tooling and runner both select Bun. Backend and desktop monorepo scenarios check the lockfile before building.

## Scenarios

| Name                                                          | Covers                                                                                     |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `package-next`, `package-vite`                                | The React package in a monorepo: styles, App Shell, `add`, `eject` and a build             |
| `package-mobile`, `package-mixed`                             | The React Native package, with iOS and Android bundles; `mixed` adds web and desktop       |
| `create-<framework>`                                          | Copy-in `create` for each framework, built                                                 |
| `create-everything`                                           | `--all`, and a Tauri window without glass                                                  |
| `monorepo-<package manager>-<desktop>`                        | Next.js, Expo and a desktop app together. Skipped when the package manager isn't installed |
| `monorepo-web`, `monorepo-web-tinted`                         | A web monorepo, and components that depend on shared libs                                  |
| `monorepo-grow`                                               | What comes after `create`: `apps add`, `add --app`, `doctor` and `update`                  |
| `desktop-only`, `mobile-only`                                 | `--no-web`                                                                                 |
| `backend-*`                                                   | Convex, Supabase and Hono                                                                  |
| `sign-in-and-pages`                                           | `--auth` and `--blocks`                                                                    |
| `tooling-*`, `react-router-eslint`                            | Bun, Biome, Vite+ and ESLint                                                               |
| `expo`                                                        | Every React Native component copied into a fresh Expo app, bundled and type-checked        |
| `vite-base`, `vite-lucide`, `next-base`, `next-monorepo-init` | `init` in new projects                                                                     |
| `existing-shadcn`, `configured-shell-in-shadcn`               | `init` in a project that already uses shadcn/ui                                            |
| `init-existing-agents`, `removed-base`                        | Existing agent files are kept, and removed base libraries are refused                      |

The scenarios are in `src/e2e.ts`. Backend scenarios check files and builds; [`docs/CLI.md`](../../docs/CLI.md#done-when) lists what to run by hand with Docker.

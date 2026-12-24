# Contributing

Thanks for helping build Fabricator UI. The rules every change follows (human or agent) are in [`AGENTS.md`](AGENTS.md), with the details per area in [`docs/`](docs/); this page covers the mechanics.

## Setup

Use [Bun](https://bun.sh) 1.5 (the `packageManager` pin) and the Node.js version in `engines.node`, both in the root `package.json`. CI reads the same pins. Settings for the formatter, linter and installs are in `bunfig.toml`.

```bash
bun install
bun run registry:build   # generate the local registry on a fresh clone
bun run dev              # website + registry on http://localhost:4000
```

See [registry output ownership](docs/REGISTRY.md#authored-and-generated) for the tracked indexes and ignored build products.

## Common tasks

| Task                                                                          | Command                                                                                                                                                     |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full registry build (run before committing registry changes)                  | `bun run registry:build`                                                                                                                                    |
| Fast targeted builds while iterating                                          | `cd apps/web && bun run registry:build --style base-fabricator` (also `--registry`, `--examples`, `--indexes`); `bun run dev` and the demos rebuild on save |
| Format, lint, types                                                           | `bun run check`                                                                                                                                             |
| Format and fix what lint can                                                  | `bun fmt && bun lint --fix`                                                                                                                                 |
| Unit tests                                                                    | `bun run test`                                                                                                                                              |
| CLI end-to-end tests (dev server running, `bun run --cwd packages/cli build`) | `bun run --cwd packages/tests test:e2e`                                                                                                                     |
| Run the local CLI against a project                                           | `FABRICATOR_REGISTRY_URL=http://localhost:4000 bun packages/cli/src/index.ts add button -c ~/my-app`                                                        |
| Run a demo                                                                    | `bun run demo <command>`, such as `react`, `electron` or `react-native:ios`                                                                                 |

The demos and their commands are in [`demos/`](demos/README.md). CI and the root
scripts skip them; check one you changed with `bun run demo check`.
Prerequisites and verification are in [`docs/PLATFORMS.md`](docs/PLATFORMS.md).

Bun runs the tests (`bun test`), type checks (`bun check`), linting
(`bun lint`) and formatting (`bun fmt`). Test files import from `"vitest"`, which
`bun test` provides; each package's tsconfig loads its types from
`bun-types/vitest`. Tests find files from their own folder
(`path.resolve(import.meta.dirname, "..")`), never `process.cwd()`, so
`bun test` passes from the root as well as from each package.

## Where to start

| You're changing                  | Read                                                   |
| -------------------------------- | ------------------------------------------------------ |
| A component, example or block    | [`COMPONENTS.md`](COMPONENTS.md)                       |
| A new component's group          | [`docs/COMPONENT-GROUPS.md`](docs/COMPONENT-GROUPS.md) |
| A look, token, motion or density | [`docs/STYLES.md`](docs/STYLES.md)                     |
| React Native, desktop or icons   | [`docs/PLATFORMS.md`](docs/PLATFORMS.md)               |
| Registry items or the build      | [`docs/REGISTRY.md`](docs/REGISTRY.md)                 |
| The CLI or the Get started page  | [`docs/CLI.md`](docs/CLI.md)                           |
| The website                      | [`docs/WEBSITE.md`](docs/WEBSITE.md)                   |
| A screen or demo's design        | [`DESIGN.md`](DESIGN.md)                               |

## Commits and releases

- Conventional Commits with a scope: `feat(registry): add stepper`, `fix(cli): …`, `chore(deps): bump shadcn to 4.24.1`.
- Every package shares one version. Don't change versions or `CHANGELOG.md` in a feature pull request; the maintainer cuts releases with `/release` ([`docs/MAINTAINING.md`](docs/MAINTAINING.md)).
- Pull requests describe what changed, which bases and styles were touched, and include screenshots for visual changes.
- Upload screenshots, recordings and visual review sheets to GitHub attachments (`gh pr comment <pr> --attach <file>`) and use their URLs in Markdown. Record the URL and original file's SHA-256 in [`docs/screenshot-attachments.json`](docs/screenshot-attachments.json). Keep session captures local and ignored; verify anonymous downloads before removing any tracked capture or changing its consumers. Product artwork, icons and diagrams remain source assets.

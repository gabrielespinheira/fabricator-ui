# Dependency majors and toolchain

Started 2026-12-09. Goal: run on the latest majors so projects that use Fabricator UI can upgrade without our pins or peers blocking them. The repo moves to Vite+ for lint and format, TypeScript 7 runs every typecheck, and the native stack moves to the newest libraries Expo SDK 58 can run.

## Decisions

- **Lucide:** remove it from the repo's own dependencies (demos, native app). It stays a pack users can pick, so the site switcher, the `vite-lucide` e2e project, `lucide-react` in `apps/web` and the parity fixture in `packages/icons` stay.
- **Native:** stay on stable Expo SDK 58 (React Native 0.88). SDK 59 is a canary on 2026-12-09, and React Native 0.89 needs it. The demo runs the newest libraries that support 0.88, outside Expo's tested set, listed in `expo.install.exclude`.
- **Lint and format:** Vite+ (Oxlint and Oxfmt) replaces ESLint and Prettier for the repo, configured the way `packages/cli/src/setup/tooling.ts` writes new monorepos. Prettier 3.6.2 stays inside the registry build only: it formats generated source, and parity with upstream depends on that exact output (MAINTAINING.md).
- **TypeScript 7:** `typescript` is 7.x and every typecheck runs its native `tsc`. TypeScript 7.0 has no JS API, so code that walks syntax trees imports `@typescript/typescript6` 6.0.2, the official API package.
- **Pins:** published packages declare peer ranges, not exact versions. Registry items stop pinning exact versions of packages we choose (Uniwind, Legend List, TanStack Virtual, temporal-polyfill, compose-refs, d3), so `add` never downgrades a project. Upstream's own pins (`recharts@3.8.0`) stay for parity.

## Phases

1. **Vite+ lint and format.** Root `vite.config.ts` with `fmt` (current Prettier options, import order, Tailwind sorting), `lint` (`typeAware`, `typeCheck`, React, React Hooks, Next.js and import rules close to the ESLint config), and a `staged` block; `.vite-hooks/` for pre-commit and commit-msg. Remove ESLint, typescript-eslint, eslint-config-next, the Prettier plugins and per-package Prettier configs. Keep `prettier` 3.6.2 and its two plugins as registry build dependencies. Ignore generated output and keep upstream-derived trees' formatting stable, measured before the rewrite.
2. **TypeScript 7.** Bump `typescript` everywhere, Next.js 16.5.1 (its build runs the project's `tsc`), move compiler-API users to `@typescript/typescript6`, drop `moduleResolution: "node"` from `tsconfig.scripts.json`.
3. **Majors:** motion 15 (site and `@fabricator-ui/icons`), commander 15 (the CLI's `engines.node` becomes `>=22.12.0`). ts-morph stays on 26 until the upstream sync: shadcn 4.23 types its transformers against ts-morph 26, and shadcn 4.24 (ts-morph 28) comes with that sync.
4. **Native:** Reanimated 4.8.1, Worklets 0.14.1, Gesture Handler 3.5.1, SVG 15.16.2, Keyboard Controller 1.25.0, React Native 0.88.2; widen `@fabricator-ui/react-native` and `icons-react-native` peers; unpin native registry items; drop `lucide-react-native` from the demo. Rebuild the iOS app and check it in the simulator.
5. **The rest:** fumadocs (core and UI 16.19.11, MDX 15.6.6, docgen 3.2.2), jotai, shiki, postcss, lru-cache, undici, turbo, commitlint, sharp, simple-icons, `@types/lodash`; `@types/node` aligned to Node 22 (`.nvmrc`); remove the unused `@paper-design/shaders-react`.

Each phase ends with `bun run check`, `bun run test`, a full `bun run registry:build` and `bun run test:parity`, and `bun run demo check`.

## Not in scope

- Expo SDK 59 and React Native 0.89: when SDK 59 is stable.
- The CLI templates' versions (`TOOLING_VERSIONS`, Electron, Tauri, Vite): a separate change, since it alters what new projects get.
- `recharts`, `shadcn` and ts-morph 28: they move with an upstream sync.
- fumadocs-mdx 16 and fumadocs-core/UI 16.20: released together on 2026-12-07; MDX 16 replaces `defineDocs` with the Macro API and makes collections async, so the docs site's content layer needs its own migration. It changes nothing for consumers.

import { readdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"

import { FABRICATOR_EXCLUDED_ITEMS } from "../registry"
import { typecheckAsConsumer } from "./consumer-typecheck"

const WEB = fileURLToPath(new URL("../../../", import.meta.url))

// Every source a monorepo installs into packages/ui: the shared ones and each
// base's own, less the blocks the library leaves out. The monorepo template turns on noUncheckedIndexedAccess, so
// type-aware lint and `next build` fail on any of them that indexes without a
// check.
const ROOTS = ["registry/fabricator/shared", "registry/bases/base"]
const isExcludedBlock = (file: string) => {
  const [folder, name] = file.split("/")
  return (
    folder === "blocks" &&
    name !== undefined &&
    name in FABRICATOR_EXCLUDED_ITEMS
  )
}
const SOURCES = ROOTS.flatMap((root) =>
  readdirSync(path.join(WEB, root), { recursive: true, encoding: "utf8" })
    .filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !/\.test\.tsx?$/.test(file) &&
        !file.startsWith("examples/") &&
        !isExcludedBlock(file)
    )
    .map((file) => path.join(root, file))
)

// Upstream-derived blocks that index without a check. Each leaves this list
// when it is ported.
const UPSTREAM_SOURCES_WITH_UNCHECKED_INDEX = [
  "registry/bases/base/blocks/sidebar-01/components/app-sidebar.tsx",
  "registry/bases/base/blocks/sidebar-02/components/app-sidebar.tsx",
]

const fileOf = (problem: string) => problem.slice(0, problem.indexOf(":"))

it("typechecks installed sources with the options new apps turn on", () => {
  const problems = typecheckAsConsumer({
    cwd: WEB,
    extends: path.join(WEB, "tsconfig.json"),
    files: SOURCES.map((source) => path.join(WEB, source)),
    compilerOptions: {
      noUncheckedIndexedAccess: true,
      // A new Vite app turns these on, and its build fails on them.
      erasableSyntaxOnly: true,
      noUnusedLocals: true,
      noUnusedParameters: true,
      // The monorepo's base.json emits declarations, so every export's type must
      // be nameable from outside.
      declaration: true,
      // As the CLI configures packages/ui: no next-env.d.ts declares *.css there.
      noUncheckedSideEffectImports: false,
      noEmit: true,
      incremental: false,
    },
  })
  expect(
    problems.filter(
      (problem) =>
        !UPSTREAM_SOURCES_WITH_UNCHECKED_INDEX.includes(fileOf(problem))
    )
  ).toEqual([])
  const stillUnchecked = new Set(problems.map(fileOf))
  expect(
    UPSTREAM_SOURCES_WITH_UNCHECKED_INDEX.filter(
      (file) => !stillUnchecked.has(file)
    )
  ).toEqual([])
}, 120_000)

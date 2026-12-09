import { readdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"

import { typecheckAsConsumer } from "./consumer-typecheck"

const WEB = fileURLToPath(new URL("../../../", import.meta.url))

// Every source a monorepo installs into packages/ui: the shared ones and each
// base's own. The monorepo template turns on noUncheckedIndexedAccess, so
// type-aware lint and `next build` fail on any of them that indexes without a
// check.
const ROOTS = ["shared", "base", "radix", "aria"].map(
  (folder) => `registry/fabricator/${folder}`
)
const SOURCES = ROOTS.flatMap((root) =>
  readdirSync(path.join(WEB, root), { recursive: true, encoding: "utf8" })
    .filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !/\.test\.tsx?$/.test(file) &&
        !file.startsWith("examples/")
    )
    .map((file) => path.join(root, file))
)

it("typechecks installed sources with strict consumer index access", () => {
  const problems = typecheckAsConsumer({
    extends: path.join(WEB, "tsconfig.json"),
    files: SOURCES.map((source) => path.join(WEB, source)),
    compilerOptions: {
      noUncheckedIndexedAccess: true,
      // The monorepo's base.json emits declarations, so every export's type must
      // be nameable from outside.
      declaration: true,
      // As the CLI configures packages/ui: no next-env.d.ts declares *.css there.
      noUncheckedSideEffectImports: false,
      noEmit: true,
      incremental: false,
    },
  })
  expect(problems).toEqual([])
}, 120_000)

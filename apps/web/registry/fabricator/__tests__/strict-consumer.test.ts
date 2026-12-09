import { readdirSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import {
  createProgram,
  flattenDiagnosticMessageText,
  getPreEmitDiagnostics,
  parseJsonConfigFileContent,
  readConfigFile,
  sys,
} from "typescript"
import { expect, it } from "vitest"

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
  const { config } = readConfigFile(path.join(WEB, "tsconfig.json"), (file) =>
    sys.readFile(file)
  )
  const { options } = parseJsonConfigFileContent(config, sys, WEB)
  const roots = SOURCES.map((source) => path.join(WEB, source))
  const program = createProgram(roots, {
    ...options,
    noUncheckedIndexedAccess: true,
    // The monorepo's base.json emits declarations, so every export's type must
    // be nameable from outside.
    declaration: true,
    // As the CLI configures packages/ui: no next-env.d.ts declares *.css there.
    noUncheckedSideEffectImports: false,
    noEmit: true,
    incremental: false,
  })
  const problems = getPreEmitDiagnostics(program).flatMap((diagnostic) => {
    const file = diagnostic.file
    if (!file || !roots.includes(file.fileName)) return []
    const { line } = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0)
    const message = flattenDiagnosticMessageText(diagnostic.messageText, " ")
    return [`${path.relative(WEB, file.fileName)}:${line + 1} ${message}`]
  })
  expect(problems).toEqual([])
}, 120_000)

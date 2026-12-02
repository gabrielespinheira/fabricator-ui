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

// Files a new monorepo's app imports through `create --all`. The monorepo
// template turns on noUncheckedIndexedAccess, so `next build` fails on any of
// them that indexes without a check.
const SOURCES = [
  "registry/fabricator/shared/lib/spinner-model.ts",
  "registry/fabricator/shared/lib/rating-model.ts",
  "registry/fabricator/shared/lib/property-model.ts",
  "registry/fabricator/shared/lib/data-table-model.ts",
  "registry/fabricator/shared/hooks/use-kanban.ts",
  "registry/fabricator/shared/ui/property-value.tsx",
  "registry/fabricator/shared/ui/property-files.tsx",
  "registry/fabricator/shared/ui/property-icons.tsx",
]

it("typechecks installed sources with strict consumer index access", () => {
  const { config } = readConfigFile(path.join(WEB, "tsconfig.json"), (file) =>
    sys.readFile(file)
  )
  const { options } = parseJsonConfigFileContent(config, sys, WEB)
  const roots = SOURCES.map((source) => path.join(WEB, source))
  const program = createProgram(roots, {
    ...options,
    noUncheckedIndexedAccess: true,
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

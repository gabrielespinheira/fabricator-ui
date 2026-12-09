import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"

import { typecheckAsConsumer } from "./consumer-typecheck"

it("typechecks the installed spinner model with strict consumer index access", () => {
  const source = fileURLToPath(
    new URL("../shared/lib/spinner-model.ts", import.meta.url)
  )
  const diagnostics = typecheckAsConsumer({
    files: [source],
    compilerOptions: {
      strict: true,
      noUncheckedIndexedAccess: true,
      noEmit: true,
      skipLibCheck: true,
      target: "es2022",
      types: [],
    },
  })
  expect(diagnostics).toEqual([])
})

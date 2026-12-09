import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, expect, it } from "vitest"

import { typecheckAsConsumer } from "./consumer-typecheck"

const directories: string[] = []

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true })
  }
})

function writeSource(source: string) {
  const directory = mkdtempSync(path.join(tmpdir(), "consumer-source-"))
  directories.push(directory)
  const file = path.join(directory, "source.ts")
  writeFileSync(file, source)
  return file
}

const STRICT = { strict: true, noUncheckedIndexedAccess: true, noEmit: true }

it("reports an unchecked index access with its file and line", () => {
  const file = writeSource(
    "const names = ['a']\nexport const first: string = names[0]\n"
  )
  expect(
    typecheckAsConsumer({ files: [file], compilerOptions: STRICT })
  ).toEqual([
    expect.stringMatching(/source\.ts:2 TS2322: Type 'string \| undefined'/),
  ])
})

it("reports nothing for a source that typechecks", () => {
  const file = writeSource("export const answer: number = 42\n")
  expect(
    typecheckAsConsumer({ files: [file], compilerOptions: STRICT })
  ).toEqual([])
})

it("reports an invalid compiler option", () => {
  const file = writeSource("export const answer = 42\n")
  expect(
    typecheckAsConsumer({
      files: [file],
      compilerOptions: { ...STRICT, target: "not-a-target" },
    })
  ).toEqual([expect.stringMatching(/tsconfig\.json:1 TS6046:/)])
})

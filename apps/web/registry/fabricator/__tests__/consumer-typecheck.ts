import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import path from "node:path"

const require = createRequire(import.meta.url)
// TypeScript 7's exports map leaves out bin/, so resolve it from the package root.
const TSC = path.join(
  path.dirname(require.resolve("typescript/package.json")),
  "bin/tsc"
)

const DIAGNOSTIC = /^(.+?)\((\d+),\d+\): error (TS\d+: .*)$/

type ConsumerProject = {
  files: string[]
  compilerOptions: Record<string, unknown>
  /** A tsconfig to start from, as a consumer's project would. */
  extends?: string
  /** Where tsc runs: errors name their files relative to it. */
  cwd?: string
}

/**
 * Typechecks `files` with the installed `tsc`, the compiler a project that
 * copies them in runs, and returns `file:line message` for errors in them.
 */
export function typecheckAsConsumer(project: ConsumerProject) {
  const directory = mkdtempSync(path.join(tmpdir(), "consumer-typecheck-"))
  const config = path.join(directory, "tsconfig.json")
  try {
    writeFileSync(
      config,
      JSON.stringify({
        ...(project.extends && { extends: project.extends }),
        compilerOptions: project.compilerOptions,
        files: project.files,
        include: [],
      })
    )
    const cwd = project.cwd ?? process.cwd()
    return readErrors(runTsc(config, cwd), [...project.files, config], cwd)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function runTsc(config: string, cwd: string) {
  try {
    execFileSync(process.execPath, [TSC, "-p", config, "--pretty", "false"], {
      cwd,
      encoding: "utf8",
    })
    return ""
  } catch (error) {
    // tsc exits 1 or 2 when it reports errors; its output is the report.
    if (error instanceof Error && "stdout" in error) return String(error.stdout)
    throw error
  }
}

/** Errors in `files`, or with no file at all (a bad option, a missing tsconfig). */
function readErrors(output: string, files: string[], cwd: string) {
  const checked = new Set(files.map((file) => path.resolve(cwd, file)))
  return output.split("\n").flatMap((line) => {
    if (/^error TS\d+/.test(line)) return [line]
    const match = DIAGNOSTIC.exec(line)
    if (!match) return []
    const [, file = "", row, message] = match
    if (!checked.has(path.resolve(cwd, file))) return []
    return [`${file}:${row} ${message}`]
  })
}

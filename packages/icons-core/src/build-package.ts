import { spawn } from "node:child_process"
import fs from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"

const require = createRequire(import.meta.url)
// TypeScript 7's exports map leaves out bin/, so resolve it from the package root.
const TSC = path.join(
  path.dirname(require.resolve("typescript/package.json")),
  "bin/tsc"
)
const ABANDONED_AFTER_MS = 60 * 60 * 1000

function tsc(cwd: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, [TSC, ...args], {
      cwd,
      stdio: "inherit",
    })
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`tsc ${args.join(" ")} exited with ${code}`))
    )
  })
}

// Ctrl-C during a build skips its cleanup. Older than any real build, so a
// build running in another process keeps its folder.
function removeAbandonedBuilds(root: string) {
  for (const name of fs.readdirSync(root)) {
    if (!name.startsWith(".dist-")) continue
    const folder = path.join(root, name)
    if (Date.now() - fs.statSync(folder).mtimeMs < ABANDONED_AFTER_MS) continue
    fs.rmSync(folder, { recursive: true, force: true })
  }
}

function hasCode(error: unknown, ...codes: string[]) {
  return codes.includes((error as NodeJS.ErrnoException).code ?? "")
}

/**
 * Puts a finished build in place of the last one. `bun run build` rebuilds the
 * icons for several packages at once, so another build can land between the two
 * renames: that one is moved aside as well.
 */
function replaceDist(dist: string, next: string, previous: string) {
  for (;;) {
    fs.rmSync(previous, { recursive: true, force: true })
    try {
      fs.renameSync(dist, previous)
    } catch (error) {
      if (!hasCode(error, "ENOENT")) throw error
    }
    try {
      fs.renameSync(next, dist)
      break
    } catch (error) {
      if (!hasCode(error, "ENOTEMPTY", "EEXIST")) throw error
    }
  }
  fs.rmSync(previous, { recursive: true, force: true })
}

/**
 * Compiles a package's src/ to dist/esm and dist/cjs with tsc, one file per
 * module so every icon stays its own tree-shakable file. JavaScript drops
 * comments (the icon previews are large); declarations keep them for editors.
 */
export async function buildPackage(root: string) {
  const dist = path.join(root, "dist")
  const next = path.join(root, `.dist-next-${process.pid}`)
  const previous = path.join(root, `.dist-previous-${process.pid}`)
  const esm = ["-p", "tsconfig.build.json", "--outDir", `${next}/esm`]
  const cjs = ["-p", "tsconfig.cjs.json", "--outDir", `${next}/cjs`]
  // The declaration runs check the same files. Checking in all four took over
  // 1 GB more in each, which starved the CI runner.
  const javascript = ["--removeComments", "--declaration", "false", "--noCheck"]

  removeAbandonedBuilds(root)
  try {
    // Settled, not Promise.all: a failed run must not delete the folder while
    // the other three still write to it.
    const results = await Promise.allSettled([
      tsc(root, [...esm, ...javascript]),
      tsc(root, [...esm, "--emitDeclarationOnly"]),
      tsc(root, [...cjs, ...javascript]),
      tsc(root, [...cjs, "--emitDeclarationOnly"]),
    ])
    for (const result of results) {
      if (result.status === "rejected") throw result.reason
    }
    fs.writeFileSync(
      path.join(next, "cjs", "package.json"),
      `${JSON.stringify({ type: "commonjs" })}\n`
    )

    // Swapped in only when complete: a running dev server imports dist, and
    // `bun run check` and `bun run test` rebuild it first.
    replaceDist(dist, next, previous)
  } finally {
    fs.rmSync(next, { recursive: true, force: true })
  }
}

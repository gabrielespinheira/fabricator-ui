import path from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"

import manifest from "../../../packages/react/package.json"
import baseline from "../../../packages/react/size-baseline.json"

type Size = { minifiedBytes: number; gzipBytes: number }

const directory = fileURLToPath(
  new URL("../../../packages/react/", import.meta.url)
)
const baselineFile = path.join(directory, "size-baseline.json")
const previous: Record<string, Size> = baseline.exports
const measured: Record<string, Size> = {}
const failures: string[] = []

for (const [name, entry] of Object.entries(manifest.exports)) {
  if (typeof entry === "string") continue
  const { outputs } = await Bun.build({
    entrypoints: [path.join(directory, entry.default)],
    target: "browser",
    minify: true,
    // Every app includes React. Measure the component and the additional code it brings.
    external: ["react", "react/*", "react-dom", "react-dom/*"],
    define: { "process.env.NODE_ENV": '"production"' },
  })
  const output = outputs.find(({ kind }) => kind === "entry-point")
  if (!output)
    throw new Error(`React package export ${name} has no bundled entry`)
  const code = new Uint8Array(await output.arrayBuffer())
  const size = { minifiedBytes: code.length, gzipBytes: gzipSync(code).length }
  measured[name] = size

  const limit = previous[name]
  if (!limit) {
    failures.push(`${name} is missing from the package size baseline`)
    continue
  }
  for (const metric of ["minifiedBytes", "gzipBytes"] as const) {
    const budget = Math.ceil(limit[metric] * (1 + baseline.tolerance))
    if (size[metric] > budget) {
      failures.push(
        `${name} ${metric} grew to ${size[metric]} B (budget ${budget} B)`
      )
    }
  }
}

if (Bun.argv.includes("--update")) {
  await Bun.write(
    baselineFile,
    `${JSON.stringify({ tolerance: baseline.tolerance, exports: measured }, null, 2)}\n`
  )
} else {
  for (const name of Object.keys(previous)) {
    if (!(name in measured))
      failures.push(`${name} is no longer a package export`)
  }
  if (failures.length > 0) throw new Error(failures.join("\n"))
}
console.table(measured)

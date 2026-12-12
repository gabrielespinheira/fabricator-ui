import path from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"

import compositeManifest from "../../../packages/composite/package.json"
import compositeBaseline from "../../../packages/composite/size-baseline.json"
import reactManifest from "../../../packages/react/package.json"
import reactBaseline from "../../../packages/react/size-baseline.json"

type Size = { minifiedBytes: number; gzipBytes: number }

const composite = Bun.argv.includes("--composite")
const manifest = composite ? compositeManifest : reactManifest
const baseline = composite ? compositeBaseline : reactBaseline
const directory = fileURLToPath(
  new URL(
    composite ? "../../../packages/composite/" : "../../../packages/react/",
    import.meta.url
  )
)
const baselineFile = path.join(directory, "size-baseline.json")
const previous: Record<string, Size> = baseline.exports
const measured: Record<string, Size> = {}
const failures: string[] = []

const entries = new Map<string, string>()
for (const [name, entry] of Object.entries(manifest.exports)) {
  if (typeof entry !== "string") entries.set(name, entry.default)
}
// A root-only baseline would miss a regression in tree shaking for named imports.
if (composite) entries.set("Timeline", "consumer.tsx")

async function getBundle(name: string, entry: string) {
  const file = path.join(directory, entry)
  // The stylesheet is already minified by the package compiler.
  if (entry.endsWith(".css")) return Bun.file(file)
  const { outputs } = await Bun.build({
    entrypoints: [file],
    target: "browser",
    minify: true,
    // Every app includes React. Measure the component and the additional code it brings.
    external: ["react", "react/*", "react-dom", "react-dom/*"],
    define: { "process.env.NODE_ENV": '"production"' },
  })
  const output = outputs.find(({ kind }) => kind === "entry-point")
  if (!output) throw new Error(`${manifest.name} ${name} has no bundled entry`)
  return output
}

for (const [name, entry] of entries) {
  const output = await getBundle(name, entry)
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

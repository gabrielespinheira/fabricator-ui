import path from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"

import manifest from "../../../packages/react/package.json"
import baseline from "../../../packages/react/size-baseline.json"

type Size = {
  minifiedBytes: number
  gzipBytes: number
  cssBytes: number
  cssGzipBytes: number
}

const directory = fileURLToPath(
  new URL("../../../packages/react/", import.meta.url)
)
const baselineFile = path.join(directory, "size-baseline.json")
const previous: Record<string, Partial<Size>> = baseline.exports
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
  // The CSS an app ships for this import: the shared base and each imported file's own.
  const styles = outputs.filter(({ path }) => path.endsWith(".css"))
  const css = Buffer.concat(
    await Promise.all(
      styles.map(async (file) => Buffer.from(await file.arrayBuffer()))
    )
  )
  const size = {
    minifiedBytes: code.length,
    gzipBytes: gzipSync(code).length,
    cssBytes: css.length,
    cssGzipBytes: gzipSync(css).length,
  }
  measured[name] = size

  const limit = previous[name]
  if (!limit) {
    failures.push(
      `${name} is new: run \`bun run --cwd apps/web react:size --update\` to record its size`
    )
    continue
  }
  for (const metric of [
    "minifiedBytes",
    "gzipBytes",
    "cssBytes",
    "cssGzipBytes",
  ] as const) {
    if (limit[metric] === undefined) {
      failures.push(
        `${name} ${metric} is missing from the package size baseline`
      )
      continue
    }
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
const rows = Object.entries(measured)
console.log(
  `${rows.length} exports; largest JS ${Math.max(...rows.map(([, size]) => size.gzipBytes))} B gzip, largest CSS ${Math.max(...rows.map(([, size]) => size.cssGzipBytes))} B gzip`
)
if (failures.length === 0 && !Bun.argv.includes("--update"))
  console.log("Every export is within its size budget")

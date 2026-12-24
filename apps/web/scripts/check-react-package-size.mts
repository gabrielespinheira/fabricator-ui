import path from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"

import compositeManifest from "../../../packages/composite/package.json"
import compositeBaseline from "../../../packages/composite/size-baseline.json"
import reactManifest from "../../../packages/react/package.json"
import reactBaseline from "../../../packages/react/size-baseline.json"

type Size = {
  minifiedBytes: number
  gzipBytes: number
  cssBytes?: number
  cssGzipBytes?: number
  /** Chunks the component imports on demand, on top of the first load. */
  lazyGzipBytes: number
}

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
const previous: Record<string, Partial<Size>> = baseline.exports
const measured: Record<string, Size> = {}
const failures: string[] = []

const entries = new Map<string, string>()
for (const [name, entry] of Object.entries(manifest.exports)) {
  if (typeof entry !== "string") entries.set(name, entry.default)
}
// A root-only baseline would miss a regression in tree shaking for named imports.
if (composite) entries.set("Timeline", "consumer.tsx")

/** The compiled stylesheet is one minified file: nothing to bundle. */
async function getStylesheetSize(entry: string): Promise<Size> {
  const css = await Bun.file(path.join(directory, entry)).bytes()
  return {
    minifiedBytes: css.length,
    gzipBytes: gzipSync(css).length,
    lazyGzipBytes: 0,
  }
}

async function getSize(name: string, entry: string): Promise<Size> {
  const { outputs } = await Bun.build({
    entrypoints: [path.join(directory, entry)],
    target: "browser",
    minify: true,
    splitting: true,
    // Every app includes React. Measure the component and the additional code it brings.
    external: ["react", "react/*", "react-dom", "react-dom/*"],
    define: { "process.env.NODE_ENV": '"production"' },
  })
  const output = outputs.find(({ kind }) => kind === "entry-point")
  if (!output) throw new Error(`${manifest.name} ${name} has no bundled entry`)
  // What a page downloads to run the component: its entry and the chunks that
  // imports statically. The rest arrive when something asks for them.
  const scripts = new Map(
    await Promise.all(
      outputs
        .filter(({ path }) => path.endsWith(".js"))
        .map(
          async (file) => [path.basename(file.path), await file.text()] as const
        )
    )
  )
  const initial = new Set([path.basename(output.path)])
  for (const file of initial)
    for (const [, chunk] of (scripts.get(file) ?? "").matchAll(
      /(?:\bfrom|\bimport)\s*"\.\/([^"]+\.js)"/g
    ))
      if (chunk && scripts.has(chunk)) initial.add(chunk)
  const code = [...initial].map((file) => scripts.get(file)).join("\n")
  const lazyGzipBytes = [...scripts]
    .filter(([file]) => !initial.has(file))
    .reduce((sum, [, script]) => sum + gzipSync(script).length, 0)
  const size: Size = {
    minifiedBytes: Buffer.byteLength(code),
    gzipBytes: gzipSync(code).length,
    lazyGzipBytes,
  }
  // The CSS an app ships for this import: the shared base and each imported file's own.
  // Composite measures styles.css as its own entry.
  if (!composite) {
    const styles = outputs.filter(({ path }) => path.endsWith(".css"))
    const css = Buffer.concat(
      await Promise.all(
        styles.map(async (file) => Buffer.from(await file.arrayBuffer()))
      )
    )
    size.cssBytes = css.length
    size.cssGzipBytes = gzipSync(css).length
  }
  return size
}

for (const [name, entry] of entries) {
  const size = entry.endsWith(".css")
    ? await getStylesheetSize(entry)
    : await getSize(name, entry)
  measured[name] = size

  const limit = previous[name]
  if (!limit) {
    failures.push(
      `${name} is new: run \`bun run --cwd apps/web ${composite ? "composite" : "react"}:size --update\` to record its size`
    )
    continue
  }
  for (const metric of [
    "minifiedBytes",
    "gzipBytes",
    "cssBytes",
    "cssGzipBytes",
    "lazyGzipBytes",
  ] as const) {
    if (size[metric] === undefined) continue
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
if (composite) {
  console.table(measured)
} else {
  const rows = Object.values(measured)
  console.log(
    `${rows.length} exports; largest JS ${Math.max(...rows.map((size) => size.gzipBytes))} B gzip, largest CSS ${Math.max(...rows.map((size) => size.cssGzipBytes ?? 0))} B gzip`
  )
}
if (failures.length === 0 && !Bun.argv.includes("--update"))
  console.log("Every export is within its size budget")

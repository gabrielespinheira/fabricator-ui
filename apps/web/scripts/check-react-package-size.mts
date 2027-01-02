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
  /** Chunks the component imports on demand, on top of the first load. */
  lazyGzipBytes: number
}

const directory = fileURLToPath(
  new URL("../../../packages/react/", import.meta.url)
)
const baselineFile = path.join(directory, "size-baseline.json")
const previous: Record<string, Partial<Size>> = baseline.exports
const measured: Record<string, Size> = {}
const failures: string[] = []

/**
 * What an app imports from a file that also exports parts it may not use. The
 * whole file's size hides what one of these brings, so each has its own line.
 */
const IMPORTS = [
  "./app-nav#AppNav",
  "./chat-input#ChatInput",
  "./data-table#DataTable",
  "./date-picker#DatePicker",
  "./event-calendar#EventCalendar",
  "./kanban#Kanban",
  "./properties#PropertyList",
]

const files = Object.entries(manifest.exports).flatMap(([name, entry]) =>
  typeof entry === "string"
    ? []
    : [[name, path.join(directory, entry.default)] as const]
)
const entries = [
  ...files,
  ...IMPORTS.map((name) => {
    const file = new Map(files).get(name.split("#")[0] ?? "")
    if (!file) throw new Error(`${name} isn't in a package export`)
    return [name, file] as const
  }),
]

for (const [name, file] of entries) {
  const part = name.split("#")[1]
  const { outputs } = await Bun.build({
    entrypoints: [part ? "import-of-one-part" : file],
    plugins: part
      ? [
          {
            name: "import-of-one-part",
            setup(build) {
              build.onResolve({ filter: /^import-of-one-part$/ }, () => ({
                path: part,
                namespace: "import-of-one-part",
              }))
              build.onLoad(
                { filter: /.*/, namespace: "import-of-one-part" },
                () => ({
                  contents: `import { ${part} } from ${JSON.stringify(file)}; globalThis.part = ${part}`,
                  loader: "js",
                })
              )
            },
          },
        ]
      : [],
    target: "browser",
    minify: true,
    splitting: true,
    // Every app includes React. Measure the component and the additional code it brings.
    // The code font ships as files a page asks for when it draws code. Bun
    // would write them into every stylesheet instead.
    external: ["react", "react/*", "react-dom", "react-dom/*", "*.woff2"],
    define: { "process.env.NODE_ENV": '"production"' },
  })
  const output = outputs.find(({ kind }) => kind === "entry-point")
  if (!output)
    throw new Error(`React package export ${name} has no bundled entry`)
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
  // The CSS an app ships for this import: the shared base and each imported
  // file's own, all in the entry's stylesheet. A chunk loaded on demand gets
  // one too, which would count the shared base again.
  const styles = outputs.filter(
    (file) =>
      path.basename(file.path) === `${path.basename(output.path, ".js")}.css`
  )
  const css = Buffer.concat(
    await Promise.all(
      styles.map(async (file) => Buffer.from(await file.arrayBuffer()))
    )
  )
  const size = {
    minifiedBytes: Buffer.byteLength(code),
    gzipBytes: gzipSync(code).length,
    cssBytes: css.length,
    cssGzipBytes: gzipSync(css).length,
    lazyGzipBytes,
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
    "lazyGzipBytes",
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

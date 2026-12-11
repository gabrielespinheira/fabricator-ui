import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const web = fileURLToPath(
  new URL("../../../../../../apps/web/", import.meta.url)
)
const aliases =
  /^@\/(?:registry\/(?:bases\/[^/]+|[\w-]+-fabricator)|styles\/[\w-]+)\//
const advanced = [
  "audio-player",
  "canvas",
  "data-table",
  "editor",
  "event-calendar",
  "file-tree",
  "image-compare",
  "kanban",
  "morph-island",
  "syntax-highlight",
  "video-player",
]

/** Build from the same real-icon registry JSON a copy-in installation receives. */
export function openInstalledRegistry(base, items = advanced) {
  if (base !== "base" && base !== "ui-sdk")
    throw new Error("Unknown base " + base)
  const cache = path.join(web, "node_modules/.cache")
  mkdirSync(cache, { recursive: true })
  const directory = mkdtempSync(path.join(cache, "fabricator-perf-"))
  const visited = new Set()
  const entryModules = new Set(items.map((item) => "./ui/" + item))
  const close = () => rmSync(directory, { recursive: true, force: true })
  function add(name) {
    if (visited.has(name)) return
    visited.add(name)
    const json = path.join(
      web,
      "public/r/styles/icons-fabricator",
      base,
      name + ".json"
    )
    const item = JSON.parse(readFileSync(json, "utf8"))
    for (const file of item.files ?? []) {
      if (!file.path.startsWith("registry/" + base + "-fabricator/")) continue
      const target = path.join(
        directory,
        file.path.split("/").slice(2).join("/")
      )
      if (items.includes(name) && file.type === "registry:hook") {
        entryModules.add("./" + path.relative(directory, target))
      }
      mkdirSync(path.dirname(target), { recursive: true })
      writeFileSync(target, file.content)
    }
    for (const dependency of item.registryDependencies ?? []) {
      if (dependency.startsWith("@fabricator/"))
        add(dependency.slice("@fabricator/".length))
    }
  }
  try {
    for (const item of items) add(item)
  } catch (error) {
    close()
    throw error
  }
  const plugin = {
    name: "installed-registry",
    setup(builder) {
      builder.onResolve(
        { filter: aliases },
        ({ path: specifier, importer }) => {
          const name = specifier.replace(aliases, "")
          // A demo can compose other registry items outside the component's own closure.
          if (
            !importer.startsWith(directory + path.sep) &&
            /^ui\/[\w-]+$/.test(name)
          ) {
            add(name.slice(3))
          }
          for (const extension of [".tsx", ".ts", ".css", ""]) {
            const file = path.join(directory, name + extension)
            if (existsSync(file)) return { path: file }
          }
          throw new Error("Installed registry dependency missing: " + specifier)
        }
      )
    },
  }
  return { directory, plugin, close, entryModules }
}

async function measureBytes(base, items) {
  const registry = openInstalledRegistry(base, items)
  try {
    const entry = path.join(registry.directory, "entry.ts")
    writeFileSync(
      entry,
      [...registry.entryModules]
        .map((entry, index) => `export * as item${index} from "${entry}"`)
        .join("\n")
    )
    const build = await Bun.build({
      entrypoints: [entry],
      target: "browser",
      format: "esm",
      minify: true,
      splitting: true,
      external: ["react", "react/*", "react-dom", "react-dom/*"],
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [registry.plugin],
      metafile: true,
    })
    const outputs = build.metafile.outputs
    const initial = new Set()
    function visit(file) {
      if (initial.has(file)) return
      initial.add(file)
      for (const dependency of outputs[file]?.imports ?? []) {
        if (!dependency.external && dependency.kind !== "dynamic-import")
          visit(dependency.path)
      }
    }
    for (const [file, info] of Object.entries(outputs))
      if (info.entryPoint?.endsWith("/entry.ts")) visit(file)
    let initialBytes = 0,
      deferredBytes = 0
    for (const asset of build.outputs) {
      if (!asset.path.endsWith(".js")) continue
      const bytes = Bun.gzipSync(await asset.arrayBuffer()).byteLength
      const key = Object.keys(outputs).find(
        (key) => path.basename(key) === path.basename(asset.path)
      )
      if (initial.has(key)) initialBytes += bytes
      else deferredBytes += bytes
    }
    if (!initialBytes)
      throw new Error(
        "Could not identify initial bundle for " + items.join(", ")
      )
    return { initialGzipBytes: initialBytes, deferredGzipBytes: deferredBytes }
  } finally {
    registry.close()
  }
}

if (import.meta.main) {
  const base = process.argv[2] ?? "base"
  const combined = await measureBytes(base, advanced)
  for (const item of advanced) {
    const isolated = await measureBytes(base, [item])
    const without = await measureBytes(
      base,
      advanced.filter((entry) => entry !== item)
    )
    const incrementalGzipBytes =
      combined.initialGzipBytes +
      combined.deferredGzipBytes -
      without.initialGzipBytes -
      without.deferredGzipBytes
    console.info(
      JSON.stringify({ base, item, ...isolated, incrementalGzipBytes })
    )
  }
  console.info(JSON.stringify({ base, item: "combined", ...combined }))
}

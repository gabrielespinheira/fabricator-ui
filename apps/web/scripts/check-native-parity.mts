import { existsSync, promises as fs } from "fs"
import path from "path"

import { FABRICATOR_EXCLUDED_ITEMS } from "@/registry/fabricator/registry"
import { nativeItems } from "@/registry/native/_registry"

import {
  applyExceptions,
  compareShapes,
  findMissingDemoValues,
  findNativeOwner,
  findUnresolvedImports,
  getMissingComponentStatus,
  hasReview,
  type NativeItem,
  type ParityException,
  type ParityGap,
  readComponentShape,
  readImports,
} from "./native-parity"
import { getNativeSourcePath, rewriteSharedImports } from "./native-registry"

/*
 * Every published web component has a native one with the same exports,
 * variants, props, slots and placeholders, and installing it brings everything
 * it imports. Exceptions live in registry/native/parity-exceptions.json with a
 * reason and a date.
 *
 * `--strict` fails on any gap. `--json <path>` writes the report.
 */

const ROOT = process.cwd()

async function listComponents(dir: string) {
  const full = path.join(ROOT, dir)
  if (!existsSync(full)) return []
  return (await fs.readdir(full))
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => file.replace(/\.tsx$/, ""))
}

function getWebSourcePath(name: string) {
  // A shared file replaces the base file at the same path, as in the build.
  return [
    `registry/fabricator/shared/ui/${name}.tsx`,
    `registry/bases/base/ui/${name}.tsx`,
  ].find((candidate) => existsSync(path.join(ROOT, candidate)))
}

const read = (file: string) => fs.readFile(path.join(ROOT, file), "utf8")

async function main() {
  const args = process.argv.slice(2)
  const isStrict = args.includes("--strict")
  const jsonIndex = args.indexOf("--json")
  const jsonPath = jsonIndex === -1 ? undefined : args[jsonIndex + 1]

  const webNames = [
    ...new Set([
      ...(await listComponents("registry/bases/base/ui")),
      ...(await listComponents("registry/fabricator/shared/ui")),
      // A library of parts, so its files aren't among the components'.
      "composite",
    ]),
  ]
    .filter((name) => !(name in FABRICATOR_EXCLUDED_ITEMS))
    .sort()

  const exceptionsPath = "registry/native/parity-exceptions.json"
  const exceptions: ParityException[] = existsSync(
    path.join(ROOT, exceptionsPath)
  )
    ? JSON.parse(await read(exceptionsPath))
    : []
  const items = new Map<string, NativeItem>(
    (nativeItems as NativeItem[]).map((item) => [item.name, item])
  )

  const report = []
  const observed = new Set<string>()
  function recordGaps(item: string, gaps: ParityGap[]) {
    for (const gap of gaps) observed.add(`${item}/${gap.kind}/${gap.name}`)
  }
  for (const name of webNames) {
    const nativeFile = `registry/native/ui/${name}.tsx`
    const owner = findNativeOwner(name, items)
    if (!owner || !existsSync(path.join(ROOT, nativeFile))) {
      report.push({
        name,
        status: getMissingComponentStatus(name, exceptions),
        gaps: [] as ParityGap[],
      })
      continue
    }
    const webSource = await read(getWebSourcePath(name) ?? nativeFile)
    const nativeSource = await read(nativeFile)
    const webShape = readComponentShape(webSource)
    const nativeShape = readComponentShape(nativeSource)
    // A part is shown by its owner's demo.
    const demoFile = `examples/native/${owner.name}-example.tsx`
    const gaps: ParityGap[] = compareShapes(webShape, nativeShape)
    if (existsSync(path.join(ROOT, demoFile))) {
      gaps.push(...findMissingDemoValues(nativeShape, await read(demoFile)))
    } else {
      gaps.push({ kind: "demo", name: demoFile })
    }
    recordGaps(name, gaps)
    const left = applyExceptions(name, gaps, exceptions)
    report.push({
      name,
      status: left.length === 0 ? ("ok" as const) : ("gap" as const),
      gaps: left,
    })
  }

  // Every native item, components or not, must bring what it imports.
  const importGaps: { name: string; gaps: ParityGap[] }[] = []
  for (const item of items.values()) {
    const specifiers: string[] = []
    for (const file of item.files ?? []) {
      const sourcePath = getNativeSourcePath(file.path)
      if (!existsSync(path.join(ROOT, sourcePath))) {
        importGaps.push({
          name: item.name,
          gaps: [{ kind: "import", name: `missing file ${sourcePath}` }],
        })
        continue
      }
      specifiers.push(
        ...readImports(rewriteSharedImports(await read(sourcePath)))
      )
    }
    const imports = findUnresolvedImports(
      item.name,
      [...new Set(specifiers)],
      items
    )
    recordGaps(item.name, imports)
    const gaps = applyExceptions(item.name, imports, exceptions)
    if (gaps.length > 0) importGaps.push({ name: item.name, gaps })
  }

  const webBlocks = [
    ...(await fs.readdir(path.join(ROOT, "registry/bases/base/blocks"), {
      withFileTypes: true,
    })),
    ...(await fs.readdir(path.join(ROOT, "registry/fabricator/shared/blocks"), {
      withFileTypes: true,
    })),
  ]
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => !(name in FABRICATOR_EXCLUDED_ITEMS))
    .sort()
  const unportedBlocks = webBlocks.filter(
    (name) =>
      !items.has(name) ||
      !existsSync(path.join(ROOT, `registry/native/blocks/${name}.tsx`))
  )
  // A block waiting for its native port has a dated "component" exception,
  // like a component does.
  const deferredBlocks = unportedBlocks.filter(
    (name) => getMissingComponentStatus(name, exceptions) === "deferred"
  )
  const missingBlocks = unportedBlocks.filter(
    (name) => !deferredBlocks.includes(name)
  )

  const done = report.filter((entry) => entry.status === "ok")
  const gapped = report.filter((entry) => entry.status === "gap")
  const deferred = report.filter((entry) => entry.status === "deferred")
  const missing = report.filter((entry) => entry.status === "missing")

  for (const name of [
    ...deferred.map((entry) => entry.name),
    ...deferredBlocks,
  ]) {
    recordGaps(name, [{ kind: "component", name }])
  }
  const seen = new Set<string>()
  const invalid = exceptions.filter((entry) => {
    const key = `${entry.item}/${entry.kind}/${entry.name}`
    if (seen.has(key) || !hasReview(entry)) return true
    seen.add(key)
    // Visual differences require a device review and have no source marker.
    return entry.kind === "look"
      ? !webNames.includes(entry.item)
      : !observed.has(key)
  })
  for (const entry of invalid) {
    console.error(
      `Unmatched, duplicate or incomplete exception: ${entry.item} ${entry.kind} ${entry.name}`
    )
  }
  for (const entry of gapped) {
    console.log(`△ ${entry.name}`)
    for (const gap of entry.gaps) console.log(`    ${gap.kind}: ${gap.name}`)
  }
  for (const entry of importGaps) {
    console.log(`✗ ${entry.name} imports what it doesn't install`)
    for (const gap of entry.gaps) console.log(`    ${gap.name}`)
  }
  if (deferred.length > 0) {
    console.log(
      `Deferred (dated exceptions): ${deferred.map((entry) => entry.name).join(", ")}`
    )
  }
  if (missing.length > 0) {
    console.log(`Missing: ${missing.map((entry) => entry.name).join(", ")}`)
  }
  if (deferredBlocks.length > 0) {
    console.log(
      `Deferred blocks (dated exceptions): ${deferredBlocks.join(", ")}`
    )
  }
  if (missingBlocks.length > 0) {
    console.log(`Missing blocks: ${missingBlocks.join(", ")}`)
  }
  console.log(
    `\nNative parity: ${done.length} of ${report.length} components clean, ${gapped.length} with gaps, ${missing.length} missing, ${deferred.length} deferred. ${webBlocks.length - unportedBlocks.length} of ${webBlocks.length} blocks, ${deferredBlocks.length} deferred.`
  )

  if (jsonPath) {
    await fs.mkdir(path.dirname(path.join(ROOT, jsonPath)), { recursive: true })
    await fs.writeFile(
      path.join(ROOT, jsonPath),
      `${JSON.stringify({ report, missingBlocks, exceptions }, null, 2)}\n`
    )
  }

  if (importGaps.length > 0) process.exit(1)
  if (
    isStrict &&
    (invalid.length > 0 ||
      gapped.length > 0 ||
      missing.length > 0 ||
      missingBlocks.length > 0)
  ) {
    process.exit(1)
  }
}

await main()

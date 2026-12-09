#!/usr/bin/env node
// Custom icons for a project on Fabricator Icons (see custom-icons.md).
// Run from the project (or the workspace that owns the UI); needs Node 18+.
//
//   node icons.mjs find <words>...                 search the installed set
//   node icons.mjs export <out-dir> <name>... [--set outline|fill|duotone]
//                                                  write set icons as SVG files
//   node icons.mjs build <icons-dir> [--package <name>]... [--check]
//                                                  SVGs → createIcon components
//   node icons.mjs preview <out.html> <icons-dir> [<neighbour>...]
//                                                  page to judge them beside the set
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"

const WEB = "@fabricator-ui/icons"
const NATIVE = "@fabricator-ui/icons-react-native"
const STROKE = 1.75
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/
const SHAPES = new Set([
  "path",
  "circle",
  "rect",
  "line",
  "polyline",
  "polygon",
  "ellipse",
])
const GEOMETRY = new Set([
  "d",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "x",
  "y",
  "width",
  "height",
  "x1",
  "y1",
  "x2",
  "y2",
  "points",
])
const PAINT = new Set(["fill", "stroke"])
const RULES = new Set(["fill-rule", "clip-rule"])
const VARIANTS = ["fill", "duotone"]

class UsageError extends Error {}

const fail = (message) => {
  throw new UsageError(message)
}

const toCamel = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
const toKebab = (name) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
const toPascal = (name) =>
  name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase())

// ---------- installed package ----------

function findPackageDir(name, from = process.cwd()) {
  let dir = path.resolve(from)
  for (;;) {
    const candidate = path.join(dir, "node_modules", name)
    if (existsSync(path.join(candidate, "package.json"))) return candidate
    const parent = path.dirname(dir)
    if (parent === dir) return undefined
    dir = parent
  }
}

function getInstalledSet() {
  const dir = findPackageDir(WEB) ?? findPackageDir(NATIVE)
  if (!dir)
    fail(
      `Neither ${WEB} nor ${NATIVE} is installed here. Run this from the project that uses them.`
    )
  return dir
}

/** Canonical names, and every alias pointing at one, from the outline index. */
function readNames(packageDir) {
  const index = readFileSync(
    path.join(packageDir, "dist/esm/generated/outline.js"),
    "utf8"
  )
  const names = new Map()
  for (const [, exports, file] of index.matchAll(
    /export \{([^}]+)\} from "\.\/icons\/([a-z0-9-]+)\.js"/g
  )) {
    names.set(file, file)
    for (const [, exported] of exports.matchAll(/as (\w+)/g)) {
      const alias = toKebab(exported.replace(/Icon$/, "")).replace(/^-/, "")
      names.set(alias, file)
    }
  }
  return names
}

function readIconData(packageDir, name, set) {
  const folder = set === "outline" ? "icons" : set
  const file = path.join(packageDir, "dist/esm/generated", folder, `${name}.js`)
  if (!existsSync(file)) fail(`No ${set} drawing for "${name}".`)
  const source = readFileSync(file, "utf8")
  const match = source.match(/export const iconData = (\{.*\});/s)
  if (!match) fail(`Unexpected format in ${file}.`)
  return JSON.parse(match[1])
}

// ---------- SVG ----------

function parseAttributes(text) {
  const attributes = {}
  for (const [, name, value] of text.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g))
    attributes[name] = value
  return attributes
}

/** Reads a drawing: the root's attributes, its shapes and its secondary group. */
function parseSvg(text, file) {
  const source = text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[^>]*>/, "")
  const root = source.match(/<svg\b([^>]*)>/)
  if (!root) fail(`${file}: no <svg> element.`)
  const body = source.slice(
    root.index + root[0].length,
    source.lastIndexOf("</svg>")
  )
  const shapes = { node: [], secondary: [] }
  let group
  for (const [, closing, tag, attributes] of body.matchAll(
    /<(\/?)([a-zA-Z]+)\b([^>]*?)\/?>/g
  )) {
    if (tag === "g") {
      if (closing) {
        group = undefined
        continue
      }
      const { id } = parseAttributes(attributes)
      if (id !== "secondary")
        fail(`${file}: the only group allowed is <g id="secondary">.`)
      group = "secondary"
      continue
    }
    if (closing) continue
    if (tag === "title" || tag === "desc") continue
    if (!SHAPES.has(tag))
      fail(
        `${file}: <${tag}> isn't allowed. Use ${[...SHAPES].join(", ")}; make cut-outs with fill-rule="evenodd" compound paths.`
      )
    shapes[group ?? "node"].push([tag, parseAttributes(attributes)])
  }
  return { root: parseAttributes(root[1]), ...shapes }
}

function toElement([tag, attributes], file) {
  const data = {}
  for (const [name, value] of Object.entries(attributes)) {
    if (GEOMETRY.has(name)) data[name] = value
    else if (PAINT.has(name)) {
      if (value !== "none" && value !== "currentColor")
        fail(`${file}: ${name}="${value}"; paint is "currentColor" or "none".`)
      data[name] = value
    } else if (RULES.has(name)) data[toCamel(name)] = value
    else if (name === "id" || name === "class") continue
    else
      fail(
        `${file}: ${name} on <${tag}> isn't allowed. Weight, caps and opacity come from the set; geometry is written in grid units without transforms.`
      )
  }
  return [tag, data]
}

function readDrawing(file, variant) {
  const { root, node, secondary } = parseSvg(readFileSync(file, "utf8"), file)
  if (
    root.viewBox
      ?.trim()
      .split(/[\s,]+/)
      .join(" ") !== "0 0 24 24"
  )
    fail(`${file}: the viewBox must be "0 0 24 24".`)
  if (root["stroke-width"] && Number(root["stroke-width"]) !== STROKE)
    fail(`${file}: the stroke is ${STROKE} units, like every Fabricator icon.`)
  if (!node.length) fail(`${file}: draws nothing.`)
  if (secondary.length && variant !== "duotone")
    fail(`${file}: only a -duotone drawing has a secondary group.`)
  if (variant === "duotone" && !secondary.length)
    fail(
      `${file}: a -duotone drawing needs <g id="secondary"> with the tinted faces.`
    )
  if (variant === "fill" && root.fill !== "currentColor")
    fail(
      `${file}: a -fill drawing sets fill="currentColor" stroke="none" on the <svg>.`
    )
  return {
    node: node.map((shape) => toElement(shape, file)),
    secondary: secondary.map((shape) => toElement(shape, file)),
  }
}

/** Every icon in a folder: `<name>.svg`, with `<name>-fill.svg` and `<name>-duotone.svg` when drawn. */
function readFolder(dir) {
  if (!existsSync(dir)) fail(`${dir} doesn't exist.`)
  const files = readdirSync(dir)
    .filter((file) => file.endsWith(".svg"))
    .sort()
  if (!files.length) fail(`${dir} has no SVG files.`)
  const icons = new Map()
  for (const file of files) {
    const stem = file.slice(0, -4)
    const variant = VARIANTS.find((v) => stem.endsWith(`-${v}`))
    const name = variant ? stem.slice(0, -variant.length - 1) : stem
    if (!NAME.test(name)) fail(`${file}: name icons in kebab case.`)
    const icon = icons.get(name) ?? {}
    icon[variant ?? "outline"] = readDrawing(path.join(dir, file), variant)
    icons.set(name, icon)
  }
  for (const [name, icon] of icons)
    if (!icon.outline)
      fail(
        `${name}: draw ${name}.svg first; Fill and Duotone follow the Outline.`
      )
  return icons
}

function toIconData(name, variant, { node, secondary }) {
  return {
    name,
    node,
    ...(variant === "fill" && { paint: "fill" }),
    ...(variant === "duotone" && { secondary }),
  }
}

function attributesToSvg(attributes) {
  return Object.entries(attributes)
    .map(([name, value]) => ` ${toKebab(name)}="${value}"`)
    .join("")
}

function shapesToSvg(node) {
  return node
    .map(([tag, attributes]) => `<${tag}${attributesToSvg(attributes)}/>`)
    .join("")
}

function getViewBox(scale = 1) {
  if (scale === 1) return "0 0 24 24"
  const inset = (1 - 1 / scale) / 2
  return [24 * inset, 24 * inset, 24 / scale, 24 / scale]
    .map((value) => Number(value.toFixed(3)))
    .join(" ")
}

/** Draws icon data the way the packages render it, as a standalone SVG. */
function dataToSvg(data, strokeWidth = STROKE) {
  const isFill = data.paint === "fill"
  const root = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="${getViewBox(data.opticalScale)}" fill="${isFill ? "currentColor" : "none"}" stroke="${isFill ? "none" : "currentColor"}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">`
  const secondary = data.secondary?.length
    ? `<g id="secondary" fill="currentColor" fill-opacity="0.2" stroke="none">${shapesToSvg(data.secondary)}</g>`
    : ""
  const cutout = data.cutout?.length
    ? `<mask id="cutout" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white" stroke="none"/>${shapesToSvg(
        data.cutout.map(([tag, a]) => [
          tag,
          {
            ...a,
            ...(a.fill === "currentColor" && { fill: "black" }),
            ...(a.stroke === "currentColor" && { stroke: "black" }),
          },
        ])
      )}</mask>`
    : ""
  const node = shapesToSvg(data.node)
  return `${root}${cutout}${secondary}${cutout ? `<g mask="url(#cutout)">${node}</g>` : node}</svg>`
}

// ---------- commands ----------

async function find(words) {
  if (!words.length) fail("Name what to look for: find invoice receipt bill")
  const web = findPackageDir(WEB)
  const normalize = (term) => term.toLowerCase().replace(/[^a-z0-9]/g, "")
  const queries = words.map(normalize)
  // Names and aliases before tags; whole words before parts of one.
  const score = (names, tags) => {
    const rank = (terms, exact, partial) =>
      Math.max(
        0,
        ...terms
          .map(normalize)
          .flatMap((term) =>
            queries.map((query) =>
              term === query ? exact : term.includes(query) ? partial : 0
            )
          )
      )
    return Math.max(rank(names, 4, 3), rank(tags, 2, 1))
  }
  let entries
  if (web) {
    const { outlineCatalog } = await import(
      pathToFileURL(path.join(web, "dist/esm/generated/catalog-data.js")).href
    )
    entries = outlineCatalog.map((entry) => ({
      score: score([entry.name, ...entry.aliases], entry.tags),
      line: `${entry.name}${entry.aliases.length ? ` (${entry.aliases.join(", ")})` : ""}  ${entry.tags.join(", ")}`,
    }))
  } else {
    const canonical = new Map()
    for (const [alias, name] of readNames(getInstalledSet()))
      canonical.set(name, [...(canonical.get(name) ?? []), alias])
    entries = [...canonical].map(([name, aliases]) => ({
      score: score(aliases, []),
      line: `${name}  ${aliases.filter((a) => a !== name).join(", ")}`,
    }))
  }
  const results = entries
    .filter((entry) => entry.score)
    .sort((a, b) => b.score - a.score)
  if (!results.length) return console.log("Nothing in the set matches.")
  console.log(
    results
      .slice(0, 30)
      .map((entry) => entry.line)
      .join("\n")
  )
  if (results.length > 30)
    console.log(`… ${results.length - 30} more; use a narrower word.`)
}

function exportIcons(args) {
  const set = option(args, "--set") ?? "outline"
  if (!["outline", "fill", "duotone"].includes(set))
    fail("--set is outline, fill or duotone.")
  const [out, ...requested] = positional(args)
  if (!out || !requested.length)
    fail("Usage: export <out-dir> <name>... [--set outline|fill|duotone]")
  const packageDir = getInstalledSet()
  const names = readNames(packageDir)
  mkdirSync(out, { recursive: true })
  for (const requestedName of requested) {
    const name = names.get(requestedName)
    if (!name)
      fail(`"${requestedName}" isn't in the set. Try: find ${requestedName}`)
    const suffix = set === "outline" ? "" : `-${set}`
    const file = path.join(out, `${name}${suffix}.svg`)
    writeFileSync(file, dataToSvg(readIconData(packageDir, name, set)))
    console.log(file)
  }
}

function getPackages(dir, requested) {
  if (requested.length) return requested
  let current = path.resolve(dir)
  for (;;) {
    const manifest = path.join(current, "package.json")
    if (existsSync(manifest)) {
      const { dependencies, devDependencies, peerDependencies } = JSON.parse(
        readFileSync(manifest, "utf8")
      )
      const all = { ...dependencies, ...devDependencies, ...peerDependencies }
      const found = [WEB, NATIVE].filter((name) => name in all)
      if (found.length) return found
    }
    const parent = path.dirname(current)
    if (parent === current)
      fail(
        `No package.json above ${dir} depends on ${WEB} or ${NATIVE}. Pass --package.`
      )
    current = parent
  }
}

function moduleSource(icons, packageName) {
  const lines = [
    "// Generated from the SVG files in this folder by the Fabricator skill's",
    "// icons.mjs. Edit the drawings, then run `icons.mjs build` again.",
    `import { createIcon } from "${packageName}"`,
    "",
  ]
  for (const [name, icon] of icons) {
    for (const variant of ["outline", ...VARIANTS]) {
      if (!icon[variant]) continue
      const label = variant === "outline" ? "" : toPascal(variant)
      const file =
        variant === "outline" ? `${name}.svg` : `${name}-${variant}.svg`
      lines.push(
        `/** ${file} */`,
        `export const ${toPascal(name)}${label}Icon = createIcon(${JSON.stringify(toIconData(name, variant, icon[variant]))})`,
        ""
      )
    }
  }
  return lines.join("\n")
}

function build(args) {
  const [dir] = positional(args)
  if (!dir) fail("Usage: build <icons-dir> [--package <name>]... [--check]")
  const icons = readFolder(dir)
  const installed = findPackageDir(WEB, dir) ?? findPackageDir(NATIVE, dir)
  if (installed) {
    const names = readNames(installed)
    for (const name of icons.keys())
      if (names.has(name))
        fail(
          `"${name}" is already in the set (as ${names.get(name)}). Use it, or name the drawing for what makes it different.`
        )
  }
  const packages = getPackages(dir, options(args, "--package"))
  // One package: index.ts. Both: index.ts for the web, index.native.ts for Metro.
  const outputs = packages.map((name) => [
    path.join(
      dir,
      packages.length > 1 && name === NATIVE ? "index.native.ts" : "index.ts"
    ),
    moduleSource(icons, name),
  ])
  const isCheck = args.includes("--check")
  let isStale = false
  for (const [file, source] of outputs) {
    const current = existsSync(file) ? readFileSync(file, "utf8") : ""
    if (current === source) continue
    if (isCheck) {
      console.error(`${file} is out of date. Run: icons.mjs build ${dir}`)
      isStale = true
      continue
    }
    writeFileSync(file, source)
    console.log(`${file}: ${[...icons.keys()].join(", ")}`)
  }
  if (isStale) process.exitCode = 1
}

function preview(args) {
  const [out, dir, ...neighbours] = positional(args)
  if (!out || !dir)
    fail("Usage: preview <out.html> <icons-dir> [<neighbour>...]")
  const icons = readFolder(dir)
  const columns = []
  for (const [name, icon] of icons)
    for (const variant of ["outline", ...VARIANTS])
      if (icon[variant])
        columns.push({
          label: variant === "outline" ? name : `${name}-${variant}`,
          data: toIconData(name, variant, icon[variant]),
          isCustom: true,
        })
  if (neighbours.length) {
    const packageDir = getInstalledSet()
    const names = readNames(packageDir)
    for (const requested of neighbours) {
      const name = names.get(requested)
      if (!name) fail(`"${requested}" isn't in the set. Try: find ${requested}`)
      columns.push({
        label: name,
        data: readIconData(packageDir, name, "outline"),
      })
    }
  }
  const sizes = [14, 16, 18, 24, 48]
  // The stroke an icon picks at each size, as the packages and density tokens do.
  const stroke = (px) =>
    Number(((STROKE * 4 * (px + 18)) / (7 * px)).toFixed(3))
  const sized = (data, px) =>
    dataToSvg(data, stroke(px)).replace(
      'width="24" height="24"',
      `width="${px}" height="${px}"`
    )
  const panel = (theme) => `
<section class="${theme}">
  <table>
    <tr><th></th>${columns.map((c) => `<th class="${c.isCustom ? "custom" : ""}">${c.label}</th>`).join("")}</tr>
    ${sizes.map((px) => `<tr><th>${px}px</th>${columns.map((c) => `<td>${sized(c.data, px)}</td>`).join("")}</tr>`).join("\n    ")}
    ${[14, 16].map((px) => `<tr><th>${px}px pixels</th>${columns.map((c) => `<td><canvas data-px="${px}" data-svg="${encodeURIComponent(sized(c.data, px))}"></canvas></td>`).join("")}</tr>`).join("\n    ")}
    <tr><th>Beside text</th>${columns.map((c) => `<td><span class="label">${sized(c.data, 16)}Label</span></td>`).join("")}</tr>
    <tr><th>Muted</th>${columns.map((c) => `<td class="muted">${sized(c.data, 16)}</td>`).join("")}</tr>
  </table>
</section>`
  const html = `<!doctype html>
<meta charset="utf-8">
<title>Custom icons beside Fabricator Icons</title>
<style>
  body { margin: 0; font: 14px/1.4 system-ui, sans-serif; }
  section { padding: 24px; }
  .light { background: #fff; color: #0a0a0a; --muted: #737373; }
  .dark { background: #0a0a0a; color: #fafafa; --muted: #a3a3a3; }
  table { border-collapse: collapse; }
  th, td { padding: 8px 14px; text-align: center; vertical-align: middle; }
  th { font-weight: 500; font-size: 12px; color: var(--muted); white-space: nowrap; }
  th.custom { color: inherit; font-weight: 600; }
  td svg { display: block; margin: auto; }
  .label { display: inline-flex; align-items: center; gap: 8px; font-weight: 500; }
  .muted { color: var(--muted); }
  canvas { image-rendering: pixelated; width: 112px; height: 112px; display: block; }
</style>
${panel("light")}
${panel("dark")}
<script>
  for (const canvas of document.querySelectorAll("canvas")) {
    const px = Number(canvas.dataset.px)
    const color = getComputedStyle(canvas.closest("section")).color
    const svg = decodeURIComponent(canvas.dataset.svg).replaceAll("currentColor", color)
    const image = new Image()
    image.onload = () => {
      canvas.width = px
      canvas.height = px
      canvas.getContext("2d").drawImage(image, 0, 0, px, px)
    }
    image.src = "data:image/svg+xml," + encodeURIComponent(svg)
  }
</script>
`
  mkdirSync(path.dirname(path.resolve(out)), { recursive: true })
  writeFileSync(out, html)
  console.log(out)
}

// ---------- arguments ----------

function positional(args) {
  return args.filter(
    (arg, index) =>
      !arg.startsWith("--") && !args[index - 1]?.match(/^--(set|package)$/)
  )
}

function options(args, name) {
  return args.flatMap((arg, index) => (args[index - 1] === name ? [arg] : []))
}

function option(args, name) {
  return options(args, name)[0]
}

const [command, ...args] = process.argv.slice(2)
const commands = {
  find: () => find(args),
  export: () => exportIcons(args),
  build: () => build(args),
  preview: () => preview(args),
}

try {
  if (!commands[command])
    fail("Commands: find, export, build, preview. See the header of icons.mjs.")
  await commands[command]()
} catch (error) {
  if (!(error instanceof UsageError)) throw error
  console.error(error.message)
  process.exitCode = 1
}

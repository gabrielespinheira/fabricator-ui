// The demo's blocks run the website's block logic as it is (lib/, hooks/ and
// the shared models). Code that only works in a browser crashes there, or
// quietly misbehaves: React Native has a `window` (the global object) but no
// `window.location`, and a `navigator` without `onLine`. This walks every
// shared module the blocks import, and what those import in turn, and fails on
// a browser-only API, so a website change breaks the check, not the app.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const BLOCKS_DIR = path.dirname(new URL(import.meta.url).pathname)
const WEB = path.resolve(BLOCKS_DIR, "../../../../apps/web")
const SHARED = path.join(WEB, "registry/fabricator/shared")

// What the demo's Metro and tsconfig resolve to the website's source.
const ALIASES: [string, string][] = [
  ["@/registry/bases/__base__/blocks/", path.join(SHARED, "blocks")],
  ["@/registry/bases/__base__/lib/", path.join(SHARED, "lib")],
  ["@/registry/bases/__base__/hooks/", path.join(SHARED, "hooks")],
  ["@/registry/fabricator/", path.join(WEB, "registry/fabricator")],
]

const WEB_ONLY: [RegExp, string][] = [
  [
    /\bwindow\.(?:location|history|addEventListener|removeEventListener|dispatchEvent|matchMedia|open|innerWidth|innerHeight|scroll\w*)\b/,
    "window's browser APIs",
  ],
  [/\bdocument\./, "document"],
  [/\bnavigator\./, "navigator"],
  [/\bURL\.(?:createObjectURL|revokeObjectURL)\b/, "object URLs"],
  [/\b(?:localStorage|sessionStorage)\b/, "web storage"],
  [/\bHashChangeEvent\b/, "HashChangeEvent"],
  [/["']@\/registry\/bases\/__base__\/ui\//, "a web component"],
  [/["']react-dom["'/]/, "react-dom"],
]

function stripComments(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")
}

/** The browser-only APIs a module's code (not its comments) uses. */
function findWebOnlyApis(source: string) {
  const code = stripComments(source)
  return WEB_ONLY.filter(([pattern]) => pattern.test(code)).map(
    ([, name]) => name
  )
}

const IMPORT =
  /(?:import|export)[^"']*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)|require\(\s*["']([^"']+)["']\s*\)/g

function resolveModule(specifier: string, from: string) {
  let base: string | null = null
  if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(from), specifier)
  } else {
    const alias = ALIASES.find(([prefix]) => specifier.startsWith(prefix))
    if (alias) base = path.join(alias[1], specifier.slice(alias[0].length))
  }
  if (!base) return null
  for (const candidate of [`${base}.ts`, `${base}.tsx`, base]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return null
}

function importsOf(file: string) {
  const source = readFileSync(file, "utf8")
  return [...source.matchAll(IMPORT)].map(
    (match) => match[1] ?? match[2] ?? match[3] ?? ""
  )
}

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) return listFiles(full)
    return /\.tsx?$/.test(entry) && !entry.endsWith(".test.ts") ? [full] : []
  })
}

/** Every website module the demo's blocks reach, following their imports. */
function getSharedModules() {
  const seen = new Set<string>()
  const queue: string[] = []
  for (const file of listFiles(BLOCKS_DIR)) {
    for (const specifier of importsOf(file)) {
      if (specifier.startsWith(".")) continue
      const resolved = resolveModule(specifier, file)
      if (resolved) queue.push(resolved)
    }
  }
  while (queue.length > 0) {
    const file = queue.pop() as string
    if (seen.has(file)) continue
    seen.add(file)
    for (const specifier of importsOf(file)) {
      const resolved = resolveModule(specifier, file)
      if (resolved && !seen.has(resolved)) queue.push(resolved)
    }
  }
  return [...seen].sort()
}

describe("findWebOnlyApis", () => {
  it("finds the browser-only code the website's blocks have today", () => {
    const read = (file: string) =>
      readFileSync(path.join(SHARED, "blocks", file), "utf8")
    expect(findWebOnlyApis(read("settings-01/lib/settings-api.ts"))).toEqual(
      expect.arrayContaining(["window's browser APIs", "navigator"])
    )
    expect(
      findWebOnlyApis(read("billing-01/hooks/use-billing-view.ts"))
    ).toEqual(
      expect.arrayContaining(["window's browser APIs", "HashChangeEvent"])
    )
    expect(
      findWebOnlyApis(read("messenger-01/hooks/use-messenger.ts"))
    ).toEqual(expect.arrayContaining(["navigator", "object URLs"]))
  })

  it("lets timers, comments and lookalike names through", () => {
    expect(
      findWebOnlyApis(`
        // Reads document.title and window.location in the browser.
        const timer = window.setTimeout(run, 10)
        const history = getLedgerHistory(entries)
        const doc = { document: "Markdown document" }
      `)
    ).toEqual([])
  })
})

describe("the website code the demo's blocks run", () => {
  it("uses no browser-only API", () => {
    const offenders = getSharedModules().flatMap((file) => {
      const apis = findWebOnlyApis(readFileSync(file, "utf8"))
      return apis.length > 0
        ? [`${path.relative(WEB, file)}: ${apis.join(", ")}`]
        : []
    })
    expect(offenders).toEqual([])
  })
})

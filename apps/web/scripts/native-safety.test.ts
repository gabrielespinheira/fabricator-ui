// What the native registry installs runs in React Native, on Hermes: a browser
// API or a built-in the engine lacks crashes there, or quietly misbehaves.
// React Native has a `window` (the global object) but no `window.location`,
// and a `navigator` without `onLine`. Much of the source is the website's own
// models and hooks, so this reads every file the items ship.
import { readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

import { nativeItems } from "@/registry/native/_registry"

import { getNativeSourcePath } from "./native-registry"

const ROOT = path.resolve(import.meta.dirname, "..")
const SHARED_BLOCKS = path.join(ROOT, "registry/fabricator/shared/blocks")

/** What to look for, its name, and the check that makes using it safe. */
type Rule = [api: RegExp, name: string, guard?: RegExp]

const BROWSER_ONLY: Rule[] = [
  [
    /\bwindow\.(?:location|history|addEventListener|removeEventListener|dispatchEvent|matchMedia|open|innerWidth|innerHeight|scroll\w*)\b/,
    "window's browser APIs",
  ],
  [
    /\bdocument\.(?:createElement|querySelector|getElementById|addEventListener|removeEventListener|body|head|documentElement|activeElement|title|cookie|hidden|visibilityState)\b/,
    "document",
  ],
  [/\bnavigator\./, "navigator"],
  [/\bURL\.(?:createObjectURL|revokeObjectURL)\b/, "object URLs"],
  [/\b(?:localStorage|sessionStorage)\b/, "web storage"],
  [/\bHashChangeEvent\b/, "HashChangeEvent"],
  [/["']react-dom["'/]/, "react-dom"],
]

// Read from the running app: Hermes in React Native 0.88, on iOS.
const HERMES_LACKS: Rule[] = [
  [/\.toSorted\(/, "Array.prototype.toSorted"],
  [/\bArray\.fromAsync\b/, "Array.fromAsync"],
  [/\bcrypto\.randomUUID\(/, "crypto.randomUUID", /"randomUUID" in crypto/],
  [
    /\bnew Intl\.(?:Segmenter|ListFormat|RelativeTimeFormat|PluralRules|DisplayNames|Locale)\b/,
    "an Intl class",
    /typeof Intl\.(?:Segmenter|RelativeTimeFormat|Locale)/,
  ],
  [
    /\.formatRange\(/,
    "Intl.DateTimeFormat.prototype.formatRange",
    /typeof \w+\.formatRange/,
  ],
  [/\bnotation: "compact"/, "Intl's compact notation"],
  [/\btimeZoneName: "longOffset"/, "Intl's time zone offsets"],
]

// Files with a reason to name one.
const ALLOWED: Record<string, string[]> = {
  // The browser's clipboard port; the native canvas passes the device's.
  "registry/fabricator/shared/hooks/use-canvas.ts": ["navigator"],
  // The sample project it opens is a web app, held as text.
  "registry/fabricator/shared/blocks/ide-01/lib/ide-data.ts": [
    "document",
    "react-dom",
  ],
  // Scripts it runs inside the web pages it shows.
  "registry/native/blocks/browser-01/components/browser-pages.tsx": [
    "document",
  ],
  // Scripts it runs inside the app's own web page.
  "registry/native/ui/mcp-app.tsx": ["window's browser APIs"],
}

function stripComments(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")
}

/** What a module's code (not its comments) uses that React Native lacks. */
function findMissingApis(source: string) {
  const code = stripComments(source)
  return [...BROWSER_ONLY, ...HERMES_LACKS]
    .filter(([api, , guard]) => api.test(code) && !guard?.test(code))
    .map(([, name]) => name)
}

describe("findMissingApis", () => {
  it("finds the browser code the website's blocks keep to themselves", () => {
    const read = (file: string) =>
      readFileSync(path.join(SHARED_BLOCKS, file), "utf8")
    expect(findMissingApis(read("settings-01/lib/settings-api.ts"))).toEqual(
      expect.arrayContaining(["window's browser APIs", "navigator"])
    )
    expect(
      findMissingApis(read("billing-01/hooks/use-billing-view.ts"))
    ).toEqual(
      expect.arrayContaining(["window's browser APIs", "HashChangeEvent"])
    )
    expect(
      findMissingApis(read("messenger-01/hooks/use-messenger.ts"))
    ).toEqual(
      expect.arrayContaining(["navigator", "object URLs", "crypto.randomUUID"])
    )
  })

  it("finds the built-ins Hermes lacks", () => {
    expect(findMissingApis("rows.toSorted(byName)")).toEqual([
      "Array.prototype.toSorted",
    ])
    expect(findMissingApis('format({ notation: "compact" })')).toEqual([
      "Intl's compact notation",
    ])
  })

  it("lets timers, comments, guards and lookalike names through", () => {
    expect(
      findMissingApis(`
        // Reads document.title and window.location in the browser.
        const timer = window.setTimeout(run, 10)
        const history = getLedgerHistory(entries)
        const block = document.blocks[0]
        const id = globalThis.crypto?.randomUUID?.()
        if ("randomUUID" in crypto) return crypto.randomUUID()
      `)
    ).toEqual([])
  })
})

describe("the native registry", () => {
  it("ships nothing React Native can't run", () => {
    const files = new Set(
      nativeItems.flatMap((item) =>
        (item.files ?? []).map((file) => getNativeSourcePath(file.path))
      )
    )
    const offenders = [...files].sort().flatMap((file) => {
      const apis = findMissingApis(
        readFileSync(path.join(ROOT, file), "utf8")
      ).filter((name) => !ALLOWED[file]?.includes(name))
      return apis.length > 0 ? [`${file}: ${apis.join(", ")}`] : []
    })
    expect(offenders).toEqual([])
  })
})

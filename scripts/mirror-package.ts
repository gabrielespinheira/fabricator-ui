// The short npm names: `@fab-js/<name>` for each mirrored `@fabricator-ui/<name>`
// and `fabcli` for the `fabricator-ui` CLI. A mirror is the same build at the
// same version, so the two names never drift. A component package's mirror
// points its imports and dependencies at `@fab-js`, so an app on `@fab-js` gets one
// copy of each package and one React context. The CLI's mirror changes only its
// name and command: its code reads apps on either scope. docs/MAINTAINING.md.
//
//   bun scripts/mirror-package.ts <tarball> <destination>
//
// Prints the mirror's tarball path. Bun packs it, with scripts off: the build
// already ran (AGENTS.md, contract item 7).

import { execFileSync } from "node:child_process"
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

// Kept equal to MIRRORED_PACKAGES in packages/setup/src/react-package.ts by
// scripts/mirror-package.test.ts.
export const MIRRORED = [
  "react-native",
  "react",
  "composite",
  "theme",
  "icons-react-native",
  "icons",
] as const
// Not `fabjs`: npm refuses it as too close to the existing `fab.js`.
export const CLI = { name: "fabricator-ui", mirror: "fabcli" } as const

const SPECIFIER = new RegExp(
  `@fabricator-ui/(${MIRRORED.join("|")})(?![\\w-])`,
  "g"
)
const TEXT = /\.(?:[cm]?js|[cm]?ts|tsx|jsx|css|json|md|map)$/

/** `@fabricator-ui/react/button` → `@fab-js/react/button`; other packages stay. */
export function toMirrorText(text: string) {
  return text.replace(SPECIFIER, "@fab-js/$1")
}

/** The mirror's name for a package, or undefined when it has none. */
export function getMirrorName(name: string) {
  if (name === CLI.name) return CLI.mirror
  const match = /^@fabricator-ui\/(.+)$/.exec(name)
  return match && (MIRRORED as readonly string[]).includes(match[1])
    ? `@fab-js/${match[1]}`
    : undefined
}

type Manifest = { name: string; bin?: Record<string, string> } & Record<
  string,
  unknown
>

/** The mirror's package.json, as text, from the original's. */
export function toMirrorManifest(text: string) {
  const manifest = JSON.parse(text) as Manifest
  const name = getMirrorName(manifest.name)
  if (!name) throw new Error(`${manifest.name} has no mirror.`)
  if (manifest.name === CLI.name) {
    const [bin] = Object.values(manifest.bin ?? {})
    if (!bin) throw new Error(`${CLI.name} has no bin.`)
    return `${JSON.stringify({ ...manifest, name, bin: { [CLI.mirror]: bin } }, null, 2)}\n`
  }
  return toMirrorText(text)
}

function listFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const file = path.join(directory, entry)
    return statSync(file).isDirectory() ? listFiles(file) : [file]
  })
}

export function mirrorTarball(tarball: string, destination: string) {
  const work = mkdtempSync(path.join(tmpdir(), "fabricator-mirror-"))
  try {
    execFileSync("tar", ["-xzf", path.resolve(tarball), "-C", work])
    const root = path.join(work, "package")
    const manifestFile = path.join(root, "package.json")
    const original = readFileSync(manifestFile, "utf8")
    const isCli = JSON.parse(original).name === CLI.name
    writeFileSync(manifestFile, toMirrorManifest(original))
    // The CLI's code names both scopes on purpose; only packages are rewritten.
    if (!isCli)
      for (const file of listFiles(root)) {
        if (file === manifestFile || !TEXT.test(file)) continue
        const text = readFileSync(file, "utf8")
        const next = toMirrorText(text)
        if (next !== text) writeFileSync(file, next)
      }
    const output = execFileSync(
      "bun",
      [
        "pm",
        "pack",
        "--ignore-scripts",
        "--quiet",
        "--destination",
        path.resolve(destination),
      ],
      { cwd: root, encoding: "utf8" }
    ).trim()
    return path.resolve(destination, path.basename(output.split("\n").at(-1)!))
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const [tarball, destination] = process.argv.slice(2)
  if (!tarball || !destination)
    throw new Error("Usage: mirror-package.ts <tarball> <destination>")
  console.log(mirrorTarball(tarball, destination))
}

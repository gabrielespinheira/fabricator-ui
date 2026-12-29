// The face's models run on a server or in any framework, so nothing they
// import may reach React or a stylesheet. The docs promise it.
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const LIB = path.join(import.meta.dirname, "../shared/lib")

/** Every module a file imports, its own files followed. */
function walk(file: string, seen = new Map<string, string[]>()) {
  if (seen.has(file)) return seen
  const source = readFileSync(file, "utf8")
  const names = [...source.matchAll(/\bfrom\s+["']([^"']+)["']/g)].map(
    (match) => match[1]!
  )
  const bare = [...source.matchAll(/^import\s+["']([^"']+)["']/gm)].map(
    (match) => match[1]!
  )
  const outside: string[] = []
  seen.set(file, outside)
  for (const name of [...names, ...bare]) {
    const local = name.startsWith(".")
      ? path.resolve(path.dirname(file), `${name}.ts`)
      : undefined
    if (local && existsSync(local)) walk(local, seen)
    else outside.push(name)
  }
  return seen
}

describe("Bot Face's models", () => {
  it.each(["bot-face-model", "bot-face-motion", "bot-face-session"])(
    "%s imports only its own files",
    (name) => {
      const files = walk(path.join(LIB, `${name}.ts`))
      for (const [file, outside] of files) {
        expect(outside, path.basename(file)).toEqual([])
      }
    }
  )
})

import type {
  IdeEdit,
  IdeProblem,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"

// The sample's compiler. It reads the names files take from each other, and
// says which aren't there and which nobody uses, so renaming something in one
// file shows up in the others. A real project has a language server: see the
// Code Editor's docs for connecting one, and give its problems to `IdeProblem`.

type Source = { path: string; text: string }

const IS_CODE = /\.tsx?$/
const IMPORT = /^import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"([^"]+)"/
const EXPORT =
  /^export\s+(?:async\s+)?(?:function|const|let|class|type|interface)\s+(\w+)/

/** Where an import leads: "../lib/format" from "src/cart/cart.tsx". */
function resolveImport(from: string, target: string, paths: Set<string>) {
  const names = from.split("/").slice(0, -1)
  for (const part of target.split("/")) {
    if (part === "..") names.pop()
    else if (part !== ".") names.push(part)
  }
  const base = names.join("/")
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"]
    .map((end) => base + end)
    .find((path) => paths.has(path))
}

/** How many letters two names share from the start: the likeliest one meant. */
function getLikeness(a: string, b: string) {
  let index = 0
  while (index < a.length && a[index] === b[index]) index++
  return index / Math.max(a.length, b.length)
}

function findClosest(name: string, names: readonly string[]) {
  const [closest] = names
    .filter((other) => getLikeness(name, other) > 0.5)
    .sort((a, b) => getLikeness(name, b) - getLikeness(name, a))
  return closest
}

/** Every place a name is used as a word of its own. */
function findName(lines: readonly string[], name: string) {
  return lines.flatMap((text, index) =>
    [...text.matchAll(new RegExp(`(?<![\\w.])${name}(?!\\w)`, "g"))].map(
      (match) => ({
        line: index + 1,
        column: match.index + 1,
        endColumn: match.index + 1 + name.length,
      })
    )
  )
}

/** Takes a name out of the braces, with its comma, or the whole line. */
function getRemoval(text: string, line: number, name: string): IdeEdit {
  const names = text
    .slice(text.indexOf("{") + 1, text.indexOf("}"))
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
  const left = names.filter((entry) => entry.replace(/^type\s+/, "") !== name)
  return {
    line,
    column: 1,
    endColumn: text.length + 1,
    insert:
      left.length === 0
        ? ""
        : text.replace(/\{[^}]*\}/, `{ ${left.join(", ")} }`),
  }
}

export function checkProject(files: readonly Source[]): IdeProblem[] {
  const code = files.filter(({ path }) => IS_CODE.test(path))
  const paths = new Set(code.map(({ path }) => path))
  const exports = new Map(
    code.map(({ path, text }) => [
      path,
      text.split(/\r?\n/).flatMap((line) => EXPORT.exec(line)?.[1] ?? []),
    ])
  )

  return code.flatMap(({ path, text }) => {
    const lines = text.split(/\r?\n/)
    return lines.flatMap((source, index): IdeProblem[] => {
      const found = IMPORT.exec(source)
      const target = found?.[2]
      if (!found || !target) return []
      const line = index + 1
      const at = (word: string) => {
        const column = source.search(new RegExp(`(?<!\\w)${word}(?!\\w)`)) + 1
        return { path, line, column, endColumn: column + word.length }
      }
      const resolved = target.startsWith(".")
        ? resolveImport(path, target, paths)
        : null
      if (resolved === undefined) {
        const column = source.lastIndexOf(target)
        return [
          {
            path,
            line,
            column,
            endColumn: column + target.length + 2,
            severity: "error",
            message: `There's no file at "${target}".`,
            source: "ts",
          },
        ]
      }
      const names = (found[1] ?? "").split(",").flatMap((entry) => {
        const name = entry.trim().replace(/^type\s+/, "")
        return /^\w+$/.test(name) ? [name] : []
      })
      return names.flatMap((name): IdeProblem[] => {
        const given = resolved && exports.get(resolved)
        if (given && !given.includes(name)) {
          const closest = findClosest(name, given)
          return [
            {
              ...at(name),
              severity: "error",
              message: `"${target}" has no ${name}.`,
              source: "ts",
              fix: closest
                ? {
                    label: `Change to ${closest}`,
                    edits: findName(lines, name).map((place) => ({
                      ...place,
                      insert: closest,
                    })),
                  }
                : undefined,
            },
          ]
        }
        // Once where it's imported, and nowhere after.
        if (findName(lines, name).length > 1) return []
        return [
          {
            ...at(name),
            severity: "warning",
            message: `${name} is never used.`,
            source: "ts",
            fix: {
              label: "Remove it",
              edits: [getRemoval(source, line, name)],
            },
          },
        ]
      })
    })
  })
}

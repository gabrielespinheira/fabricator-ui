import { getCodeHunks } from "@/registry/bases/__base__/lib/code-editor-model"
import type {
  FileTreeNode,
  FileTreeStatus,
} from "@/registry/bases/__base__/lib/file-tree-model"

// What the app knows about a project, without React or a screen: its files,
// what changed in them, finding text, and the lines of a diff.

/** A file as it was given: on the last commit, and on disk now. */
export type IdeSource = {
  path: string
  /** Null for a file the last commit doesn't have. */
  head: string | null
  /** Null for a file that was deleted. */
  text: string | null
}

export type IdeProjectData = {
  name: string
  branch: string
  /** Commits that aren't on the server yet. */
  ahead: number
  files: readonly IdeSource[]
}

export type IdeFile = {
  path: string
  /** Whether it's still in the project, and not only in a commit. */
  exists: boolean
  /** Has edits that aren't on disk. */
  isDirty: boolean
  /** What the next commit takes. */
  staged: FileTreeStatus | null
  /** What it would leave behind. */
  unstaged: FileTreeStatus | null
}

/** A place in a file: lines and columns from 1, and the end not included. */
export type IdePlace = { line: number; column: number; endColumn: number }

export type IdeEdit = IdePlace & { insert: string }

export type IdeProblem = IdePlace & {
  path: string
  severity: "error" | "warning"
  message: string
  source: string
  /** What puts it right, as edits to the same file. */
  fix?: { label: string; edits: readonly IdeEdit[] }
}

// MARK: Tabs

/** A tab shows a file, or what changed in it. */
export type IdeTab = { path: string; view: "file" | "unstaged" | "staged" }

export function toTabId({ path, view }: IdeTab) {
  return `${view}:${path}`
}

export function parseTabId(id: string): IdeTab {
  const at = id.indexOf(":")
  const view = id.slice(0, at)
  return {
    path: id.slice(at + 1),
    view: view === "staged" || view === "unstaged" ? view : "file",
  }
}

// MARK: Paths

export const getName = (path: string) => path.slice(path.lastIndexOf("/") + 1)
export const getFolder = (path: string) =>
  path.slice(0, Math.max(0, path.lastIndexOf("/")))

/** Folders first, then files, each by name. */
export function getFileNodes(files: readonly IdeFile[]): FileTreeNode[] {
  type Folder = { folders: Map<string, Folder>; files: FileTreeNode[] }
  const createFolder = (): Folder => ({ folders: new Map(), files: [] })
  const root = createFolder()
  for (const file of files) {
    if (!file.exists) continue
    let folder = root
    const names = file.path.split("/")
    const name = names.pop() ?? file.path
    for (const part of names) {
      const next = folder.folders.get(part) ?? createFolder()
      folder.folders.set(part, next)
      folder = next
    }
    folder.files.push({
      id: file.path,
      name,
      status: file.unstaged ?? file.staged ?? undefined,
    })
  }
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "en")
  const toNodes = (folder: Folder, parent: string): FileTreeNode[] => [
    ...[...folder.folders]
      .map(([name, child]) => ({
        id: `${parent}${name}`,
        name,
        children: toNodes(child, `${parent}${name}/`),
      }))
      .sort(byName),
    ...folder.files.sort(byName),
  ]
  return toNodes(root, "")
}

/** Every folder on the way to a file. */
export function getParents(path: string) {
  const names = path.split("/").slice(0, -1)
  return names.map((_, index) => names.slice(0, index + 1).join("/"))
}

/** Why a path can't be a new file's, or null when it can. */
export function getPathError(path: string, files: readonly IdeFile[]) {
  if (!path) return "Give the file a name."
  if (path.split("/").some((part) => !part.trim() || /^\.+$/.test(part)))
    return "A folder in this path has no name."
  if (/[:*?"<>|\\]/.test(path)) return 'A path can’t have \\ : * ? " < > or |.'
  const taken = files.find((file) => file.exists && file.path === path)
  if (taken) return `${getName(path)} is already there.`
  const parent = files.find(
    (file) => file.exists && path.startsWith(`${file.path}/`)
  )
  return parent ? `${getName(parent.path)} is a file, not a folder.` : null
}

// MARK: Finding text

export type IdeQuery = {
  text: string
  isCaseSensitive: boolean
  isWholeWord: boolean
  isRegex: boolean
}

export type IdeMatch = IdePlace & {
  /** The whole line, to show around it. */
  text: string
}

export type IdeFileMatches = { path: string; matches: IdeMatch[] }

/** More than anyone reads, and few enough to draw. */
const MAX_MATCHES = 500

/** The query as an expression, or null while it isn't one yet. */
export function getQueryPattern({
  text,
  isCaseSensitive,
  isWholeWord,
  isRegex,
}: IdeQuery) {
  if (!text) return null
  const source = isRegex ? text : text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  try {
    return new RegExp(
      isWholeWord ? `(?<!\\w)(?:${source})(?!\\w)` : source,
      isCaseSensitive ? "g" : "gi"
    )
  } catch {
    return null
  }
}

/** Where the query is found, file by file. */
export function findInFiles(
  files: readonly { path: string; text: string }[],
  query: IdeQuery
): IdeFileMatches[] {
  const pattern = getQueryPattern(query)
  if (!pattern) return []
  let left = MAX_MATCHES
  return files.flatMap(({ path, text }) => {
    const matches = text.split(/\r?\n/).flatMap((line, index) =>
      [...line.matchAll(pattern)].flatMap((match): IdeMatch[] => {
        // An expression can match nothing at all, everywhere.
        if (match[0].length === 0 || left === 0) return []
        left -= 1
        return [
          {
            line: index + 1,
            column: match.index + 1,
            endColumn: match.index + match[0].length + 1,
            text: line,
          },
        ]
      })
    )
    return matches.length > 0 ? [{ path, matches }] : []
  })
}

export const countMatches = (found: readonly IdeFileMatches[]) =>
  found.reduce((sum, { matches }) => sum + matches.length, 0)

/** What takes a match's place. An expression's `$1` is what it caught. */
export function getReplacement(
  { text, column, endColumn }: IdeMatch,
  query: IdeQuery,
  replacement: string
) {
  if (!query.isRegex) return replacement
  const pattern = getQueryPattern(query)
  if (!pattern) return replacement
  // Matched again on its whole line, for an expression that looks around it.
  let insert = replacement
  text.replace(pattern, (...args) => {
    const at = args.find((arg) => typeof arg === "number")
    if (at === column - 1) {
      insert = replacement.replace(/\$(\$|&|\d)/g, (whole, key: string) => {
        if (key === "$") return "$"
        if (key === "&") return text.slice(column - 1, endColumn - 1)
        const caught: unknown = args[Number(key)]
        return typeof caught === "string" ? caught : whole
      })
    }
    return ""
  })
  return insert
}

/** How well a name answers what was typed: 0 is not at all. */
function getScore(name: string, typed: string) {
  const text = name.toLowerCase()
  const words = typed.toLowerCase().trim()
  if (!words) return 1
  const at = text.indexOf(words)
  // A match at the start of a word, and the later ones: a file's own name
  // comes after its folders'.
  if (at === 0 || (at > 0 && /\W/.test(text[at - 1] ?? ""))) return 4 + at / 100
  if (at > 0) return 3
  // The letters in order, with others between: "cktx" for checkout.tsx.
  let index = 0
  for (const letter of words.replaceAll(" ", "")) {
    index = text.indexOf(letter, index) + 1
    if (index === 0) return 0
  }
  return 2
}

/** What answers what was typed, the closest first. */
export function findByName<T>(
  items: readonly T[],
  typed: string,
  getItemName: (item: T) => string
) {
  return items
    .map((item) => ({ item, score: getScore(getItemName(item), typed) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item)
}

// MARK: Diffs

export type IdeDiffLine = {
  kind: "added" | "removed" | "same"
  text: string
}

/** The lines two versions share, and those only one has. */
export function getDiff(before: string, after: string): IdeDiffLine[] {
  // A file that isn't there has no lines, not one empty one.
  const left = before === "" ? [] : before.split("\n")
  const right = after === "" ? [] : after.split("\n")
  const lines: IdeDiffLine[] = []
  const add = (kind: IdeDiffLine["kind"], texts: readonly string[]) =>
    lines.push(...texts.map((text) => ({ kind, text })))
  let line = 0
  for (const hunk of getCodeHunks(left, right)) {
    add("same", left.slice(line, hunk.beforeFrom))
    add("removed", left.slice(hunk.beforeFrom, hunk.beforeTo))
    add("added", right.slice(hunk.afterFrom, hunk.afterTo))
    line = hunk.beforeTo
  }
  add("same", left.slice(line))
  return lines
}

// MARK: Words

export function formatCount(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`
}

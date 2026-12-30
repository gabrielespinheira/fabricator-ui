import {
  getName,
  type IdeEdit,
  type IdeFile,
  type IdeProjectData,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import {
  type CodeDocument,
  createCodeDocument,
} from "@/registry/bases/__base__/lib/code-document"

// One project, open in any number of places. Every file is one document, which
// the editors, their diffs and the lists all read, so an edit is everywhere at
// once and undo works from any of them. Around the documents it keeps what the
// last commit has and what the next one takes, as git does.
//
// Nothing here is sent anywhere: hooks/use-ide.ts does that through
// lib/ide-api.ts.

export type IdeSnapshot = {
  files: readonly IdeFile[]
  /** Commits that aren't on the server yet. */
  ahead: number
}

export type IdeProject = ReturnType<typeof createIdeProject>

type Undo = () => void

function getChange(before: string | null, after: string | null) {
  if (before === after) return null
  if (before === null) return "added"
  return after === null ? "deleted" : "modified"
}

const isSameFile = (a: IdeFile, b: IdeFile) =>
  a.path === b.path &&
  a.exists === b.exists &&
  a.isDirty === b.isDirty &&
  a.staged === b.staged &&
  a.unstaged === b.unstaged

export function createIdeProject(data: IdeProjectData) {
  /** What the last commit has. */
  let head = new Map<string, string>()
  /** What the next one takes, where it differs. Null is a deletion. */
  let staged = new Map<string, string | null>()
  const documents = new Map<string, CodeDocument>()
  /** Deleted files, with their undo, for when one comes back. */
  const deleted = new Map<string, CodeDocument>()
  const listeners = new Set<() => void>()
  let ahead = data.ahead
  let version = 0

  const open = (path: string, text: string) => {
    const document = createCodeDocument({ text, filename: getName(path) })
    document.subscribe(notify)
    documents.set(path, document)
    return document
  }

  const getText = (path: string) => documents.get(path)?.text ?? null
  const getHead = (path: string) => head.get(path) ?? null
  /** What the next commit would have for a file. */
  const getStaged = (path: string) => {
    const text = staged.get(path)
    return text === undefined ? getHead(path) : text
  }

  const read = (): IdeSnapshot => {
    const paths = new Set([
      ...documents.keys(),
      ...head.keys(),
      ...staged.keys(),
    ])
    const last = new Map(snapshot.files.map((file) => [file.path, file]))
    const files = [...paths].sort().map((path): IdeFile => {
      const change = getChange(getStaged(path), getText(path))
      const file: IdeFile = {
        path,
        exists: documents.has(path),
        isDirty: documents.get(path)?.isDirty ?? false,
        staged: getChange(getHead(path), getStaged(path)),
        unstaged: change === "added" ? "untracked" : change,
      }
      // The same object while nothing about it changed, so what draws it
      // doesn't draw it again.
      const before = last.get(path)
      return before && isSameFile(before, file) ? before : file
    })
    const isSame =
      ahead === snapshot.ahead &&
      files.length === snapshot.files.length &&
      files.every((file, index) => file === snapshot.files[index])
    return isSame ? snapshot : { files, ahead }
  }

  function notify() {
    version += 1
    snapshot = read()
    for (const listener of listeners) listener()
  }

  let snapshot: IdeSnapshot = { files: [], ahead }
  for (const { path, head: committed, text } of data.files) {
    if (committed !== null) head.set(path, committed)
    if (text !== null) open(path, text)
  }
  snapshot = read()

  const remove = (path: string): Undo => {
    const document = documents.get(path)
    if (!document) return () => {}
    documents.delete(path)
    deleted.set(path, document)
    notify()
    return () => {
      if (documents.has(path)) return
      deleted.delete(path)
      documents.set(path, document)
      notify()
    }
  }

  /** Puts a file at a text, making or deleting it when it has to. */
  const write = (path: string, text: string | null): Undo => {
    if (text === null) return remove(path)
    const document = documents.get(path)
    if (document) {
      const receipt = document.replaceText(text)
      return () => void receipt.revert()
    }
    const kept = deleted.get(path)
    if (kept) {
      deleted.delete(path)
      documents.set(path, kept)
      kept.replaceText(text)
    } else open(path, text)
    notify()
    return () => void remove(path)
  }

  const stage = (paths: readonly string[]) => {
    for (const path of paths) {
      const text = getText(path)
      if (text === getHead(path)) staged.delete(path)
      else staged.set(path, text)
    }
    notify()
  }

  return {
    name: data.name,
    branch: data.branch,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** The same object until something about a file changes. */
    getSnapshot: () => snapshot,
    /** Rises with every key: for what reads the text itself. */
    getVersion: () => version,
    getDocument: (path: string) => documents.get(path),
    getText,
    getHead,
    getStaged,
    /** Every file's text as it is now, saved or not. */
    getTexts: () =>
      snapshot.files.flatMap(({ path }) => {
        const text = getText(path)
        return text === null ? [] : [{ path, text }]
      }),

    /** Several edits to a file as one undo step. */
    edit: (path: string, edits: readonly IdeEdit[]): Undo => {
      const receipt = documents.get(path)?.edit(
        edits.map(({ line, column, endColumn, insert }) => ({
          from: { line, column },
          to: { line, column: endColumn },
          insert,
        }))
      )
      return () => void receipt?.revert()
    },
    create: (path: string, text = "") => write(path, text),
    remove,
    rename: (from: string, to: string): Undo => {
      const text = getText(from)
      if (text === null || from === to) return () => {}
      const undoCreate = write(to, text)
      const undoRemove = remove(from)
      return () => {
        undoRemove()
        undoCreate()
      }
    },

    stage,
    unstage: (paths: readonly string[]) => {
      for (const path of paths) staged.delete(path)
      notify()
    },
    /** Back to what's staged, or to the last commit. */
    discard: (paths: readonly string[]): Undo => {
      const undos = paths.map((path) => write(path, getStaged(path)))
      return () => {
        for (const undo of undos.reverse()) undo()
      }
    },
    /** Takes what's staged, or everything when nothing is. */
    commit: () => {
      const before = { head, ahead }
      const isStaged = snapshot.files.some((file) => file.staged)
      if (!isStaged) {
        stage(
          snapshot.files.flatMap(({ path, unstaged }) =>
            unstaged ? [path] : []
          )
        )
      }
      const files = [...staged].filter(([path, text]) => text !== getHead(path))
      const next = new Map(head)
      for (const [path, text] of files) {
        if (text === null) next.delete(path)
        else next.set(path, text)
      }
      head = next
      staged = new Map()
      ahead += 1
      notify()
      return {
        files: files.map(([path, text]) => ({ path, text })),
        /** False when it's too late: another came after, or it was pushed. */
        undo: () => {
          if (head !== next || ahead === 0) return false
          head = before.head
          // What it took stays staged, as git's soft reset leaves it.
          staged = new Map([...files, ...staged])
          ahead = before.ahead
          notify()
          return true
        },
      }
    },
    push: () => {
      ahead = 0
      notify()
    },
  }
}

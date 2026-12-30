"use client"

import * as React from "react"

import { useIdeTabs } from "@/registry/bases/__base__/blocks/ide-01/hooks/use-ide-tabs"
import {
  commitFiles,
  findProblems,
  loadProject,
  pushCommits,
  runTests as sendTests,
  saveFile,
  undoCommit,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-api"
import {
  getTestLines,
  type IdeEntry,
  type IdeLine,
  runCommand,
  TEST_COMMAND,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-commands"
import { FIRST_FILES } from "@/registry/bases/__base__/blocks/ide-01/lib/ide-data"
import {
  formatCount,
  getName,
  getReplacement,
  type IdeFileMatches,
  type IdeProblem,
  type IdeQuery,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-model"
import type {
  createIdeProject,
  IdeProject,
  IdeSnapshot,
} from "@/registry/bases/__base__/blocks/ide-01/lib/ide-project"
import type { CodeEditorActions } from "@/registry/bases/__base__/hooks/use-code-editor-root"
import type { CodeDocument } from "@/registry/bases/__base__/lib/code-document"
import type { CodeCaret } from "@/registry/bases/__base__/lib/code-editor-model"
import type { CodeEditorViewState } from "@/registry/bases/__base__/lib/code-editor-types"
import type { TestSuite } from "@/registry/bases/__base__/lib/test-results-model"

/** The columns beside the code, and on a phone the tabs under it. */
export type IdeSide = "files" | "search" | "changes"
export type IdeBottom = "problems" | "tests" | "terminal"

export type IdeTestRun = {
  status: "idle" | "running" | "complete"
  suites: readonly TestSuite[]
  duration: number
}

type MaybePromise<T> = T | Promise<T>

type Notify = (
  message: string,
  action?: { label: string; onSelect: () => void }
) => void

/** How long typing has to pause before the code is checked again. */
const CHECK_DELAY = 250

const NO_FILES: IdeSnapshot = { files: [], ahead: 0 }
const NO_QUERY: IdeQuery = {
  text: "",
  isCaseSensitive: false,
  isWholeWord: false,
  isRegex: false,
}
const subscribeNever = () => () => {}

/** A value that only what reads it draws again for: the caret, at every key. */
function createValue<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next: T) => {
      value = next
      for (const listener of listeners) listener()
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}

/**
 * The project, what's open in it, and everything the app can do to it. The
 * lists and editors only read this; lib/ide-api.ts is what it talks to.
 */
export function useIde({
  notify,
  loadEngine = () =>
    import("@/registry/bases/__base__/blocks/ide-01/lib/ide-project"),
}: {
  notify: Notify
  /** What's behind the documents. It comes with the project, not the page. */
  loadEngine?: () => MaybePromise<{
    createIdeProject: typeof createIdeProject
  }>
}) {
  const [status, setStatus] = React.useState<"loading" | "ready" | "error">(
    "loading"
  )
  const [project, setProject] = React.useState<IdeProject | null>(null)
  const { files, ahead } = React.useSyncExternalStore(
    project?.subscribe ?? subscribeNever,
    project?.getSnapshot ?? (() => NO_FILES),
    () => NO_FILES
  )
  const tabs = useIdeTabs(FIRST_FILES)
  const [problems, setProblems] = React.useState<readonly IdeProblem[]>([])
  const [tests, setTests] = React.useState<IdeTestRun>({
    status: "idle",
    suites: [],
    duration: 0,
  })
  const [entries, setEntries] = React.useState<readonly IdeEntry[]>([])
  const [bottom, setBottom] = React.useState<{
    isOpen: boolean
    view: IdeBottom
  }>({ isOpen: true, view: "problems" })
  const [side, setSide] = React.useState<IdeSide | "run">("files")
  const [isReading, setReading] = React.useState(false)
  const [message, setMessage] = React.useState("")
  const [isPushing, setPushing] = React.useState(false)
  const [query, setQuery] = React.useState(NO_QUERY)
  const [settings, setSettings] = React.useState({
    isWrapped: false,
    hasMinimap: true,
  })
  const [caret] = React.useState(() => createValue<CodeCaret | null>(null))
  const editors = React.useRef(new Map<number, CodeEditorActions>())
  /** Where someone was in each file, for when its changes were looked at. */
  const viewStates = React.useRef(
    new WeakMap<CodeDocument, CodeEditorViewState>()
  )
  const nextEntry = React.useRef(1)

  const load = React.useEffectEvent(() =>
    Promise.all([loadEngine(), loadProject()])
  )
  React.useEffect(() => {
    if (status !== "loading") return
    let isOn = true
    load()
      .then(([{ createIdeProject }, data]) => {
        if (!isOn) return
        setProject(createIdeProject(data))
        setStatus("ready")
      })
      .catch(() => {
        if (isOn) setStatus("error")
      })
    return () => {
      isOn = false
    }
  }, [status])

  const { keepPreviews } = tabs
  React.useEffect(() => {
    if (!project) return
    let timer: ReturnType<typeof setTimeout>
    let turn = 0
    const check = async () => {
      const mine = ++turn
      const found = await findProblems(project.getTexts())
      if (mine === turn) setProblems(found)
    }
    void check()
    const stop = project.subscribe(() => {
      keepPreviews(project.getSnapshot().files)
      clearTimeout(timer)
      timer = setTimeout(() => void check(), CHECK_DELAY)
    })
    return () => {
      turn = -1
      clearTimeout(timer)
      stop()
    }
  }, [project, keepPreviews])

  // MARK: Files

  /** Puts files on disk as they are, or takes them off it. */
  const persist = async (paths: readonly string[]) => {
    const failed: string[] = []
    await Promise.all(
      paths.map(async (path) => {
        const document = project?.getDocument(path)
        const text = document?.text ?? null
        try {
          await saveFile(path, text)
          // Typed in meanwhile, it still differs from what was saved.
          if (document?.text === text) document?.markSaved()
        } catch {
          failed.push(path)
        }
      })
    )
    const [first] = failed
    if (!first) return
    notify(
      failed.length === 1
        ? `${getName(first)} didn’t save.`
        : `${formatCount(failed.length, "file")} didn’t save.`,
      { label: "Try again", onSelect: () => void persist(failed) }
    )
  }

  const save = (paths: readonly string[]) =>
    persist(paths.filter((path) => project?.getDocument(path)?.isDirty))
  const saveAll = () => save(files.map(({ path }) => path))

  /** What changed in a file moves with it: staged, its tab shows that. */
  const settleTabs = () => {
    const now = project?.getSnapshot().files ?? []
    tabs.mapTabs((tab) => {
      const file = now.find(({ path }) => path === tab.path)
      if (!file) return null
      if (tab.view === "file") return file.exists ? tab : null
      if (file[tab.view]) return tab
      const other = tab.view === "staged" ? "unstaged" : "staged"
      return file[other] ? { ...tab, view: other } : null
    })
  }

  const show: typeof tabs.show = (tab, options) => {
    tabs.show(tab, options)
    setReading(true)
  }
  const openFile = (path: string, options?: Parameters<typeof show>[1]) =>
    show({ path, view: "file" }, options)

  // MARK: Changes

  const commit = (text: string) => {
    if (!project) return 0
    const { files: taken, undo } = project.commit()
    const paths = taken.map(({ path }) => path)
    const takeBack = () => {
      const isBack = undo()
      if (isBack) setMessage(text)
      return isBack
    }
    setMessage("")
    settleTabs()
    void save(paths)
    commitFiles(text, taken).catch(() => {
      takeBack()
      notify("That didn’t commit. Your changes are still here.")
    })
    notify(`Committed ${formatCount(taken.length, "file")}`, {
      label: "Undo",
      onSelect: () => {
        if (takeBack()) void undoCommit()
        else notify("That commit is on the server already.")
      },
    })
    return taken.length
  }

  const push = async () => {
    if (!project || isPushing) return
    setPushing(true)
    try {
      await pushCommits()
      notify(`Pushed ${formatCount(ahead, "commit")}`)
      project.push()
    } catch {
      notify("That didn’t push. Your commits are still here.", {
        label: "Try again",
        onSelect: () => void push(),
      })
    } finally {
      setPushing(false)
    }
  }

  // MARK: Running

  const runTests = async () => {
    if (!project) return []
    setTests((current) => ({ ...current, status: "running" }))
    void saveAll()
    try {
      const suites = await sendTests(project.getTexts())
      const duration = suites
        .flatMap((suite) => suite.tests)
        .reduce((sum, test) => sum + (test.duration ?? 0), 12)
      setTests({ status: "complete", suites, duration })
      return getTestLines(suites, duration)
    } catch {
      setTests({ status: "idle", suites: [], duration: 0 })
      notify("The tests didn’t start.")
      return []
    }
  }

  /** A line typed in the terminal. */
  const runLine = async (command: string) => {
    if (!project) return
    if (command.trim() === "clear") return setEntries([])
    const id = nextEntry.current++
    const answer = (lines: readonly IdeLine[]) =>
      setEntries((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, lines } : entry))
      )
    setEntries((current) => [...current, { id, command }])
    if (command.trim() === TEST_COMMAND) return answer(await runTests())
    answer(runCommand(command, project, { commit, push: () => void push() }))
    settleTabs()
  }

  const showBottom = (view: IdeBottom) => {
    setBottom({ isOpen: true, view })
    setSide("run")
    setReading(false)
  }

  return {
    status,
    reload: () => setStatus("loading"),
    project,
    files,
    ahead,
    changes: files.filter(({ staged, unstaged }) => staged || unstaged),
    problems,

    /** A phone's tab, and whether a file covers it. */
    side,
    setSide: (next: IdeSide | "run") => {
      setSide(next)
      setReading(false)
    },
    isReading,
    stopReading: () => setReading(false),

    tabs,
    show,
    openFile,
    closeTabs: (index: number, ids: readonly string[]) => {
      tabs.close(index, ids)
      const [unsaved] = ids.flatMap((id) => {
        const file = files.find(
          ({ path, isDirty }) => isDirty && id === `file:${path}`
        )
        return file ? [file] : []
      })
      if (!unsaved) return
      // Nothing is lost: the file keeps its edits while the app is open.
      notify(`${getName(unsaved.path)} isn’t saved.`, {
        label: "Save",
        onSelect: () => void save([unsaved.path]),
      })
    },
    save,
    saveAll,
    createFile: (path: string) => {
      project?.create(path)
      openFile(path)
      void persist([path])
    },
    renameFile: (from: string, to: string) => {
      project?.rename(from, to)
      tabs.mapTabs((tab) => (tab.path === from ? { ...tab, path: to } : tab))
      settleTabs()
      void persist([from, to])
    },
    removeFile: (path: string) => {
      const undo = project?.remove(path)
      settleTabs()
      void persist([path])
      notify(`Deleted ${getName(path)}`, {
        label: "Undo",
        onSelect: () => {
          undo?.()
          void persist([path])
        },
      })
    },

    stage: (paths: readonly string[]) => {
      project?.stage(paths)
      settleTabs()
      void save(paths)
    },
    unstage: (paths: readonly string[]) => {
      project?.unstage(paths)
      settleTabs()
    },
    discard: (paths: readonly string[]) => {
      const undo = project?.discard(paths)
      settleTabs()
      void persist(paths)
      const [first] = paths
      notify(
        paths.length === 1 && first
          ? `Discarded what changed in ${getName(first)}`
          : `Discarded ${formatCount(paths.length, "change")}`,
        {
          label: "Undo",
          onSelect: () => {
            undo?.()
            void persist(paths)
          },
        }
      )
    },
    message,
    setMessage,
    commit,
    push,
    isPushing,

    query,
    setQuery,
    /** The matches given, as one undo step a file. */
    replace: (found: readonly IdeFileMatches[], replacement: string) => {
      let count = 0
      const undos = found.map(({ path, matches }) => {
        const lines = project?.getText(path)?.split(/\r?\n/)
        // One that was typed over since it was found isn't one anymore.
        const left = matches.filter(
          ({ line, text }) => lines?.[line - 1] === text
        )
        count += left.length
        return project?.edit(
          path,
          left.map((match) => ({
            ...match,
            insert: getReplacement(match, query, replacement),
          }))
        )
      })
      if (count === 0) return
      notify(`Replaced ${count} in ${formatCount(found.length, "file")}`, {
        label: "Undo",
        onSelect: () => {
          for (const undo of undos) undo?.()
        },
      })
    },
    /** Checks again first: the text may have moved since it was found. */
    fix: async ({ path, message, fix }: IdeProblem) => {
      if (!project || !fix) return
      const now = await findProblems(project.getTexts())
      const same = now.find(
        (problem) => problem.path === path && problem.message === message
      )
      if (same?.fix) project.edit(path, same.fix.edits)
    },

    tests,
    runTests: () => {
      showBottom("tests")
      void runTests()
    },
    entries,
    runLine,
    bottom,
    showBottom,
    hideBottom: () => setBottom((current) => ({ ...current, isOpen: false })),

    settings,
    setSettings,
    caret,
    editors,
    viewStates,
    /** One of the editor's own commands, in the file people are working in. */
    runInEditor: (command: Parameters<CodeEditorActions["run"]>[0]) =>
      editors.current.get(tabs.focused)?.run(command),
  }
}

export type IdeState = ReturnType<typeof useIde>

export const IdeContext = React.createContext<IdeState | null>(null)

export function useIdeContext() {
  const ide = React.useContext(IdeContext)
  if (!ide) throw new Error("This part goes inside IdeContext.")
  return ide
}

/** Rises with every key: for the few parts that follow the text itself. */
export function useIdeVersion() {
  const { project } = useIdeContext()
  return React.useSyncExternalStore(
    project?.subscribe ?? subscribeNever,
    project?.getVersion ?? (() => 0),
    () => 0
  )
}

/** What the files say now, drawn again a moment after they change. */
export function useIdeTexts() {
  const { project } = useIdeContext()
  const version = React.useDeferredValue(useIdeVersion())
  // The version stands for the texts, which the project holds.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return React.useMemo(() => project?.getTexts() ?? [], [project, version])
}

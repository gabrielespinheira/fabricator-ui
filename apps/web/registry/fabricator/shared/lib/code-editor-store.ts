"use client"

// What every part of a Code Editor reads, on the web and on React Native: the
// open document, where the caret is and what draws the code, once it's there.
// Parts say which keys they answer, so ⌘F opens a find bar when there is one
// and stays the browser's otherwise.

import * as React from "react"

import type { CodeDocument } from "./code-document"
import type {
  CodeCaret,
  CodeLineEnding,
  ResolvedCodeEditorSettings,
} from "./code-editor-model"
import type { CodeEditorHost, CodeProblem } from "./code-editor-types"
import {
  createTrackedStore,
  type TrackedStore,
  useTracked,
} from "./tracked-store"

// MARK: What loads later

/**
 * A file that loads when a part of the editor first needs it, and is there at
 * once for the next one.
 */
function createLoader<Module>(load: () => Promise<Module>) {
  let loaded: Module | null = null
  const listeners = new Set<() => void>()
  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }
  const preload = async () => {
    if (loaded) return
    loaded = await load()
    for (const listener of listeners) listener()
  }
  /** The module once it's there, whoever asked for it. Asks while `isNeeded`. */
  const useModule = (isNeeded = true) => {
    const found = React.useSyncExternalStore(
      subscribe,
      () => loaded,
      // What the server sent was drawn without it.
      () => null
    )
    React.useLayoutEffect(() => {
      if (isNeeded && !found) void preload()
    }, [isNeeded, found])
    return found
  }
  return { preload, useModule }
}

// MARK: What the parts share

/** `Engine` is what draws the code: CodeMirror here, a page on React Native. */
type CodeEditorState<Engine> = {
  /** What draws the code. Null on the server and until it has loaded. */
  engine: Engine | null
  /** The open file. Null until the engine has loaded, unless the app gave one. */
  document: CodeDocument | null
  filename: string | undefined
  /** As a person writes it: "TypeScript". */
  languageLabel: string
  /** Reads the file in another language, by name, until the app gives it one. */
  setLanguage: (name: string) => void
  caret: CodeCaret
  isFocused: boolean
  isReadOnly: boolean
  isDisabled: boolean
  lineCount: number
  lineEnding: CodeLineEnding
  /** What Tab writes: spaces or a tab. */
  indent: string
  settings: ResolvedCodeEditorSettings
  /** What a checker found, where it is now: from `diagnostics` or an extension. */
  problems: readonly CodeProblem[]
}

type CodeEditorAnswers = Partial<Omit<CodeEditorHost, "answers">>

type CodeEditorStore<Engine> = {
  store: TrackedStore<CodeEditorState<Engine>>
  set: (changes: Partial<CodeEditorState<Engine>>) => void
  /** Answers keys and commands until what it returns is called. The last one asked first. */
  answer: (host: CodeEditorAnswers) => () => void
  host: CodeEditorHost
}

function createCodeEditorStore<Engine>(
  initial: CodeEditorState<Engine>
): CodeEditorStore<Engine> {
  const store = createTrackedStore(initial)
  const hosts: CodeEditorAnswers[] = []
  const ask =
    <Name extends keyof CodeEditorAnswers>(name: Name) =>
    (...given: Parameters<CodeEditorHost[Name]>) =>
      hosts.some((host) => {
        const run = host[name] as
          ((...given: Parameters<CodeEditorHost[Name]>) => boolean) | undefined
        return run?.(...given) ?? false
      })
  return {
    store,
    set: (changes) => {
      const current = store.get()
      const keys = Object.keys(changes) as (keyof typeof changes)[]
      if (keys.every((key) => Object.is(current[key], changes[key]))) return
      store.set({ ...current, ...changes })
    },
    answer: (host) => {
      hosts.unshift(host)
      return () => {
        const at = hosts.indexOf(host)
        if (at !== -1) hosts.splice(at, 1)
      }
    },
    host: {
      undo: ask("undo"),
      redo: ask("redo"),
      undoSelection: ask("undoSelection"),
      save: ask("save"),
      openFind: ask("openFind"),
      goToLine: ask("goToLine"),
      openCommands: ask("openCommands"),
      ask: ask("ask"),
      toggleWordWrap: ask("toggleWordWrap"),
      stepChange: ask("stepChange"),
      answers: (name) => hosts.some((host) => name in host),
    },
  }
}

/** Answers with a part's latest functions, for as long as it's there. */
function useAnswer(
  answer: CodeEditorStore<unknown>["answer"],
  host: CodeEditorAnswers
) {
  const latest = React.useRef(host)
  const names = Object.keys(host).join(" ")
  React.useLayoutEffect(() => {
    latest.current = host
  })
  React.useEffect(
    () =>
      answer(
        Object.fromEntries(
          (Object.keys(latest.current) as (keyof CodeEditorAnswers)[]).map(
            (name) => [
              name,
              (...given: never[]) =>
                (
                  latest.current[name] as
                    ((...given: never[]) => boolean) | undefined
                )?.(...given) ?? false,
            ]
          )
        )
      ),
    // Which keys it answers can change; what they do is read when pressed.
    [answer, names]
  )
}

/** The context of a platform's editor, and the hooks its parts read it with. */
function createCodeEditorContext<Engine>() {
  const CodeEditorContext = React.createContext<CodeEditorStore<Engine> | null>(
    null
  )
  function useCodeEditorStore() {
    const context = React.use(CodeEditorContext)
    if (!context) {
      throw new Error("CodeEditor parts must be used within <CodeEditor>.")
    }
    return context
  }
  return {
    CodeEditorContext,
    useCodeEditorStore,
    /**
     * The nearest editor's state, for a part of your own: `caret`,
     * `document`, `languageLabel`. A component that calls it renders again
     * only when a field it has read changes.
     */
    useCodeEditor: () => useTracked(useCodeEditorStore().store),
    /** Answers keys while the part is there, always with its latest functions. */
    useCodeEditorAnswer: (host: CodeEditorAnswers) =>
      useAnswer(useCodeEditorStore().answer, host),
  }
}

export { createCodeEditorContext, createCodeEditorStore, createLoader }
export type { CodeEditorAnswers, CodeEditorState, CodeEditorStore }

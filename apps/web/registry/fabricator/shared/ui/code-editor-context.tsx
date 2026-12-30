"use client"

// What the parts of a Code Editor share on the web, and what the code on the
// page is built from.

import * as React from "react"
import type { Extension } from "@codemirror/state"

import type { CodeDocument } from "@/registry/bases/__base__/lib/code-document"
import type * as EngineModule from "@/registry/bases/__base__/lib/code-editor-engine"
import type { CodeEditorEngine } from "@/registry/bases/__base__/lib/code-editor-engine"
import type { CodeHighlighter } from "@/registry/bases/__base__/lib/code-editor-highlight"
import type { ResolvedCodeEditorSettings } from "@/registry/bases/__base__/lib/code-editor-model"
import {
  createCodeEditorContext,
  createLoader,
} from "@/registry/bases/__base__/lib/code-editor-store"

const {
  CodeEditorContext,
  useCodeEditor,
  useCodeEditorAnswer,
  useCodeEditorStore,
} = createCodeEditorContext<CodeEditorEngine>()

type CodeEditorEngineModule = typeof EngineModule

const engineLoader = createLoader(
  () => import("@/registry/bases/__base__/lib/code-editor-engine")
)

// MARK: Taking turns

/** Engines that wait for the one before them to be drawn. */
const turns: (() => void)[] = []
let isTaken = false

function takeNextTurn() {
  const run = turns.shift()
  isTaken = run !== undefined
  if (!run) return
  setTimeout(takeNextTurn)
  run()
}

/**
 * Runs what makes an engine: at once when nothing else does, or in a task of
 * its own after the others, so ten editors that come into sight together never
 * hold the page for longer than one. Returns what takes it back, or null when
 * it has run.
 */
function takeTurn(run: () => void) {
  if (!isTaken) {
    isTaken = true
    setTimeout(takeNextTurn)
    run()
    return null
  }
  turns.push(run)
  return () => {
    const at = turns.indexOf(run)
    if (at !== -1) turns.splice(at, 1)
  }
}

// MARK: What the root was given

/** What the code is built from. */
type CodeEditorOptions = {
  /** Null until the engine has loaded and the editor has started. */
  engineModule: CodeEditorEngineModule | null
  /** The engine has loaded, for this editor or another. */
  isEngineLoaded: boolean
  /** The code is on screen or about to be, or something asked for the engine. */
  isStarted: boolean
  start: () => void
  document: CodeDocument | null
  /** What the document will hold, until there is one. */
  text: string
  /** The lines in `text`. */
  lineCount: number
  filename: string | undefined
  language: string | null
  original: string | undefined
  settings: ResolvedCodeEditorSettings
  highlighter: CodeHighlighter | undefined
  extensions: Extension | undefined
  isReadOnly: boolean
  isDisabled: boolean
}

const CodeEditorOptionsContext = React.createContext<CodeEditorOptions | null>(
  null
)

function useCodeEditorOptions() {
  const options = React.use(CodeEditorOptionsContext)
  if (!options) {
    throw new Error("The code must be used within <CodeEditor>.")
  }
  return options
}

export {
  CodeEditorContext,
  CodeEditorOptionsContext,
  engineLoader,
  takeTurn,
  useCodeEditor,
  useCodeEditorAnswer,
  useCodeEditorOptions,
  useCodeEditorStore,
}
export type { CodeEditorOptions }

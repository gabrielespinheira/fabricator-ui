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

// MARK: What the root was given

/** What the code is built from. */
type CodeEditorOptions = {
  engineModule: CodeEditorEngineModule | null
  document: CodeDocument | null
  /** What the document will hold, until there is one. */
  text: string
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
  useCodeEditor,
  useCodeEditorAnswer,
  useCodeEditorOptions,
  useCodeEditorStore,
}
export type { CodeEditorOptions }

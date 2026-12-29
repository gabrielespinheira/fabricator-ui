"use client"

import * as React from "react"
import type { Extension } from "@codemirror/state"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import {
  type CodeEditorActions,
  useCodeEditorActions,
  useCodeEditorRoot,
} from "@/registry/bases/__base__/hooks/use-code-editor-root"
import type { CodeDocument } from "@/registry/bases/__base__/lib/code-document"
import type { CodeEditorEngine } from "@/registry/bases/__base__/lib/code-editor-engine"
import type { CodeHighlighter } from "@/registry/bases/__base__/lib/code-editor-highlight"
import {
  type CodeCaret,
  type CodeEditorSettings,
} from "@/registry/bases/__base__/lib/code-editor-model"
import type { CodeEditorStore } from "@/registry/bases/__base__/lib/code-editor-store"
import type {
  CodeDiagnostic,
  CodeEditorMenuCommand,
  CodeEditorViewState,
  CodeQuestion,
  CodeSuggestionRequest,
} from "@/registry/bases/__base__/lib/code-editor-types"
import { useTrackedSelector } from "@/registry/bases/__base__/lib/tracked-store"
import {
  CodeEditorAsk,
  CodeEditorProposal,
  CodeEditorSuggestions,
} from "@/registry/bases/__base__/ui/code-editor-agent"
import {
  CodeEditorContext,
  type CodeEditorOptions,
  CodeEditorOptionsContext,
  engineLoader,
  useCodeEditor,
  useCodeEditorAnswer,
} from "@/registry/bases/__base__/ui/code-editor-context"
import { CodeEditorDiff } from "@/registry/bases/__base__/ui/code-editor-diff"
import { CodeEditorFind } from "@/registry/bases/__base__/ui/code-editor-find"
import {
  CodeEditorConflicts,
  CodeEditorMark,
  CodeEditorWidget,
} from "@/registry/bases/__base__/ui/code-editor-marks"
import { CodeEditorMinimap } from "@/registry/bases/__base__/ui/code-editor-minimap"
import {
  CodeEditorProblemCount,
  CodeEditorProblems,
} from "@/registry/bases/__base__/ui/code-editor-problems"
import {
  type CodeEditorContentProps,
  CodeEditorSurface,
} from "@/registry/bases/__base__/ui/code-editor-surface"

// A code editor with an editor's engine inside (CodeMirror): several carets,
// folding, find and replace, and files of any length. The engine loads when
// an editor mounts and this file imports none of it, so a page without one
// pays nothing. Until it's there, and on the server, the first lines are
// drawn at the same metrics in the same colours, so nothing moves.
//
// The text lives in a document (lib/code-document) outside React, so typing
// renders only the parts that show what changed.

/** Loads the engine ahead of time, for an app that is about to open a file. */
const preloadCodeEditor = engineLoader.preload

// MARK: Root

type CodeEditorProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange"
> & {
  /**
   * The open file, from `createCodeDocument`. It keeps its text and undo
   * while no editor shows it, and several can show it at once.
   */
  document?: CodeDocument
  /** The code, when the editor is controlled. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** A language name or alias (`tsx`, `sh`). Read from `filename` when left out. */
  language?: string
  filename?: string
  /** The saved code: lines that differ from it are marked in the gutter. */
  original?: string
  /** What a compiler or a linter found: underlined, and listed by CodeEditorProblems. */
  diagnostics?: readonly CodeDiagnostic[]
  /** Spaces for one step in, and a tab's width. A file's own indent wins. */
  tabSize?: number
  /** How the code is shown and typed, each key with its VS Code meaning. */
  settings?: CodeEditorSettings
  /** Colours languages the built-in grammars don't, or all of them. Keep it out of render. */
  highlighter?: CodeHighlighter
  /** CodeMirror extensions, for Vim keys or live collaboration. Keep them out of render. */
  extensions?: Extension
  readOnly?: boolean
  disabled?: boolean
  /** ⌘S. Without it, the shortcut stays the browser's. */
  onSave?: (value: string) => void
  onCaretChange?: (caret: CodeCaret) => void
  actionsRef?: React.Ref<CodeEditorActions>
}

/** Hands the engine what was found, and the parts what it is now. */
function useProblems(
  { store, set }: CodeEditorStore<CodeEditorEngine>,
  diagnostics: readonly CodeDiagnostic[] | undefined
) {
  const engine = useTrackedSelector(store, (state) => state.engine)
  const latest = React.useRef(diagnostics)
  React.useLayoutEffect(() => {
    latest.current = diagnostics
  })
  React.useLayoutEffect(() => {
    if (!engine) return
    const stop = engine.watchProblems((problems) => set({ problems }))
    return () => {
      stop()
      set({ problems: [] })
    }
  }, [engine, set])

  // By value: the same findings in a new array would go back to where they
  // were before the text moved them.
  const key = JSON.stringify(diagnostics)
  React.useLayoutEffect(() => {
    if (!engine || key === undefined) return
    const given = (latest.current ?? []).map((diagnostic, index) => ({
      ...diagnostic,
      actions: diagnostic.actions?.map(({ label }, at) => ({
        label,
        run: () => latest.current?.[index]?.actions?.[at]?.run(),
      })),
    }))
    engine.setDiagnostics(given)
    return () => engine.setDiagnostics([])
  }, [engine, key])
}

function CodeEditor({
  document: givenDocument,
  value,
  defaultValue = "",
  onValueChange,
  language: languageProp,
  filename: filenameProp,
  original,
  diagnostics,
  tabSize = 2,
  settings: givenSettings,
  highlighter,
  extensions,
  readOnly = false,
  disabled = false,
  onSave,
  onCaretChange,
  actionsRef,
  className,
  children,
  ...props
}: CodeEditorProps) {
  const loaded = engineLoader.useModule()
  const { store, document, text, filename, language, settings } =
    useCodeEditorRoot<CodeEditorEngine>({
      createDocument: loaded?.createCodeDocument,
      document: givenDocument,
      value,
      defaultValue,
      onValueChange,
      language: languageProp,
      filename: filenameProp,
      tabSize,
      settings: givenSettings,
      readOnly,
      disabled,
      onSave,
      onCaretChange,
    })

  const options = React.useMemo<CodeEditorOptions>(
    () => ({
      engineModule: loaded,
      document,
      text,
      filename,
      language,
      original,
      settings,
      highlighter,
      extensions,
      isReadOnly: readOnly,
      isDisabled: disabled,
    }),
    [
      loaded,
      document,
      text,
      filename,
      language,
      original,
      settings,
      highlighter,
      extensions,
      readOnly,
      disabled,
    ]
  )

  useCodeEditorActions(store, actionsRef)
  useProblems(store, diagnostics)
  const isFocused = useTrackedSelector(store.store, (state) => state.isFocused)

  return (
    <CodeEditorContext value={store}>
      <CodeEditorOptionsContext value={options}>
        <div
          data-slot="code-editor"
          data-focused={isFocused || undefined}
          data-readonly={readOnly || undefined}
          data-disabled={disabled || undefined}
          className={cn(
            "cn-code-editor flex min-h-0 min-w-0 flex-col overflow-hidden",
            className
          )}
          {...props}
        >
          {children ?? <CodeEditorContent />}
        </div>
      </CodeEditorOptionsContext>
    </CodeEditorContext>
  )
}

// MARK: Content

/**
 * The code, with its line numbers. Tab and Shift+Tab indent; Escape and then
 * Tab leaves, so the keyboard is never trapped. Children (CodeEditorFind,
 * CodeEditorMinimap, marks) go over or beside the code.
 */
function CodeEditorContent(props: CodeEditorContentProps) {
  return <CodeEditorSurface {...props} />
}

// MARK: Commands

const CommandMenu = React.lazy(
  () => import("@/registry/bases/__base__/ui/code-editor-commands")
)

/**
 * Every command by name, with its key, on F1 and ⇧⌘P (Ctrl+Shift+P). `commands`
 * go first: the app's own.
 */
function CodeEditorCommands({
  commands,
}: {
  commands?: readonly CodeEditorMenuCommand[]
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [isNeeded, setIsNeeded] = React.useState(false)
  useCodeEditorAnswer({
    openCommands: () => {
      setIsNeeded(true)
      setIsOpen(true)
      return true
    },
  })
  if (!isNeeded) return null
  return (
    <React.Suspense fallback={null}>
      <CommandMenu commands={commands} open={isOpen} onOpenChange={setIsOpen} />
    </React.Suspense>
  )
}

// MARK: Status

const statusItemVariants = cva(
  "cn-code-editor-status-item shrink-0 tabular-nums",
  { variants: { isDetail: { true: "cn-code-editor-status-detail" } } }
)

function getCaretLabel({ line, column, selected, count }: CodeCaret) {
  if (count > 1) {
    return selected > 0
      ? `${count} selections (${selected} characters selected)`
      : `${count} selections`
  }
  const place = `Ln ${line}, Col ${column}`
  return selected > 0 ? `${place} (${selected} selected)` : place
}

/** The problems, where the caret is, the indent, the line endings and the language. Children go before them. */
function CodeEditorStatus({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { caret, indent, lineEnding, languageLabel } = useCodeEditor()
  return (
    <div
      data-slot="code-editor-status"
      className={cn("cn-code-editor-status flex items-center", className)}
      {...props}
    >
      <CodeEditorProblemCount />
      {children}
      <span className={cn(statusItemVariants(), "ms-auto")}>
        {getCaretLabel(caret)}
      </span>
      <span className={statusItemVariants({ isDetail: true })}>
        {indent === "\t" ? "Tabs" : `Spaces: ${indent.length}`}
      </span>
      <span className={statusItemVariants({ isDetail: true })}>
        {lineEnding === "\r\n" ? "CRLF" : "LF"}
      </span>
      <span className={statusItemVariants()}>{languageLabel}</span>
    </div>
  )
}

export {
  CodeEditor,
  CodeEditorAsk,
  CodeEditorCommands,
  CodeEditorConflicts,
  CodeEditorContent,
  CodeEditorDiff,
  CodeEditorFind,
  CodeEditorMark,
  CodeEditorMinimap,
  CodeEditorProblems,
  CodeEditorProposal,
  CodeEditorStatus,
  CodeEditorSuggestions,
  CodeEditorWidget,
  preloadCodeEditor,
  useCodeEditor,
}
export type {
  CodeCaret,
  CodeDiagnostic,
  CodeDocument,
  CodeEditorActions,
  CodeEditorMenuCommand,
  CodeEditorProps,
  CodeEditorSettings,
  CodeEditorViewState,
  CodeQuestion,
  CodeSuggestionRequest,
}

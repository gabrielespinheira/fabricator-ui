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
  useCodeEditorOptions,
} from "@/registry/bases/__base__/ui/code-editor-context"
import { CodeEditorDiff } from "@/registry/bases/__base__/ui/code-editor-diff"
import { CodeEditorFind } from "@/registry/bases/__base__/ui/code-editor-find"
import { CodeEditorLanguage } from "@/registry/bases/__base__/ui/code-editor-language"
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
// an editor is about to be seen and this file imports none of it, nor a
// highlighter, so a page that only might show code pays little. Until it's
// there, and on the server, the first lines are drawn at the same metrics
// without their colours, so nothing moves.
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
  /** A person picked another in CodeEditorLanguage. It shows with or without this. */
  onLanguageChange?: (language: string) => void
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
  /**
   * When the engine starts. `lazy` waits until the code is within a screen of
   * being seen, has focus or is asked for something through `actionsRef`; until
   * then its first lines are drawn. Default: `"lazy"`.
   */
  loading?: "lazy" | "eager"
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
  onLanguageChange,
  filename: filenameProp,
  original,
  diagnostics,
  tabSize = 2,
  settings: givenSettings,
  highlighter,
  extensions,
  loading = "lazy",
  readOnly = false,
  disabled = false,
  onSave,
  onCaretChange,
  actionsRef,
  className,
  children,
  ...props
}: CodeEditorProps) {
  const [isAsked, start] = React.useReducer(() => true, false)
  const isStarted = isAsked || loading === "eager"
  const engineModule = engineLoader.useModule(isStarted)
  const isEngineLoaded = engineModule !== null
  const loaded = isStarted ? engineModule : null
  const { store, document, text, lineCount, filename, language, settings } =
    useCodeEditorRoot<CodeEditorEngine>({
      createDocument: loaded?.createCodeDocument,
      document: givenDocument,
      value,
      defaultValue,
      onValueChange,
      language: languageProp,
      onLanguageChange,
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
      isEngineLoaded,
      isStarted,
      start,
      document,
      text,
      lineCount,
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
      isEngineLoaded,
      isStarted,
      document,
      text,
      lineCount,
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

  useCodeEditorActions(store, actionsRef, start)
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
 * marks) go over the code, and the `minimap` setting puts one beside it.
 */
function CodeEditorContent({ children, ...props }: CodeEditorContentProps) {
  const { settings } = useCodeEditorOptions()
  return (
    <CodeEditorSurface {...props}>
      {children}
      {settings.minimap ? <CodeEditorMinimap /> : null}
    </CodeEditorSurface>
  )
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

type CodeEditorStatusItem =
  "problems" | "caret" | "indent" | "lineEnding" | "language"

const DEFAULT_ITEMS: readonly CodeEditorStatusItem[] = ["language"]

/**
 * A row under the code: the language, to change it. `items` adds the problem
 * count, where the caret is, the indent and the line endings, in its order.
 * Children go at the start, after the count.
 */
function CodeEditorStatus({
  items = DEFAULT_ITEMS,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  /** What it shows. Default: `["language"]`. */
  items?: readonly CodeEditorStatusItem[]
}) {
  return (
    <div
      data-slot="code-editor-status"
      className={cn("cn-code-editor-status flex items-center", className)}
      {...props}
    >
      {items.includes("problems") ? <CodeEditorProblemCount /> : null}
      {children}
      <span className="cn-code-editor-status-items ms-auto flex min-w-0 items-center">
        {items.map((item) => (
          <CodeEditorStatusItem key={item} item={item} />
        ))}
      </span>
    </div>
  )
}

/** Each reads only its own field, so typing renders the caret's alone. */
function CodeEditorStatusItem({ item }: { item: CodeEditorStatusItem }) {
  switch (item) {
    case "caret":
      return <CaretLabel />
    case "indent":
      return <IndentLabel />
    case "lineEnding":
      return <LineEndingLabel />
    case "language":
      return <CodeEditorLanguage />
    case "problems":
      // On its own, at the start.
      return null
  }
}

function CaretLabel() {
  const { caret } = useCodeEditor()
  return <span className={statusItemVariants()}>{getCaretLabel(caret)}</span>
}

function IndentLabel() {
  const { indent } = useCodeEditor()
  return (
    <span className={statusItemVariants({ isDetail: true })}>
      {indent === "\t" ? "Tabs" : `Spaces: ${indent.length}`}
    </span>
  )
}

function LineEndingLabel() {
  const { lineEnding } = useCodeEditor()
  return (
    <span className={statusItemVariants({ isDetail: true })}>
      {lineEnding === "\r\n" ? "CRLF" : "LF"}
    </span>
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
  CodeEditorLanguage,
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
  CodeEditorStatusItem,
  CodeEditorViewState,
  CodeQuestion,
  CodeSuggestionRequest,
}

// What a Code Editor is told and tells, as plain data: the same on the web and
// on React Native, where it crosses to the page the code is drawn in. No
// engine here, so an app that only names these types loads none.

import type { CodeCaret, CodePosition } from "./code-editor-model"

// MARK: Commands

/** Everything the editor can do, by name. */
type CodeEditorCommand =
  | "undo"
  | "redo"
  | "save"
  | "find"
  | "replace"
  | "findNext"
  | "findPrevious"
  | "selectAllMatches"
  | "goToLine"
  | "commands"
  | "ask"
  | "selectAll"
  | "selectLine"
  | "expandSelection"
  | "shrinkSelection"
  | "selectNextOccurrence"
  | "moveToNextOccurrence"
  | "selectAllOccurrences"
  | "addCursorAbove"
  | "addCursorBelow"
  | "addCursorsToLineEnds"
  | "undoSelection"
  | "matchingBracket"
  | "moveLineUp"
  | "moveLineDown"
  | "copyLineUp"
  | "copyLineDown"
  | "deleteLine"
  | "keepChange"
  | "undoChange"
  | "insertLineBelow"
  | "insertLineAbove"
  | "joinLines"
  | "indent"
  | "outdent"
  | "reindent"
  | "toggleComment"
  | "addComment"
  | "removeComment"
  | "toggleBlockComment"
  | "trimTrailingWhitespace"
  | "transpose"
  | "sortAscending"
  | "sortDescending"
  | "upperCase"
  | "lowerCase"
  | "fold"
  | "unfold"
  | "toggleFold"
  | "foldAll"
  | "unfoldAll"
  | "suggest"
  | "toggleWordWrap"
  | "toggleTabFocus"
  | "nextProblem"
  | "previousProblem"
  | "nextChange"
  | "previousChange"
  | "revertChange"
  | "scrollLineUp"
  | "scrollLineDown"
  | "scrollPageUp"
  | "scrollPageDown"

/**
 * What a key opens or does outside the text. Each returns whether there was
 * something to answer it, so the key is the browser's when there wasn't.
 */
type CodeEditorHost = {
  undo: () => boolean
  redo: () => boolean
  undoSelection: () => boolean
  save: () => boolean
  openFind: (mode: "find" | "replace") => boolean
  goToLine: () => boolean
  openCommands: () => boolean
  ask: () => boolean
  toggleWordWrap: () => boolean
  stepChange: (direction: 1 | -1) => boolean
  /** Whether anything on the page would answer: the menu leaves out the rest. */
  answers: (name: keyof CodeEditorHost) => boolean
}

/** A command of the app's, for the command menu. */
type CodeEditorMenuCommand = {
  label: string
  /** Its key, one cap each: `["⌘", "P"]`. The app listens for it. */
  keys?: readonly string[]
  run: () => void
}

/** One of the editor's own, as its menu lists it. */
type CodeEditorCommandItem = {
  id: CodeEditorCommand
  label: string
  /** Its key on this keyboard, one cap each. */
  keys: readonly string[] | null
}

// MARK: Languages

/** A language to read a file in, as a menu lists it. */
type CodeLanguage = {
  /** What `language` takes: "typescript". */
  name: string
  /** As a person writes it: "TypeScript". */
  label: string
  /** What else finds it: aliases and file extensions. */
  keywords: readonly string[]
}

// MARK: Places

type CodeRevealOptions = {
  /** Selects up to `endColumn`, or puts the caret there. Default: true. */
  select?: boolean
  /** Default: `"center"` when it is out of sight. */
  align?: "nearest" | "start" | "center" | "end"
  /** Lights the line up for a moment. */
  flash?: boolean
  focus?: boolean
}

type CodeRevealTarget = CodePosition & { endLine?: number; endColumn?: number }

/** Where someone was in a file, to put them back there. Plain data. */
type CodeEditorViewState = {
  selection: unknown
  /** The line at the top, and how far its letters are scrolled past. */
  top: { line: number; offset: number }
  left: number
  folds: readonly (readonly [number, number])[]
}

type CodeSelection = {
  text: string
  /** By line and column, from 1. */
  from: CodePosition
  to: CodePosition
}

/** What was asked about: the selected code, or the caret's line. */
type CodeQuestion = CodeSelection & {
  filename: string | undefined
  /** As a person writes it: "TypeScript". */
  language: string
}

// MARK: On the code

type CodeTone = "neutral" | "info" | "success" | "warning" | "destructive"

/** Lines from 1, both included, or a stretch of text within them. */
type CodeRange =
  | { lines: number | readonly [number, number] }
  | { from: CodePosition; to: CodePosition }

type CodeWidgetPlace = "above" | "below" | "end"

type CodeDiffView = "split" | "unified"

type CodeProblemSeverity = "error" | "warning" | "info" | "hint"

type CodeDiagnostic = {
  from: CodePosition
  /** Where it ends. Left out, it's the word at `from`. */
  to?: CodePosition
  /** Default: `error`. */
  severity?: CodeProblemSeverity
  message: string
  /** Who says so, and which rule: `ts` and `2322`. */
  source?: string
  code?: string | number
  /** Buttons under the message, for a fix. */
  actions?: readonly { label: string; run: () => void }[]
}

/** One of them where it is now. */
type CodeProblem = {
  severity: CodeProblemSeverity
  message: string
  /** Who says so, with the rule: `ts(2322)`. */
  source: string | undefined
  from: CodePosition
  to: CodePosition
}

// MARK: Agents

type CodeProposalChoice = "keep" | "undo"

/** How many parts went each way. */
type CodeProposalResult = { kept: number; undone: number }

type CodeSuggestionRequest = {
  /** The file up to the caret, and after it. */
  before: string
  after: string
  position: CodePosition
  filename: string | undefined
  /** As a person writes it: "TypeScript". */
  language: string
  /** Aborted when the answer is no longer wanted. */
  signal: AbortSignal
}

type SuggestCode = (
  request: CodeSuggestionRequest
) => string | null | undefined | Promise<string | null | undefined>

export type {
  CodeCaret,
  CodeDiagnostic,
  CodeDiffView,
  CodeEditorCommand,
  CodeEditorCommandItem,
  CodeEditorHost,
  CodeEditorMenuCommand,
  CodeEditorViewState,
  CodeLanguage,
  CodePosition,
  CodeProblem,
  CodeProblemSeverity,
  CodeProposalChoice,
  CodeProposalResult,
  CodeQuestion,
  CodeRange,
  CodeRevealOptions,
  CodeRevealTarget,
  CodeSelection,
  CodeSuggestionRequest,
  CodeTone,
  CodeWidgetPlace,
  SuggestCode,
}

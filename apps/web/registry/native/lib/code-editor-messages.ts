// What a Code Editor and the page its code is drawn in say to each other, as
// JSON. The page is a package of its own (packages/code-editor-native), built
// from the website's Code Editor, so the two can be of different versions.

import type { CodeEditAuthor } from "@/registry/fabricator/shared/lib/code-document"
import type { ResolvedCodeEditorSettings } from "@/registry/fabricator/shared/lib/code-editor-model"
import type {
  CodeCaret,
  CodeDiagnostic,
  CodeDiffView,
  CodeEditorCommand,
  CodeEditorCommandItem,
  CodeEditorViewState,
  CodeLanguage,
  CodeProblem,
  CodeRevealOptions,
  CodeRevealTarget,
} from "@/registry/fabricator/shared/lib/code-editor-types"
import type { CodeLinkEdit } from "@/registry/native/lib/code-editor-link"

/** Rises when a message changes meaning, so a mismatch says so. */
const CODE_PAGE_PROTOCOL = 1

/** The app's theme, as the page wears it. */
type CodePageLook = {
  /** Every token the page's CSS reads, with its value here. */
  variables: Record<string, string>
  /** `data-motion`, or null for the default. */
  motion: string | null
  isDark: boolean
  isRtl: boolean
}

/** A diagnostic without its functions: a fix is asked for by its place. */
type CodePageDiagnostic = Omit<CodeDiagnostic, "actions"> & {
  actions?: readonly string[]
}

type CodePageOptions = {
  filename: string | null
  language: string | null
  original: string | null
  settings: ResolvedCodeEditorSettings
  isReadOnly: boolean
  isDisabled: boolean
  diagnostics: readonly CodePageDiagnostic[]
  /** Whether the app answers ⌘S. */
  canSave: boolean
  label: string | null
  placeholder: string | null
  showLineNumbers: boolean
  /** Null shows the file alone. */
  diff: { view: CodeDiffView; collapseUnchanged: boolean } | null
}

/** The parts the page draws itself, by name. */
type CodePagePartName =
  "ask" | "conflicts" | "find" | "mark" | "minimap" | "proposal" | "suggestions"

type CodePagePart = {
  id: string
  name: CodePagePartName
  /** What it was given, functions aside. */
  props: Record<string, unknown>
  /** The names of the functions it was given. */
  calls: readonly string[]
}

/** To the page. `file` counts the files it has been given. */
type CodePageMessage =
  | ({ type: "look" } & CodePageLook)
  | {
      type: "open"
      file: number
      text: string
      options: CodePageOptions
      parts: readonly CodePagePart[]
      viewState: CodeEditorViewState | null
    }
  /** Only what changed. */
  | { type: "options"; options: Partial<CodePageOptions> }
  | { type: "parts"; parts: readonly CodePagePart[] }
  | {
      type: "edit"
      file: number
      edit: CodeLinkEdit | null
      author: CodeEditAuthor | null
      /** Where the caret goes, after an undo. */
      selection: unknown
    }
  | { type: "seen"; file: number; seen: number }
  | { type: "run"; command: CodeEditorCommand }
  /** Types text at the carets, as a key would. */
  | { type: "insert"; text: string }
  | { type: "reveal"; target: CodeRevealTarget; options: CodeRevealOptions }
  | { type: "viewState"; state: CodeEditorViewState }
  | { type: "focus" }
  | { type: "blur" }
  /** Points of the page's bottom that the keyboard and its bar cover. */
  | { type: "inset"; bottom: number }
  /** Asks where what is being typed in is. */
  | { type: "locate" }
  | { type: "answer"; call: number; value: unknown }

/** What the parts outside the page show. */
type CodePageState = {
  caret: CodeCaret
  isFocused: boolean
  languageLabel: string
  problems: readonly CodeProblem[]
  wordWrap: ResolvedCodeEditorSettings["wordWrap"]
}

/** From the page. */
type CodeEditorMessage =
  | { type: "ready"; protocol: number }
  /** Every language it can read a file in, once. */
  | { type: "languages"; languages: readonly CodeLanguage[] }
  | { type: "drawn"; file: number }
  | {
      type: "edit"
      file: number
      edit: CodeLinkEdit | null
      selection: unknown
      userEvent: string | null
      time: number
      /** Whether it starts an undo step of its own. */
      isolate: "before" | "after" | "full" | null
      addToHistory: boolean
    }
  | { type: "undo" | "redo" | "undoSelection"; file: number }
  | { type: "seen"; file: number; seen: number }
  | { type: "state"; file: number; state: Partial<CodePageState> }
  | { type: "viewState"; file: number; state: CodeEditorViewState }
  /** The end of the caret's line, or of the field in focus, from the page's top. */
  | { type: "located"; bottom: number | null }
  /** As tall as the code. */
  | { type: "height"; height: number }
  | { type: "save" }
  | { type: "commands"; commands: readonly CodeEditorCommandItem[] }
  /** A function of a part's. With `call`, the page waits for what it returns. */
  | {
      type: "call"
      part: string
      name: string
      given: unknown
      call: number | null
    }
  | { type: "abort"; call: number }
  | { type: "fix"; diagnostic: number; action: number }
  | { type: "error"; message: string }

export { CODE_PAGE_PROTOCOL }
export type {
  CodeEditorMessage,
  CodePageDiagnostic,
  CodePageLook,
  CodePageMessage,
  CodePageOptions,
  CodePagePart,
  CodePagePartName,
  CodePageState,
}

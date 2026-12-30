// The website's Code Editor on React Native. The code is drawn by the same
// editor, in a page of its own inside the app (packages/code-editor-native);
// the document, its undo and everything around the code are the app's. So a
// file edits the same on every platform, and a page the system takes away to
// save memory comes back where it was.

import * as React from "react"
import {
  CircleXIcon,
  InfoIcon,
  TriangleAlertIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, ScrollView, StyleSheet, View } from "react-native"
import { useResolveClassNames } from "uniwind"

import {
  type CodeEditorActions,
  useCodeEditorActions,
  useCodeEditorRoot,
} from "@/registry/fabricator/shared/hooks/use-code-editor-root"
import {
  type CodeDocument,
  createCodeDocument,
} from "@/registry/fabricator/shared/lib/code-document"
import type {
  CodeCaret,
  CodeEditorSettings,
} from "@/registry/fabricator/shared/lib/code-editor-model"
import type {
  CodeDiagnostic,
  CodeDiffView,
  CodeEditorMenuCommand,
  CodeEditorViewState,
  CodeProblemSeverity,
  CodeProposalResult,
  CodeQuestion,
  CodeRange,
  CodeSuggestionRequest,
  CodeTone,
  SuggestCode,
} from "@/registry/fabricator/shared/lib/code-editor-types"
import { useTrackedSelector } from "@/registry/fabricator/shared/lib/tracked-store"
import type { CodeEditorRemote } from "@/registry/native/lib/code-editor-page"
import { usePressScale } from "@/registry/native/lib/motion"
import { PressWash } from "@/registry/native/lib/press-wash"
import {
  type CodeEditorContentProps,
  CodeEditorSurface,
} from "@/registry/native/ui/code-editor-content"
import {
  CodeEditorContext,
  type CodeEditorOptions,
  CodeEditorOptionsContext,
  engineLoader,
  useCodeEditor,
  useCodeEditorAnswer,
  usePagePart,
} from "@/registry/native/ui/code-editor-context"
import {
  CodeEditorKey,
  CodeEditorKeyboardBar,
  CodeEditorKeys,
} from "@/registry/native/ui/code-editor-keyboard"
import { CodeEditorLanguage } from "@/registry/native/ui/code-editor-language"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/registry/native/ui/command"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

/** Loads the page ahead of time, for an app that is about to open a file. */
const preloadCodeEditor = engineLoader.preload

// MARK: Root

type CodeEditorProps = React.ComponentProps<typeof View> & {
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
  /**
   * Someone picked another in CodeEditorLanguage. The editor already shows it,
   * and keeps to it until `language` or `filename` changes.
   */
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
  readOnly?: boolean
  disabled?: boolean
  /** ⌘S on a hardware keyboard, and the menu's Save. */
  onSave?: (value: string) => void
  onCaretChange?: (caret: CodeCaret) => void
  actionsRef?: React.Ref<CodeEditorActions>
}

const fillVariants = cva("cn-code-editor-fill")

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
  readOnly = false,
  disabled = false,
  onSave,
  onCaretChange,
  actionsRef,
  className,
  style,
  children,
  ...props
}: CodeEditorProps) {
  const pageFile = engineLoader.useModule()
  const { store, document, text, filename, language, settings } =
    useCodeEditorRoot<CodeEditorRemote>({
      createDocument: createCodeDocument,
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
  useCodeEditorActions(store, actionsRef)
  const [barHeight, setBarHeight] = React.useState<number | null>(null)
  // The gutter is drawn over the code, in whatever the editor is filled with.
  const fill = StyleSheet.flatten([
    useResolveClassNames(cn(fillVariants(), className)),
    style,
  ])?.backgroundColor
  const surface = typeof fill === "string" ? fill : undefined
  const canSave = onSave !== undefined

  const options = React.useMemo<CodeEditorOptions>(
    () => ({
      pageFile,
      document,
      text,
      filename,
      language,
      original,
      settings,
      diagnostics,
      isReadOnly: readOnly,
      isDisabled: disabled,
      canSave,
      surface,
      barHeight,
      setBarHeight,
    }),
    [
      pageFile,
      document,
      text,
      filename,
      language,
      original,
      settings,
      diagnostics,
      readOnly,
      disabled,
      canSave,
      surface,
      barHeight,
    ]
  )
  const isFocused = useTrackedSelector(store.store, (state) => state.isFocused)

  return (
    <CodeEditorContext value={store}>
      <CodeEditorOptionsContext value={options}>
        <View
          data-slot="code-editor"
          data-focused={isFocused}
          data-readonly={readOnly}
          data-disabled={disabled}
          className={cn(
            "cn-code-editor min-h-0 min-w-0 flex-col overflow-hidden",
            className
          )}
          style={style}
          {...props}
        >
          {children ?? <CodeEditorContent />}
        </View>
      </CodeEditorOptionsContext>
    </CodeEditorContext>
  )
}

// MARK: Content

/**
 * The code, with its line numbers. It's as tall as its code up to a screen, or
 * the room it's given. Children (CodeEditorFind, CodeEditorMinimap, marks) go
 * over or beside the code.
 */
function CodeEditorContent(props: CodeEditorContentProps) {
  return <CodeEditorSurface {...props} />
}

type CodeEditorDiffProps = Omit<
  CodeEditorContentProps,
  "placeholder" | "ref"
> & {
  /** Split shows old beside new where the diff is 720pt wide or more. */
  view?: CodeDiffView
  /** Folds long runs that didn't change to one row each. */
  collapseUnchanged?: boolean
}

/**
 * The editor's `original` against the open file. Edits go to the file, so
 * `value` and `document` are the new side; `readOnly` makes it a review.
 */
function CodeEditorDiff({
  view = "split",
  collapseUnchanged = true,
  "aria-label": label = "Changes",
  ...props
}: CodeEditorDiffProps) {
  const diff = React.useMemo(
    () => ({ view, collapseUnchanged }),
    [view, collapseUnchanged]
  )
  return <CodeEditorSurface aria-label={label} diff={diff} {...props} />
}

// MARK: Parts on the page

type CodeEditorFindProps = { className?: string }

/** Find and replace, and Go to line. The keyboard bar and the menu open it, and ⌘F on a hardware keyboard. */
function CodeEditorFind(_props: CodeEditorFindProps) {
  usePagePart("find", {})
  return null
}

/** The whole file, small, beside the code: press or drag to go there. */
function CodeEditorMinimap() {
  usePagePart("minimap", {})
  return null
}

type CodeEditorMarkProps = CodeRange & {
  /** Default: `info`. */
  tone?: CodeTone
  /** Shown beside the scrollbar as well. Default: true. */
  isInOverview?: boolean
}

/**
 * Colours lines (`lines={[80, 84]}`), or words (`from` and `to`, by line and
 * column). Another place moves it; edits to the text take it along.
 */
function CodeEditorMark(props: CodeEditorMarkProps) {
  usePagePart("mark", props)
  return null
}

type CodeEditorConflictsProps = {
  /** What each side is called. Default: what Git wrote on the markers. */
  current?: string
  incoming?: string
  /** How many are left, when that changes. */
  onCountChange?: (count: number) => void
}

/**
 * Colours merge conflicts and puts "Use main", "Use feature" and "Keep both"
 * over each one. Taking a side is one undo step.
 */
function CodeEditorConflicts(props: CodeEditorConflictsProps) {
  usePagePart("conflicts", props)
  return null
}

type CodeEditorProposalProps = {
  /** The whole file as it would be. It can grow while it's being written. */
  text: string
  /** Who proposes it: "Claude". */
  author?: string
  /** It's still being written: the buttons wait, and lines not reached yet stay. */
  isStreaming?: boolean
  /** Every part has been kept or undone. */
  onSettle?: (result: CodeProposalResult) => void
}

/**
 * Another version of the open file, drawn inside it. Each part has Keep and
 * Undo; none of it is in the text until it's kept, as one undo step.
 */
function CodeEditorProposal(props: CodeEditorProposalProps) {
  usePagePart("proposal", props)
  return null
}

type CodeEditorSuggestionsProps = {
  /** What would be typed at the caret next, or nothing. Asked for as typing rests. */
  suggest: SuggestCode
  /** Milliseconds typing rests before it's asked for. Default: 300. */
  delay?: number
}

/**
 * Grey text at the caret, from any model: a tap or Tab takes it, and typing
 * what it says goes through it.
 */
function CodeEditorSuggestions(props: CodeEditorSuggestionsProps) {
  usePagePart("suggestions", props)
  return null
}

type CodeEditorAskProps = {
  onAsk: (question: CodeQuestion) => void
  /** What the button says. Default: "Ask". */
  label?: string
}

/**
 * A button under what's selected: the code, the file and its lines go to
 * `onAsk`, for a chat to take as a reference.
 */
function CodeEditorAsk(props: CodeEditorAskProps) {
  usePagePart("ask", props)
  return null
}

// MARK: Commands

/**
 * Every command by name. It opens with `run("commands")`, a CodeEditorKey, and
 * F1 or ⇧⌘P on a hardware keyboard. `commands` go first: the app's own.
 */
function CodeEditorCommands({
  commands = [],
}: {
  commands?: readonly CodeEditorMenuCommand[]
}) {
  const { engine } = useCodeEditor()
  const [isOpen, setIsOpen] = React.useState(false)
  useCodeEditorAnswer({
    openCommands: () => {
      setIsOpen(true)
      return true
    },
  })
  if (!engine) return null
  const pick = (run: () => void) => () => {
    setIsOpen(false)
    engine.focus()
    run()
  }
  return (
    <CommandDialog
      open={isOpen}
      onOpenChange={setIsOpen}
      title="Editor commands"
      description="Search for a command to run."
    >
      <CommandInput placeholder="Search commands" />
      <CommandList>
        <CommandEmpty>No commands found.</CommandEmpty>
        {commands.length > 0 ? (
          <CommandGroup>
            {commands.map(({ label, keys, run }) => (
              <CommandItem key={label} value={label} onSelect={pick(run)}>
                <Text className="min-w-0 flex-1" numberOfLines={1}>
                  {label}
                </Text>
                {keys ? <CommandShortcut keys={[...keys]} /> : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}
        <CommandGroup>
          {engine.getCommands().map(({ id, label, keys }) => (
            <CommandItem
              key={id}
              value={label}
              onSelect={pick(() => engine.run(id))}
            >
              <Text className="min-w-0 flex-1" numberOfLines={1}>
                {label}
              </Text>
              {keys ? <CommandShortcut keys={[...keys]} /> : null}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

// MARK: Problems

const severityVariants = cva("cn-code-editor-severity shrink-0", {
  variants: {
    severity: {
      error: "cn-code-editor-severity-error",
      warning: "cn-code-editor-severity-warning",
      info: "cn-code-editor-severity-info",
      hint: "cn-code-editor-severity-info",
    },
  },
})

const SEVERITIES: Record<
  CodeProblemSeverity,
  { label: string; Icon: typeof InfoIcon }
> = {
  error: { label: "Error", Icon: CircleXIcon },
  warning: { label: "Warning", Icon: TriangleAlertIcon },
  info: { label: "Note", Icon: InfoIcon },
  hint: { label: "Hint", Icon: InfoIcon },
}

/**
 * Every problem in the file, from the top: press one to go there. Put it under
 * the code, in CodeEditor.
 */
function CodeEditorProblems({
  className,
  empty = "No problems",
  ...props
}: Omit<React.ComponentProps<typeof ScrollView>, "children"> & {
  /** Shown while there are none. */
  empty?: React.ReactNode
}) {
  const { engine, problems } = useCodeEditor()
  return (
    <TextStyle className="cn-code-editor-problems-text">
      <ScrollView
        role="region"
        aria-label="Problems"
        data-slot="code-editor-problems"
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        className={cn("cn-code-editor-problems grow-0", className)}
        {...props}
      >
        {problems.length === 0 ? (
          <TextStyle className="cn-code-editor-problem-detail">
            <View className="cn-code-editor-problems-empty">
              {renderTextChildren(empty)}
            </View>
          </TextStyle>
        ) : (
          problems.map(({ severity, message, source, from, to }, index) => (
            <CodeEditorProblem
              // By order: two checkers can say the same about one word.
              key={index}
              accessibilityLabel={`${SEVERITIES[severity].label}, line ${from.line}, column ${from.column}: ${message}`}
              onPress={() => {
                engine?.reveal(
                  {
                    line: from.line,
                    column: from.column,
                    endLine: to.line,
                    endColumn: to.column,
                  },
                  { focus: true }
                )
              }}
            >
              <View className="cn-code-editor-problem-icon justify-center">
                <SeverityIcon severity={severity} />
              </View>
              <Text className="min-w-0 flex-1">
                {message}
                {source ? (
                  <Text className="cn-code-editor-problem-detail">
                    {" "}
                    {source}
                  </Text>
                ) : null}
              </Text>
              <Text tabular className="cn-code-editor-problem-detail shrink-0">
                Ln {from.line}, Col {from.column}
              </Text>
            </CodeEditorProblem>
          ))
        )}
      </ScrollView>
    </TextStyle>
  )
}

function SeverityIcon({ severity }: { severity: CodeProblemSeverity }) {
  const { Icon } = SEVERITIES[severity]
  return (
    <TextStyle className={severityVariants({ severity })}>
      <Icon size={14} />
    </TextStyle>
  )
}

function CodeEditorProblem({
  children,
  ...props
}: Omit<React.ComponentProps<typeof Pressable>, "children"> & {
  children: React.ReactNode
}) {
  const press = usePressScale()
  return (
    <Pressable
      role="button"
      data-slot="code-editor-problem"
      className="cn-code-editor-problem flex-row items-start overflow-hidden"
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      {...props}
    >
      <PressWash press={press} className="cn-code-editor-problem-wash" />
      {children}
    </Pressable>
  )
}

const COUNTED = [
  ["error", "error"],
  ["warning", "warning"],
] as const

/** How many errors and warnings there are. Pressing goes to the next one. */
function CodeEditorProblemCount() {
  const { engine, problems } = useCodeEditor()
  const counts = COUNTED.flatMap(([severity, name]) => {
    const count = problems.filter((found) => found.severity === severity).length
    const label = `${count} ${name}${count === 1 ? "" : "s"}`
    return count === 0 ? [] : [{ severity, count, label }]
  })
  if (!engine || counts.length === 0) return null
  return (
    <Pressable
      role="button"
      accessibilityLabel={`${counts.map(({ label }) => label).join(", ")}. Go to the next one.`}
      data-slot="code-editor-problem-count"
      hitSlop={12}
      className="cn-code-editor-problem-count shrink-0 flex-row items-center"
      onPress={() => {
        engine.focus()
        engine.run("nextProblem")
      }}
    >
      {counts.map(({ severity, count }) => (
        <View
          key={severity}
          className="cn-code-editor-problem-number flex-row items-center"
        >
          <SeverityIcon severity={severity} />
          <Text tabular>{count}</Text>
        </View>
      ))}
    </Pressable>
  )
}

// MARK: Status

function getCaretLabel({ line, column, selected, count }: CodeCaret) {
  if (count > 1) {
    return selected > 0
      ? `${count} selections (${selected} characters selected)`
      : `${count} selections`
  }
  const place = `Ln ${line}, Col ${column}`
  return selected > 0 ? `${place} (${selected} selected)` : place
}

/** A phone's bar has room for the place and the language. */
const DETAIL_MIN_WIDTH = 384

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
  onLayout,
  ...props
}: React.ComponentProps<typeof View> & {
  /** What it shows. Default: `["language"]`. */
  items?: readonly CodeEditorStatusItem[]
}) {
  const [hasRoom, setHasRoom] = React.useState(false)
  return (
    <TextStyle className="cn-code-editor-status-text">
      <View
        data-slot="code-editor-status"
        className={cn("cn-code-editor-status flex-row items-center", className)}
        onLayout={(event) => {
          onLayout?.(event)
          setHasRoom(event.nativeEvent.layout.width >= DETAIL_MIN_WIDTH)
        }}
        {...props}
      >
        {items.includes("problems") ? <CodeEditorProblemCount /> : null}
        {renderTextChildren(children)}
        <View className="cn-code-editor-status-items ms-auto shrink-0 flex-row items-center">
          {items.map((item) => (
            <CodeEditorStatusItem key={item} item={item} hasRoom={hasRoom} />
          ))}
        </View>
      </View>
    </TextStyle>
  )
}

/** Each reads only its own field, so typing renders the caret's alone. */
function CodeEditorStatusItem({
  item,
  hasRoom,
}: {
  item: CodeEditorStatusItem
  hasRoom: boolean
}) {
  switch (item) {
    case "caret":
      return <CaretLabel />
    case "indent":
      return hasRoom ? <IndentLabel /> : null
    case "lineEnding":
      return hasRoom ? <LineEndingLabel /> : null
    case "language":
      return <CodeEditorLanguage />
    case "problems":
      // On its own, at the start.
      return null
  }
}

function CaretLabel() {
  const { caret } = useCodeEditor()
  return (
    <Text tabular className="shrink-0">
      {getCaretLabel(caret)}
    </Text>
  )
}

function IndentLabel() {
  const { indent } = useCodeEditor()
  return (
    <Text className="shrink-0">
      {indent === "\t" ? "Tabs" : `Spaces: ${indent.length}`}
    </Text>
  )
}

function LineEndingLabel() {
  const { lineEnding } = useCodeEditor()
  return (
    <Text className="shrink-0">{lineEnding === "\r\n" ? "CRLF" : "LF"}</Text>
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
  CodeEditorKey,
  CodeEditorKeyboardBar,
  CodeEditorKeys,
  CodeEditorLanguage,
  CodeEditorMark,
  CodeEditorMinimap,
  CodeEditorProblems,
  CodeEditorProposal,
  CodeEditorStatus,
  CodeEditorSuggestions,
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

"use client"

import * as React from "react"
import { cva } from "class-variance-authority"
import { cn } from "cn"

import {
  type CodeCaret,
  type CodeEdit,
  type CodeLineChange,
  type CodeLineEnding,
  type CodeSelection,
  findCodeMatches,
  getCodeCaret,
  getCodeColumns,
  getCodeLineChanges,
  getIndentEdit,
  getIndentUnit,
  getLineEnding,
  getNewlineEdit,
  getNextMatch,
  getToggleCommentEdit,
  highlightCodeLines,
  reuseCodeTokens,
  toEditedText,
  toFileText,
} from "@/registry/bases/__base__/lib/code-editor-model"
import { isImeComposing } from "@/registry/bases/__base__/lib/keyboard-model"
import {
  getCodeLanguage,
  getLanguageLabel,
  getSyntaxWindow,
  type SyntaxLine,
} from "@/registry/bases/__base__/lib/syntax-highlight-model"
import { Button } from "@/registry/bases/__base__/ui/button"
import { SyntaxHighlightTokens } from "@/registry/bases/__base__/ui/syntax-highlight"
import { Toggle } from "@/registry/bases/__base__/ui/toggle"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// A code editor on the browser's own text area. The text you edit is a
// <textarea> with clear text; under it, the lines on screen are drawn in
// Syntax Highlight's colours at the same metrics. So the caret, selection,
// undo, spelling, input methods and screen readers are the browser's, and
// this file adds what code needs: indenting, comments, find, line marks.
//
// Both layers sit inside one scroller as tall and wide as the code, so they
// can't drift apart while it scrolls.

type CodeEditorContextValue = {
  text: string
  lines: readonly SyntaxLine[]
  language: string | null
  original: string | undefined
  tabSize: number
  isReadOnly: boolean
  isDisabled: boolean
  isFocused: boolean
  caret: CodeCaret
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  scrollerRef: React.RefObject<HTMLDivElement | null>
  change: (text: string) => void
  save: () => boolean
  setFocused: (isFocused: boolean) => void
  /** Reads the caret from the text area after it moved. */
  syncCaret: () => void
  /** Selects a range and scrolls it into view. */
  reveal: (selection: CodeSelection) => void
  isFindOpen: boolean
  setFindOpen: (isOpen: boolean) => void
  /** Whether a CodeEditorFind is there to answer ⌘F. */
  hasFindRef: React.RefObject<boolean>
  matches: readonly CodeSelection[]
  setMatches: (matches: readonly CodeSelection[]) => void
  matchIndex: number | null
  setMatchIndex: (index: number | null) => void
}

const CodeEditorContext = React.createContext<CodeEditorContextValue | null>(
  null
)

function useCodeEditor() {
  const context = React.use(CodeEditorContext)
  if (!context) {
    throw new Error("CodeEditor parts must be used within <CodeEditor>.")
  }
  return context
}

/** Under this many characters, colouring the whole file fits in a frame. */
const INSTANT_LENGTH = 20_000
/** How long typing pauses before a longer file is coloured again. */
const SETTLE_MS = 200

/**
 * The lines in colour, always for the current text. A long file is coloured
 * again once typing pauses; until then only the edited lines are.
 */
function useCodeLines(text: string, language: string | null) {
  const isInstant = text.length < INSTANT_LENGTH
  const instant = React.useMemo(
    () => (isInstant ? highlightCodeLines(text, language) : null),
    [isInstant, text, language]
  )
  const [settled, setSettled] = React.useState(() => ({
    text,
    language,
    lines: instant ?? highlightCodeLines(text, language),
  }))
  React.useEffect(() => {
    if (isInstant) return
    if (settled.text === text && settled.language === language) return
    const timer = setTimeout(() => {
      setSettled({ text, language, lines: highlightCodeLines(text, language) })
    }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [isInstant, text, language, settled])
  const reused = React.useMemo(
    () =>
      isInstant
        ? null
        : reuseCodeTokens(settled.text, settled.lines, text, language),
    [isInstant, settled, text, language]
  )
  return instant ?? reused ?? settled.lines
}

/** Hands an edit to the browser, so its undo history keeps it. */
function runCodeEdit(input: HTMLTextAreaElement, edit: CodeEdit | null) {
  if (!edit) return
  input.setSelectionRange(edit.start, edit.end)
  const hasRun =
    edit.text === ""
      ? input.ownerDocument.execCommand("delete")
      : input.ownerDocument.execCommand("insertText", false, edit.text)
  if (!hasRun) {
    input.setRangeText(edit.text, edit.start, edit.end, "end")
    input.dispatchEvent(new Event("input", { bubbles: true }))
  }
  input.setSelectionRange(edit.selection.start, edit.selection.end)
}

type CodeEditorProps = Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange"
> & {
  /** The code, when the editor is controlled. */
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  /** A language name or alias (`tsx`, `sh`). Read from `filename` when left out. */
  language?: string
  filename?: string
  /** The saved code: lines that differ from it are marked in the gutter. */
  original?: string
  /** Spaces for one step in, and a tab's width. A file's own indent wins. */
  tabSize?: number
  readOnly?: boolean
  disabled?: boolean
  /** ⌘S. Without it, the shortcut stays the browser's. */
  onSave?: (value: string) => void
  onCaretChange?: (caret: CodeCaret) => void
}

/**
 * The text to edit, and the way back to its file's line endings: a text area
 * turns every one into `\n`, so one key would rewrite a whole Windows file.
 */
function useFileText(fileText: string) {
  const text = React.useMemo(() => toEditedText(fileText), [fileText])
  const found = React.useMemo(() => getLineEnding(fileText), [fileText])
  // Down to one line, the file keeps the ending it had.
  const [ending, setEnding] = React.useState<CodeLineEnding>(found ?? "\n")
  if (found && found !== ending) setEnding(found)
  return { text, ending: found ?? ending }
}

const START: CodeCaret = { line: 1, column: 1, selected: 0 }

function CodeEditor({
  value,
  defaultValue = "",
  onValueChange,
  language: languageProp,
  filename,
  original,
  tabSize = 2,
  readOnly = false,
  disabled = false,
  onSave,
  onCaretChange,
  className,
  children,
  ...props
}: CodeEditorProps) {
  const [ownText, setOwnText] = React.useState(defaultValue)
  const fileText = value ?? ownText
  const { text, ending } = useFileText(fileText)
  const language = getCodeLanguage(languageProp, filename) ?? null
  const lines = useCodeLines(text, language)
  const [caret, setCaret] = React.useState(START)
  const [isFocused, setFocused] = React.useState(false)
  const [isFindOpen, setFindOpen] = React.useState(false)
  const [matches, setMatches] = React.useState<readonly CodeSelection[]>([])
  const [matchIndex, setMatchIndex] = React.useState<number | null>(null)
  const inputRef = React.useRef<HTMLTextAreaElement>(null)
  const scrollerRef = React.useRef<HTMLDivElement>(null)
  const hasFindRef = React.useRef(false)

  const change = (edited: string) => {
    const next = toFileText(edited, ending)
    if (value === undefined) setOwnText(next)
    onValueChange?.(next)
  }

  const syncCaret = () => {
    const input = inputRef.current
    if (!input) return
    const next = getCodeCaret(input.value, {
      start: input.selectionStart,
      end: input.selectionEnd,
    })
    const isSame =
      next.line === caret.line &&
      next.column === caret.column &&
      next.selected === caret.selected
    if (isSame) return
    setCaret(next)
    onCaretChange?.(next)
  }

  const reveal = ({ start, end }: CodeSelection) => {
    const input = inputRef.current
    const scroller = scrollerRef.current
    if (!input || !scroller) return
    input.setSelectionRange(start, end)
    syncCaret()
    const line = input.value.slice(0, start).split("\n").length - 1
    const lineHeight = getLineHeight(scroller)
    const top = line * lineHeight
    const isVisible =
      top > scroller.scrollTop &&
      top + lineHeight * 2 < scroller.scrollTop + scroller.clientHeight
    if (!isVisible) {
      scroller.scrollTo({ top: top - scroller.clientHeight / 2 })
    }
  }

  const context: CodeEditorContextValue = {
    text,
    lines,
    language,
    original,
    tabSize,
    isReadOnly: readOnly,
    isDisabled: disabled,
    isFocused,
    caret,
    inputRef,
    scrollerRef,
    change,
    save: () => {
      onSave?.(fileText)
      return onSave !== undefined
    },
    setFocused,
    syncCaret,
    reveal,
    isFindOpen,
    setFindOpen,
    hasFindRef,
    matches,
    setMatches,
    matchIndex,
    setMatchIndex,
  }

  return (
    <CodeEditorContext value={context}>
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
    </CodeEditorContext>
  )
}

// MARK: Content

const CodeEditorLine = React.memo(function CodeEditorLine({
  line,
}: {
  line: SyntaxLine
}) {
  return (
    <span data-slot="code-editor-line" className="block h-[1lh]">
      <SyntaxHighlightTokens tokens={line.tokens} />
    </span>
  )
})

/**
 * A line's height as drawn, in pixels. The scroller's, not the text area's,
 * which touch screens lay out at twice the size.
 */
function getLineHeight(scroller: HTMLElement) {
  return Number.parseFloat(getComputedStyle(scroller).lineHeight)
}

/** The lines on screen, and a few around them. */
function useLineWindow(
  scrollerRef: React.RefObject<HTMLDivElement | null>,
  inputRef: React.RefObject<HTMLTextAreaElement | null>,
  count: number
) {
  const [view, setView] = React.useState({
    topLine: 0,
    height: 0,
    lineHeight: 0,
  })
  const viewRef = React.useRef(view)
  React.useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const input = inputRef.current
    if (!scroller || !input) return
    const read = () => {
      const lineHeight = getLineHeight(scroller)
      const topLine = Math.floor(scroller.scrollTop / lineHeight)
      const height = scroller.clientHeight
      const last = viewRef.current
      const isSame =
        last.topLine === topLine &&
        last.height === height &&
        last.lineHeight === lineHeight
      if (isSame) return
      viewRef.current = { topLine, height, lineHeight }
      setView(viewRef.current)
    }
    read()
    const observer = new ResizeObserver(read)
    observer.observe(scroller)
    observer.observe(input)
    scroller.addEventListener("scroll", read, { passive: true })
    return () => {
      observer.disconnect()
      scroller.removeEventListener("scroll", read)
    }
  }, [scrollerRef, inputRef])
  // Before the first measure, as on the server: a tall screen's worth.
  if (view.height === 0) return { start: 0, end: Math.min(count, 80) }
  return getSyntaxWindow(count, view.topLine, view)
}

/** The longest line, in columns, for the width of the code. */
function useColumnCount(text: string, tabSize: number) {
  return React.useMemo(() => {
    let longest = 0
    for (const line of text.split("\n")) {
      // No character is wider than two columns, or a tab.
      if (line.length * Math.max(2, tabSize) <= longest) continue
      longest = Math.max(longest, getCodeColumns(line, tabSize))
    }
    // In steps, so typing at its end doesn't lay the page out each time.
    return Math.ceil(longest / 8) * 8
  }, [text, tabSize])
}

/**
 * The code, with its line numbers. Tab and Shift+Tab indent, Enter keeps the
 * indent, ⌘/ comments, ⌘F opens CodeEditorFind; Escape and then Tab leaves,
 * so the keyboard is never trapped. Children (CodeEditorFind,
 * CodeEditorMinimap) go beside the code.
 */
function CodeEditorContent({
  className,
  children,
  showLineNumbers = true,
  placeholder,
  "aria-label": ariaLabel = "Code",
  ...props
}: React.ComponentProps<"div"> & {
  showLineNumbers?: boolean
  placeholder?: string
}) {
  const editor = useCodeEditor()
  const { text, lines, original, tabSize, inputRef, scrollerRef } = editor
  const { start, end } = useLineWindow(scrollerRef, inputRef, lines.length)
  const columns = useColumnCount(text, tabSize)
  const hintId = React.useId()
  // Escape hands the next Tab back to the page.
  const isLeavingRef = React.useRef(false)
  // Another line ending alone is not a change to a line.
  const saved = React.useMemo(
    () => (original === undefined ? undefined : toEditedText(original)),
    [original]
  )
  const changes = React.useMemo(
    () => (saved === undefined ? null : getCodeLineChanges(saved, text)),
    [saved, text]
  )

  // Keeps the caret in view as it moves. The browser scrolls it in too, but
  // before the code has grown to its new width.
  const { caret, isFocused } = editor
  const columnRef = React.useRef<HTMLSpanElement>(null)
  React.useLayoutEffect(() => {
    const scroller = scrollerRef.current
    const input = inputRef.current
    const column = columnRef.current
    if (!scroller || !input || !column) return
    if (!isFocused || caret.selected > 0) return
    const line = input.value.split("\n", caret.line).at(-1) ?? ""
    const before = getCodeColumns(line.slice(0, caret.column - 1), tabSize)
    const { width, height } = column.getBoundingClientRect()
    const view = scroller.getBoundingClientRect()
    const code = input.getBoundingClientRect()
    const gutter = code.left + scroller.scrollLeft - view.left
    const x = code.left + before * width
    const y = code.top + (caret.line - 1) * height
    const over = (start: number, end: number, from: number, to: number) =>
      start < from ? start - from : Math.max(0, end - to)
    scroller.scrollBy({
      left: over(x - width, x + width * 2, view.left + gutter, view.right),
      top: over(y - height / 2, y + height * 1.5, view.top, view.bottom),
      behavior: "instant",
    })
  }, [caret, isFocused, inputRef, scrollerRef, tabSize])

  const { syncCaret } = editor
  const syncCaretRef = React.useRef(syncCaret)
  React.useEffect(() => {
    syncCaretRef.current = syncCaret
  })
  React.useEffect(() => {
    const document = inputRef.current?.ownerDocument
    if (!document) return
    const onSelectionChange = () => {
      if (document.activeElement === inputRef.current) syncCaretRef.current()
    }
    document.addEventListener("selectionchange", onSelectionChange)
    return () =>
      document.removeEventListener("selectionchange", onSelectionChange)
  }, [inputRef])

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isImeComposing(event.nativeEvent)) return
    const input = event.currentTarget
    const selection = { start: input.selectionStart, end: input.selectionEnd }
    const isModified = event.metaKey || event.ctrlKey
    const isLeaving = isLeavingRef.current
    if (event.key !== "Shift") isLeavingRef.current = event.key === "Escape"

    if (isModified && !event.altKey && !event.shiftKey) {
      if (event.key === "f" && editor.hasFindRef.current) {
        event.preventDefault()
        editor.setFindOpen(true)
      } else if (event.key === "s" && editor.save()) {
        event.preventDefault()
      } else if (event.key === "/" && !editor.isReadOnly) {
        event.preventDefault()
        const edit = getToggleCommentEdit(text, selection, editor.language)
        runCodeEdit(input, edit)
      }
      return
    }
    if (isModified || event.altKey || editor.isReadOnly) return
    if (event.key === "Tab" && !isLeaving) {
      event.preventDefault()
      const unit = getIndentUnit(text, tabSize)
      runCodeEdit(input, getIndentEdit(text, selection, unit, event.shiftKey))
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      const unit = getIndentUnit(text, tabSize)
      runCodeEdit(input, getNewlineEdit(text, selection, unit))
    }
  }

  // The text area holds its own text, so a keystroke costs the same in any
  // file: React would write the whole of it back each time. It's set only
  // when the value comes from elsewhere, or a change is turned down.
  const [initialText] = React.useState(text)
  const [, checkValue] = React.useReducer((count: number) => count + 1, 0)
  React.useLayoutEffect(() => {
    const input = inputRef.current
    if (!input || input.value === text) return
    const { selectionStart, selectionEnd } = input
    input.value = text
    input.setSelectionRange(selectionStart, selectionEnd)
  })

  const handlers: CodeEditorInputHandlers = {
    onChange: (next) => {
      editor.change(next)
      checkValue()
    },
    onKeyDown,
    onSelect: syncCaret,
    onFocus: () => {
      editor.setFocused(true)
      syncCaret()
    },
    onBlur: () => {
      isLeavingRef.current = false
      editor.setFocused(false)
    },
  }
  const handlersRef = React.useRef(handlers)
  React.useLayoutEffect(() => {
    handlersRef.current = handlers
  })

  const activeLine = editor.isFocused ? editor.caret.line - 1 : -1
  const numbers = Array.from(
    { length: end - start },
    (_, index) => start + index
  )

  return (
    <div
      data-slot="code-editor-content"
      className={cn(
        "cn-code-editor-content relative flex min-h-0 flex-1",
        className
      )}
      {...props}
    >
      <div
        ref={scrollerRef}
        data-slot="code-editor-scroller"
        className="cn-code-editor-scroller min-w-0 flex-1 overflow-auto"
        style={{ tabSize }}
      >
        <div className="cn-code-editor-page flex min-h-full w-max min-w-full">
          {showLineNumbers ? (
            <div
              aria-hidden
              data-slot="code-editor-gutter"
              className="cn-code-editor-gutter sticky start-0 z-10 shrink-0 select-none"
              onPointerDown={(event) => event.preventDefault()}
            >
              <div
                style={{
                  paddingTop: `${start}lh`,
                  width: `${Math.max(2, `${lines.length}`.length)}ch`,
                }}
              >
                {numbers.map((index) => (
                  <CodeEditorLineNumber
                    key={index}
                    index={index}
                    isActive={index === activeLine}
                    change={changes?.get(index)}
                  />
                ))}
              </div>
            </div>
          ) : null}
          <div
            data-slot="code-editor-code"
            className="relative flex-1"
            // Its own size, not variables: those would restyle the whole
            // text each time the longest line grows.
            style={{
              minWidth: `calc(${columns}ch + var(--density-24))`,
              minHeight: `${lines.length}lh`,
            }}
          >
            <pre
              aria-hidden
              data-slot="code-editor-lines"
              className="cn-code-editor-lines pointer-events-none absolute inset-0 overflow-hidden forced-colors:hidden"
            >
              {activeLine >= 0 ? (
                <span
                  data-slot="code-editor-active-line"
                  className="cn-code-editor-active-line absolute inset-x-0 top-0 h-[1lh]"
                  style={{ marginTop: `${activeLine}lh` }}
                />
              ) : null}
              <span ref={columnRef} className="absolute h-[1lh] w-[1ch]" />
              <CodeEditorMatches from={start} to={end} />
              <span
                className="relative block"
                style={{ paddingTop: `${start}lh` }}
              >
                {lines.slice(start, end).map((line, index) => (
                  <CodeEditorLine key={start + index} line={line} />
                ))}
              </span>
            </pre>
            <CodeEditorInput
              inputRef={inputRef}
              label={ariaLabel}
              hintId={editor.isReadOnly ? undefined : hintId}
              initialText={initialText}
              isReadOnly={editor.isReadOnly}
              isDisabled={editor.isDisabled}
              placeholder={placeholder}
              handlersRef={handlersRef}
            />
          </div>
        </div>
      </div>
      {editor.isReadOnly ? null : (
        <span id={hintId} className="sr-only">
          Tab indents. Press Escape, then Tab, to leave the editor.
        </span>
      )}
      {children}
    </div>
  )
}

type CodeEditorInputHandlers = {
  onChange: (text: string) => void
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void
  onSelect: () => void
  onFocus: () => void
  onBlur: () => void
}

/** The text area, whose props never change while someone types. */
const CodeEditorInput = React.memo(function CodeEditorInput({
  inputRef,
  label,
  hintId,
  initialText,
  isReadOnly,
  isDisabled,
  placeholder,
  handlersRef,
}: {
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  label: string
  hintId: string | undefined
  initialText: string
  isReadOnly: boolean
  isDisabled: boolean
  placeholder: string | undefined
  handlersRef: React.RefObject<CodeEditorInputHandlers>
}) {
  // After each input React writes `defaultValue` back, the whole file, which
  // cost most of a keystroke. So it's there for the first render only; the
  // assignment makes the text the field's own before it goes.
  const [isOwn, setIsOwn] = React.useState(false)
  React.useLayoutEffect(() => {
    const input = inputRef.current
    if (!input) return
    const { value } = input
    input.value = value
    setIsOwn(true)
  }, [inputRef])
  return (
    <textarea
      ref={inputRef}
      data-slot="code-editor-input"
      aria-label={label}
      aria-describedby={hintId}
      defaultValue={isOwn ? undefined : initialText}
      readOnly={isReadOnly}
      disabled={isDisabled}
      placeholder={placeholder}
      wrap="off"
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      className="cn-code-editor-input absolute inset-0 block size-full resize-none overflow-hidden whitespace-pre outline-none"
      onChange={(event) =>
        handlersRef.current.onChange(event.currentTarget.value)
      }
      onKeyDown={(event) => handlersRef.current.onKeyDown(event)}
      onSelect={() => handlersRef.current.onSelect()}
      onFocus={() => handlersRef.current.onFocus()}
      onBlur={() => handlersRef.current.onBlur()}
      // It is as large as its text; a stray pixel must not shift it off the
      // coloured lines.
      onScroll={(event) => {
        event.currentTarget.scrollLeft = 0
        event.currentTarget.scrollTop = 0
      }}
    />
  )
})

const CodeEditorLineNumber = React.memo(function CodeEditorLineNumber({
  index,
  isActive,
  change,
}: {
  index: number
  isActive: boolean
  change: CodeLineChange | undefined
}) {
  return (
    <span
      data-slot="code-editor-line-number"
      data-active={isActive || undefined}
      data-change={change}
      className="cn-code-editor-line-number relative block h-[1lh] text-end"
    >
      {index + 1}
    </span>
  )
})

/** Find's matches on the lines on screen, behind their text. */
function CodeEditorMatches({ from, to }: { from: number; to: number }) {
  const { text, tabSize, matches, matchIndex, isFindOpen } = useCodeEditor()
  const starts = React.useMemo(() => {
    const offsets = [0]
    for (
      let at = text.indexOf("\n");
      at !== -1;
      at = text.indexOf("\n", at + 1)
    ) {
      offsets.push(at + 1)
    }
    return offsets
  }, [text])
  if (!isFindOpen) return null
  const first = starts[from] ?? 0
  const last = starts[to] ?? text.length + 1
  return matches.map((match, index) => {
    if (match.start < first || match.start >= last) return null
    const line = starts.findLastIndex((offset) => offset <= match.start)
    const lineStart = starts[line] ?? 0
    const column = getCodeColumns(text.slice(lineStart, match.start), tabSize)
    const width = getCodeColumns(text.slice(match.start, match.end), tabSize)
    return (
      <span
        key={match.start}
        data-slot="code-editor-match"
        data-active={index === matchIndex || undefined}
        className="cn-code-editor-match absolute start-0 top-0 h-[1lh]"
        style={{
          marginTop: `${line}lh`,
          marginInlineStart: `${column}ch`,
          width: `${width}ch`,
        }}
      />
    )
  })
}

// MARK: Find

/** The find bar ⌘F opens over the code. Enter and Shift+Enter step, Escape closes. */
function CodeEditorFind({ className, ...props }: React.ComponentProps<"div">) {
  const { isFindOpen, hasFindRef } = useCodeEditor()
  React.useEffect(() => {
    hasFindRef.current = true
    return () => {
      hasFindRef.current = false
    }
  }, [hasFindRef])
  return isFindOpen ? (
    <CodeEditorFindBar className={className} {...props} />
  ) : null
}

function CodeEditorFindBar({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const editor = useCodeEditor()
  const { text, inputRef, matches, setMatches, matchIndex, setMatchIndex } =
    editor
  const [query, setQuery] = React.useState(() => {
    const input = inputRef.current
    if (!input) return ""
    const selected = text.slice(input.selectionStart, input.selectionEnd)
    return selected.includes("\n") ? "" : selected
  })
  const [matchCase, setMatchCase] = React.useState(false)
  const queryRef = React.useRef<HTMLInputElement>(null)
  // Where the search starts from: the caret when the bar opened.
  const originRef = React.useRef(inputRef.current?.selectionStart ?? 0)

  React.useEffect(() => {
    queryRef.current?.focus()
    queryRef.current?.select()
  }, [])

  const revealRef = React.useRef(editor.reveal)
  React.useEffect(() => {
    revealRef.current = editor.reveal
  })
  // Finds as the words or the code change, on the first match from there.
  React.useEffect(() => {
    const found = findCodeMatches(text, query, { matchCase })
    const index = getNextMatch(found, originRef.current, 1)
    setMatches(found)
    setMatchIndex(index)
    const match = index === null ? undefined : found[index]
    if (match && document.activeElement === queryRef.current) {
      revealRef.current(match)
    }
  }, [text, query, matchCase, setMatches, setMatchIndex])

  const step = (delta: 1 | -1) => {
    if (matches.length === 0) return
    const next =
      ((matchIndex ?? (delta === 1 ? -1 : 0)) + delta + matches.length) %
      matches.length
    const match = matches[next]
    if (!match) return
    originRef.current = match.start
    setMatchIndex(next)
    editor.reveal(match)
  }

  const close = () => {
    editor.setFindOpen(false)
    // The match stays selected, ready to type over.
    inputRef.current?.focus({ preventScroll: true })
  }

  const count =
    query === ""
      ? ""
      : matches.length === 0
        ? "No results"
        : `${(matchIndex ?? 0) + 1} of ${matches.length}`

  return (
    <div
      role="search"
      aria-label="Find in code"
      data-slot="code-editor-find"
      className={cn(
        "cn-code-editor-find absolute z-20 flex items-center",
        className
      )}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault()
          event.stopPropagation()
          close()
          return
        }
        if ((event.metaKey || event.ctrlKey) && event.key === "f") {
          event.preventDefault()
          queryRef.current?.select()
        }
      }}
      {...props}
    >
      <input
        ref={queryRef}
        type="text"
        aria-label="Find"
        placeholder="Find"
        value={query}
        spellCheck={false}
        autoComplete="off"
        className="cn-code-editor-find-input min-w-0 flex-1 outline-none"
        onChange={(event) => setQuery(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || isImeComposing(event.nativeEvent)) return
          event.preventDefault()
          step(event.shiftKey ? -1 : 1)
        }}
      />
      <span
        role="status"
        className="cn-code-editor-find-count shrink-0 tabular-nums"
      >
        {count}
      </span>
      <Toggle
        size="sm"
        aria-label="Match case"
        pressed={matchCase}
        onPressedChange={setMatchCase}
      >
        <IconPlaceholder
          lucide="CaseSensitiveIcon"
          tabler="IconLetterCase"
          hugeicons="TextFontIcon"
          phosphor="TextAaIcon"
          remixicon="RiFontSize"
        />
      </Toggle>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Previous match"
        disabled={matches.length === 0}
        onClick={() => step(-1)}
      >
        <IconPlaceholder
          lucide="ArrowUpIcon"
          tabler="IconArrowUp"
          hugeicons="ArrowUp02Icon"
          phosphor="ArrowUpIcon"
          remixicon="RiArrowUpLine"
        />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Next match"
        disabled={matches.length === 0}
        onClick={() => step(1)}
      >
        <IconPlaceholder
          lucide="ArrowDownIcon"
          tabler="IconArrowDown"
          hugeicons="ArrowDown02Icon"
          phosphor="ArrowDownIcon"
          remixicon="RiArrowDownLine"
        />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close find"
        onClick={close}
      >
        <IconPlaceholder
          lucide="XIcon"
          tabler="IconX"
          hugeicons="Cancel01Icon"
          phosphor="XIcon"
          remixicon="RiCloseLine"
        />
      </Button>
    </div>
  )
}

// MARK: Minimap

/** A line's height and a character's width in the minimap, in pixels. */
const MAP_LINE = 3
const MAP_CHARACTER = 1
const MAP_INSET = 6

/** Where the minimap starts, and where the part on screen sits in it. */
function getMinimapLayout(
  scroller: HTMLElement,
  height: number,
  count: number,
  lineHeight: number
) {
  const total = count * MAP_LINE + MAP_INSET * 2
  const range = scroller.scrollHeight - scroller.clientHeight
  const progress = range > 0 ? scroller.scrollTop / range : 0
  const offset = Math.max(0, total - height) * progress
  const perPixel = MAP_LINE / lineHeight
  return {
    offset,
    top: scroller.scrollTop * perPixel + MAP_INSET - offset,
    size: Math.min(height, scroller.clientHeight * perPixel),
    perPixel,
  }
}

const LEGEND_KINDS = [
  "plain",
  "comment",
  "keyword",
  "string",
  "constant",
  "function",
  "type",
  "tag",
  "attribute",
  "property",
  "variable",
  "regex",
  "operator",
  "punctuation",
] as const

/**
 * The whole file in miniature beside the code. Press or drag to scroll. It
 * repeats what the code says, so it's hidden from screen readers.
 */
function CodeEditorMinimap({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { lines, scrollerRef, tabSize } = useCodeEditor()
  const mapRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const sliderRef = React.useRef<HTMLDivElement>(null)
  const legendRef = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    const map = mapRef.current
    const canvas = canvasRef.current
    const scroller = scrollerRef.current
    if (!map || !canvas || !scroller) return
    let frame = 0
    // The theme's own colours, read from tokens drawn off screen.
    let colors: Map<string, string> | null = null
    const readColors = () => {
      const tokens = legendRef.current?.children ?? []
      return new Map(
        Array.from(tokens, (token) => [
          token.getAttribute("data-kind") ?? "",
          getComputedStyle(token.firstElementChild ?? token).color,
        ])
      )
    }
    const draw = () => {
      const width = map.clientWidth
      const height = map.clientHeight
      const ratio = window.devicePixelRatio || 1
      const pen = canvas.getContext("2d")
      if (!pen || width === 0) return
      if (canvas.width !== width * ratio || canvas.height !== height * ratio) {
        canvas.width = width * ratio
        canvas.height = height * ratio
      }
      colors ??= readColors()
      const lineHeight = getLineHeight(scroller)
      const layout = getMinimapLayout(
        scroller,
        height,
        lines.length,
        lineHeight
      )
      pen.setTransform(ratio, 0, 0, ratio, 0, 0)
      pen.clearRect(0, 0, width, height)
      pen.globalAlpha = 0.55
      const first = Math.max(
        0,
        Math.floor((layout.offset - MAP_INSET) / MAP_LINE)
      )
      const last = Math.min(
        lines.length,
        Math.ceil((layout.offset + height) / MAP_LINE)
      )
      for (let index = first; index < last; index += 1) {
        const y = index * MAP_LINE + MAP_INSET - layout.offset
        let column = 0
        for (const token of lines[index]?.tokens ?? []) {
          pen.fillStyle = colors.get(token.kind) ?? colors.get("plain") ?? ""
          // Words apart, so a line keeps its shape.
          for (const word of token.content.split(/([\t ]+)/)) {
            const size = getCodeColumns(word, tabSize)
            if (word.trim() !== "") {
              pen.fillRect(
                MAP_INSET + column * MAP_CHARACTER,
                y,
                size * MAP_CHARACTER,
                MAP_LINE - 1
              )
            }
            column += size
          }
          if (column > width) break
        }
      }
      const slider = sliderRef.current
      if (slider) {
        slider.style.translate = `0 ${layout.top}px`
        slider.style.height = `${layout.size}px`
      }
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(draw)
    }
    const recolor = () => {
      colors = null
      schedule()
    }
    schedule()
    const resize = new ResizeObserver(schedule)
    resize.observe(map)
    const theme = new MutationObserver(recolor)
    theme.observe(document.documentElement, { attributes: true })
    scroller.addEventListener("scroll", schedule, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      theme.disconnect()
      scroller.removeEventListener("scroll", schedule)
    }
  }, [lines, scrollerRef, tabSize])

  const scrollTo = (event: React.PointerEvent<HTMLDivElement>) => {
    const scroller = scrollerRef.current
    if (!scroller) return
    const box = event.currentTarget.getBoundingClientRect()
    const layout = getMinimapLayout(
      scroller,
      box.height,
      lines.length,
      getLineHeight(scroller)
    )
    const at = event.clientY - box.top - MAP_INSET + layout.offset
    scroller.scrollTo({
      top: at / layout.perPixel - scroller.clientHeight / 2,
      behavior: "instant",
    })
  }

  return (
    <div
      ref={mapRef}
      aria-hidden
      data-slot="code-editor-minimap"
      className={cn(
        "cn-code-editor-minimap relative shrink-0 touch-none overflow-hidden select-none",
        className
      )}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.setPointerCapture(event.pointerId)
        scrollTo(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          scrollTo(event)
        }
      }}
      {...props}
    >
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
      <div
        ref={sliderRef}
        data-slot="code-editor-minimap-slider"
        className="cn-code-editor-minimap-slider absolute inset-x-0 top-0"
      />
      <span ref={legendRef} className="hidden">
        {LEGEND_KINDS.map((kind) => (
          <span key={kind} data-kind={kind}>
            <SyntaxHighlightTokens
              tokens={[
                { content: "a", kind, isStrong: false, isEmphasis: false },
              ]}
            />
          </span>
        ))}
      </span>
    </div>
  )
}

// MARK: Status

const statusItemVariants = cva(
  "cn-code-editor-status-item shrink-0 tabular-nums"
)

/** Where the caret is, the indent and the language. Children go before them. */
function CodeEditorStatus({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { text, caret, language, tabSize } = useCodeEditor()
  const unit = React.useMemo(
    () => getIndentUnit(text, tabSize),
    [text, tabSize]
  )
  return (
    <div
      data-slot="code-editor-status"
      className={cn("cn-code-editor-status flex items-center", className)}
      {...props}
    >
      {children}
      <span className={cn(statusItemVariants(), "ms-auto")}>
        Ln {caret.line}, Col {caret.column}
        {caret.selected > 0 ? ` (${caret.selected} selected)` : ""}
      </span>
      <span className={statusItemVariants()}>
        {unit === "\t" ? "Tabs" : `Spaces: ${unit.length}`}
      </span>
      <span className={statusItemVariants()}>{getLanguageLabel(language)}</span>
    </div>
  )
}

export {
  CodeEditor,
  CodeEditorContent,
  CodeEditorFind,
  CodeEditorMinimap,
  CodeEditorStatus,
}
export type { CodeCaret, CodeEditorProps }

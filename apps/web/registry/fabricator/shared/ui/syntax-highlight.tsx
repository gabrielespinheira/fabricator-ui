"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { usePointerFocus } from "@/registry/bases/__base__/hooks/use-pointer-focus"
import {
  getCodeLanguage,
  getLanguageLabel,
  getLineNumbers,
  getSyntaxWindow,
  highlightCode,
  resolveLanguage,
  type SyntaxLine,
  type SyntaxLineRange,
  type SyntaxToken,
  type SyntaxTokenKind,
  type SyntaxViewport,
} from "@/registry/bases/__base__/lib/syntax-highlight-model"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

// Code with its syntax coloured by the foundations' --syntax-* tokens. The
// tokenizer (lib/syntax-highlight-model) is plain data, shared with React
// Native, so both draw the same tokens. Each token kind is one placeholder;
// the style map gives it its colour.
//
// Every component that shows code draws it with these parts: the raised
// panel for code people read (Markdown's blocks), the well for code a
// component reports (a tool's output, a command, a stack trace), plain for
// that code on a surface that already has a fill (a value among details).

const syntaxHighlightVariants = cva(
  "cn-syntax-highlight flex min-w-0 flex-col overflow-hidden",
  {
    variants: {
      variant: {
        default: "cn-syntax-highlight-variant-default",
        well: "cn-syntax-highlight-variant-well",
        plain: "cn-syntax-highlight-variant-plain",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

type SyntaxHighlightContextValue = {
  code: string
  language: string | null
  filename?: string
  lines: SyntaxLine[]
  variant: NonNullable<VariantProps<typeof syntaxHighlightVariants>["variant"]>
}

const SyntaxHighlightContext =
  React.createContext<SyntaxHighlightContextValue | null>(null)

function useSyntaxHighlight() {
  const context = React.useContext(SyntaxHighlightContext)
  if (!context) {
    throw new Error(
      "SyntaxHighlight parts must be used within <SyntaxHighlight>."
    )
  }
  return context
}

type SyntaxHighlightProps = React.ComponentProps<"div"> &
  VariantProps<typeof syntaxHighlightVariants> & {
    /** The source to show. */
    code: string
    /** Precomputed tokens for this code and language, for server or worker tokenization. */
    tokenizedLines?: SyntaxLine[]
    /** A language name or alias (`tsx`, `sh`, `yml`). Read from `filename` when left out. */
    language?: string
    /** The file the code is from, shown by SyntaxHighlightTitle. */
    filename?: string
  }

function SyntaxHighlight({
  code,
  variant = "default",
  tokenizedLines,
  language,
  filename,
  className,
  children,
  ...props
}: SyntaxHighlightProps) {
  const requested = getCodeLanguage(language, filename)
  const lines = React.useMemo(
    () => tokenizedLines ?? highlightCode(code, requested),
    [code, requested, tokenizedLines]
  )
  const resolvedVariant = variant ?? "default"
  const value = React.useMemo(
    () => ({
      code,
      language: requested ?? null,
      filename,
      lines,
      variant: resolvedVariant,
    }),
    [code, requested, filename, lines, resolvedVariant]
  )

  return (
    <SyntaxHighlightContext.Provider value={value}>
      <div
        data-slot="syntax-highlight"
        data-language={resolveLanguage(requested) ?? "text"}
        data-variant={resolvedVariant}
        className={cn(
          syntaxHighlightVariants({ variant: resolvedVariant }),
          className
        )}
        {...props}
      >
        {children ?? <SyntaxHighlightContent />}
      </div>
    </SyntaxHighlightContext.Provider>
  )
}

function SyntaxHighlightHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="syntax-highlight-header"
      className={cn(
        "cn-syntax-highlight-header flex shrink-0 items-center",
        className
      )}
      {...props}
    />
  )
}

const SHELL_LANGUAGES = new Set(["bash", "docker", "makefile"])

/** A terminal for shell code, a file for everything else. */
function SyntaxHighlightIcon({
  className,
  ...props
}: React.ComponentProps<"span">) {
  const { language } = useSyntaxHighlight()
  const isShell = SHELL_LANGUAGES.has(resolveLanguage(language) ?? "")

  return (
    <span
      data-slot="syntax-highlight-icon"
      aria-hidden="true"
      className={cn(
        "cn-syntax-highlight-icon flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      {isShell ? (
        <IconPlaceholder
          lucide="SquareTerminalIcon"
          tabler="IconTerminal2"
          hugeicons="CommandLineIcon"
          phosphor="TerminalWindowIcon"
          remixicon="RiTerminalBoxLine"
        />
      ) : (
        <IconPlaceholder
          lucide="FileCodeIcon"
          tabler="IconFileCode"
          hugeicons="FileCodeIcon"
          phosphor="FileCodeIcon"
          remixicon="RiFileCodeLine"
        />
      )}
    </span>
  )
}

/** The file name, else the language's name. */
function SyntaxHighlightTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { filename, language } = useSyntaxHighlight()

  return (
    <span
      data-slot="syntax-highlight-title"
      className={cn("cn-syntax-highlight-title min-w-0 truncate", className)}
      {...props}
    >
      {children ?? filename ?? getLanguageLabel(language)}
    </span>
  )
}

/** The language's name, for a header that already shows the file. */
function SyntaxHighlightLanguage({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { language } = useSyntaxHighlight()

  return (
    <span
      data-slot="syntax-highlight-language"
      className={cn("cn-syntax-highlight-language shrink-0", className)}
      {...props}
    >
      {children ?? getLanguageLabel(language)}
    </span>
  )
}

const COPIED_MS = 2000

type SyntaxHighlightCopyProps = Omit<
  React.ComponentProps<"button">,
  "children"
> & {
  /** What to copy. The code, by default; needed outside SyntaxHighlight. */
  value?: string
  /** The same as HTML, for apps that paste it with its form, such as a sheet. */
  html?: () => string
  /** Called once the text is on the clipboard. */
  onCopied?: (value: string) => void
}

function SyntaxHighlightCopy({
  value,
  html,
  onCopied,
  className,
  onClick,
  ...props
}: SyntaxHighlightCopyProps) {
  const code = React.useContext(SyntaxHighlightContext)?.code ?? ""
  const [isCopied, setIsCopied] = React.useState(false)
  // Set by the first copy: the icons turn in when they swap, not when the
  // button first appears.
  const [hasSwapped, setHasSwapped] = React.useState(false)

  React.useEffect(() => {
    if (!isCopied) return
    const timeout = window.setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => window.clearTimeout(timeout)
  }, [isCopied])

  async function copy() {
    const text = value ?? code
    try {
      if (html && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([text], { type: "text/plain" }),
            "text/html": new Blob([html()], { type: "text/html" }),
          }),
        ])
      } else {
        await navigator.clipboard.writeText(text)
      }
    } catch {
      // No clipboard (an insecure page, a denied permission): leave the
      // button as it was rather than claim a copy that didn't happen.
      return
    }
    setIsCopied(true)
    setHasSwapped(true)
    onCopied?.(text)
  }

  return (
    <button
      type="button"
      data-slot="syntax-highlight-copy"
      data-copied={isCopied ? "" : undefined}
      data-swapped={hasSwapped ? "" : undefined}
      aria-label={isCopied ? "Copied" : "Copy code"}
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon-sm" }),
        "cn-syntax-highlight-copy",
        className
      )}
      onClick={(event) => {
        onClick?.(event)
        if (!event.defaultPrevented) void copy()
      }}
      {...props}
    >
      {isCopied ? (
        <IconPlaceholder
          lucide="CheckIcon"
          tabler="IconCheck"
          hugeicons="Tick02Icon"
          phosphor="CheckIcon"
          remixicon="RiCheckLine"
          className="cn-syntax-highlight-copy-icon"
        />
      ) : (
        <IconPlaceholder
          lucide="CopyIcon"
          tabler="IconCopy"
          hugeicons="Copy01Icon"
          phosphor="CopyIcon"
          remixicon="RiFileCopyLine"
          className="cn-syntax-highlight-copy-icon"
        />
      )}
      <span className="sr-only" aria-live="polite">
        {isCopied ? "Copied to clipboard" : ""}
      </span>
    </button>
  )
}

// One class per kind. Each is a cva() of its own, where the build reaches
// the placeholder; a token is not a variant anyone picks.
const TOKEN_CLASS_NAMES: Record<SyntaxTokenKind, string> = {
  plain: "",
  comment: cva("cn-syntax-highlight-token-comment")(),
  keyword: cva("cn-syntax-highlight-token-keyword")(),
  string: cva("cn-syntax-highlight-token-string")(),
  constant: cva("cn-syntax-highlight-token-constant")(),
  function: cva("cn-syntax-highlight-token-function")(),
  type: cva("cn-syntax-highlight-token-type")(),
  tag: cva("cn-syntax-highlight-token-tag")(),
  attribute: cva("cn-syntax-highlight-token-attribute")(),
  property: cva("cn-syntax-highlight-token-property")(),
  variable: cva("cn-syntax-highlight-token-variable")(),
  regex: cva("cn-syntax-highlight-token-regex")(),
  operator: cva("cn-syntax-highlight-token-operator")(),
  punctuation: cva("cn-syntax-highlight-token-punctuation")(),
  inserted: cva("cn-syntax-highlight-token-inserted")(),
  deleted: cva("cn-syntax-highlight-token-deleted")(),
  heading: cva("cn-syntax-highlight-token-heading")(),
  link: cva("cn-syntax-highlight-token-link")(),
}
const strongClassName = cva("cn-syntax-highlight-token-strong")()
const emphasisClassName = cva("cn-syntax-highlight-token-emphasis")()

/** The class a token is drawn with, for what draws code by itself: the Code Editor. */
function getSyntaxTokenClassName({
  kind,
  isStrong,
  isEmphasis,
}: Omit<SyntaxToken, "content">) {
  // A plain join: token classes never clash, and a long file has thousands
  // of tokens to skip class merging for.
  return [
    TOKEN_CLASS_NAMES[kind],
    isStrong ? strongClassName : "",
    isEmphasis ? emphasisClassName : "",
  ].join(" ")
}

function renderToken(token: SyntaxToken, index: number) {
  if (token.kind === "plain" && !token.isStrong && !token.isEmphasis) {
    return token.content
  }
  return (
    <span
      key={index}
      data-token={token.kind}
      className={getSyntaxTokenClassName(token)}
    >
      {token.content}
    </span>
  )
}

/** A line's tokens in their colours, for parts that lay out their own rows. */
function SyntaxHighlightTokens({ tokens }: { tokens: readonly SyntaxToken[] }) {
  return <>{tokens.map(renderToken)}</>
}

/** Compact's line, the shortest: the first page never comes up short. */
const UNMEASURED_LINE_HEIGHT = 24

/**
 * The first line on screen and how tall a line is, read from the drawn code:
 * its line follows the density and the page's text size.
 */
function useDrawnLines(isWindowed: boolean, givenLineHeight?: number) {
  const codeRef = React.useRef<HTMLElement>(null)
  const [view, setView] = React.useState({
    topLine: 0,
    lineHeight: givenLineHeight || UNMEASURED_LINE_HEIGHT,
  })
  const readView = React.useCallback(() => {
    const code = codeRef.current
    const scroller = code?.parentElement
    if (!code || !scroller) return
    const lineHeight =
      Number.parseFloat(getComputedStyle(code).lineHeight) ||
      UNMEASURED_LINE_HEIGHT
    const topLine = Math.floor(scroller.scrollTop / lineHeight)
    setView((last) =>
      last.topLine === topLine && last.lineHeight === lineHeight
        ? last
        : { topLine, lineHeight }
    )
  }, [])
  React.useLayoutEffect(() => {
    if (!isWindowed || !codeRef.current) return
    readView()
    // Another line height resizes the code, whatever changed it.
    const observer = new ResizeObserver(readView)
    observer.observe(codeRef.current)
    return () => observer.disconnect()
  }, [isWindowed, readView])
  return { codeRef, readView, ...view }
}

type SyntaxHighlightContentProps = React.ComponentProps<"pre"> & {
  /** Fixed height for large, unwrapped files: only the lines on screen mount. */
  viewport?: SyntaxViewport
  /** Numbers each line, out of the way of selection and copy. */
  showLineNumbers?: boolean
  /** The first line's number. */
  startLine?: number
  /** Lines to mark: numbers and inclusive ranges, `[2, [5, 7]]`. */
  highlightLines?: readonly SyntaxLineRange[]
  /** Lines to mark as added, for a change shown in its own language. */
  insertedLines?: readonly SyntaxLineRange[]
  /** Lines to mark as removed. */
  deletedLines?: readonly SyntaxLineRange[]
  /** Wraps long lines instead of scrolling sideways. */
  wrap?: boolean
  /** The code is still arriving: a caret marks the end of the last line. */
  streaming?: boolean
}

function SyntaxHighlightContent({
  showLineNumbers = false,
  viewport,
  onScroll,
  startLine = 1,
  highlightLines,
  insertedLines,
  deletedLines,
  wrap = false,
  streaming = false,
  className,
  style,
  ...props
}: SyntaxHighlightContentProps) {
  usePointerFocus()
  const { lines } = useSyntaxHighlight()
  const fixed = !wrap && viewport && viewport.height > 0 ? viewport : undefined
  const isWindowed = fixed !== undefined
  const { codeRef, readView, topLine, lineHeight } = useDrawnLines(
    isWindowed,
    fixed?.lineHeight
  )
  const { start, end } = getSyntaxWindow(
    lines.length,
    topLine,
    fixed && { height: fixed.height, lineHeight }
  )
  const lastLine = startLine + lines.length - 1
  const rows = React.useMemo(() => {
    const highlighted = getLineNumbers(
      highlightLines,
      startLine + start,
      startLine + end - 1
    )
    const inserted = getLineNumbers(
      insertedLines,
      startLine + start,
      startLine + end - 1
    )
    const deleted = getLineNumbers(
      deletedLines,
      startLine + start,
      startLine + end - 1
    )

    return (
      start === 0 && end === lines.length ? lines : lines.slice(start, end)
    ).map((line, index) => {
      const number = startLine + start + index
      // An empty line keeps its height with a newline; the caret does that
      // on the last line while it streams.
      const hasCaret = streaming && start + index === lines.length - 1
      const diff =
        line.diff ??
        (inserted.has(number)
          ? "inserted"
          : deleted.has(number)
            ? "deleted"
            : undefined)
      return (
        <span
          key={number}
          data-slot="syntax-highlight-line"
          style={isWindowed ? { height: "1lh" } : undefined}
          data-highlighted={highlighted.has(number) ? "" : undefined}
          data-diff={diff}
          className="cn-syntax-highlight-line flex"
        >
          {showLineNumbers ? (
            <span
              data-slot="syntax-highlight-line-number"
              aria-hidden="true"
              className="cn-syntax-highlight-line-number shrink-0 text-end select-none"
            >
              {number}
            </span>
          ) : null}
          <span
            data-slot="syntax-highlight-line-content"
            className="cn-syntax-highlight-line-content min-w-0 flex-1"
          >
            {line.tokens.length > 0
              ? line.tokens.map(renderToken)
              : hasCaret
                ? null
                : "\n"}
            {hasCaret ? (
              <span
                // Keyed by the line's length: each character restarts the
                // caret's stall delay.
                key={`caret-${line.tokens.reduce((length, token) => length + token.content.length, 0)}`}
                data-slot="syntax-highlight-caret"
                aria-hidden="true"
                className="cn-syntax-highlight-caret"
              />
            ) : null}
          </span>
        </span>
      )
    })
  }, [
    lines,
    start,
    end,
    isWindowed,
    showLineNumbers,
    startLine,
    highlightLines,
    insertedLines,
    deletedLines,
    streaming,
  ])

  return (
    <pre
      data-slot="syntax-highlight-content"
      data-wrap={wrap ? "" : undefined}
      data-streaming={streaming ? "" : undefined}
      // A scrolling region must take focus, so keyboard users can scroll it.
      onScroll={
        fixed
          ? (event) => {
              readView()
              onScroll?.(event)
            }
          : onScroll
      }
      tabIndex={0}
      className={cn(
        "cn-syntax-highlight-content min-h-0 overflow-auto outline-none",
        className
      )}
      style={
        {
          "--syntax-highlight-gutter": `${String(lastLine).length}ch`,
          ...style,
          ...(fixed && { height: fixed.height }),
          // The text's own line too, so a shorter row never overlaps the next.
          ...(fixed?.lineHeight && { lineHeight: `${fixed.lineHeight}px` }),
        } as React.CSSProperties
      }
      {...props}
    >
      <code
        ref={codeRef}
        data-slot="syntax-highlight-code"
        className="cn-syntax-highlight-code grid"
        // In lines rather than pixels, so the height is right before a measure.
        style={
          isWindowed
            ? {
                paddingBlockStart: `calc(${start} * 1lh)`,
                paddingBlockEnd: `calc(${lines.length - end} * 1lh)`,
              }
            : undefined
        }
      >
        {rows}
      </code>
    </pre>
  )
}

export {
  getSyntaxTokenClassName,
  SyntaxHighlight,
  SyntaxHighlightContent,
  SyntaxHighlightCopy,
  SyntaxHighlightHeader,
  SyntaxHighlightIcon,
  SyntaxHighlightLanguage,
  SyntaxHighlightTitle,
  SyntaxHighlightTokens,
  syntaxHighlightVariants,
  useSyntaxHighlight,
}

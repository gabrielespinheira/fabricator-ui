import * as React from "react"
import {
  CheckIcon,
  CopyIcon,
  FileCodeIcon,
  SquareTerminalIcon,
} from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import {
  AccessibilityInfo,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated"
import { useResolveClassNames } from "uniwind"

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
} from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import { useMotion, useMotionSprings } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { Text, TextStyle } from "@/registry/native/ui/text"

// The website's Syntax Highlight on React Native, from the same tokenizer, so
// a block reads the same on both. Lines scroll sideways in their own
// ScrollView unless they wrap; React Native has no `in-data-*`, so each line's
// number takes its line's marks as props.
//
// Every component that shows code draws it with these parts: the raised
// panel for code people read (Markdown's blocks), the well for code a
// component reports (a tool's output, a command, a stack trace), plain for
// that code on a surface that already has a fill (a value among details).

const syntaxHighlightVariants = cva(
  "cn-syntax-highlight min-w-0 flex-col self-stretch overflow-hidden",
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

type SyntaxHighlightVariant = NonNullable<
  VariantProps<typeof syntaxHighlightVariants>["variant"]
>

type SyntaxHighlightContextValue = {
  code: string
  language: string | null
  filename?: string
  lines: SyntaxLine[]
  variant: SyntaxHighlightVariant
  /** Copy sits in a well's corner, so the first line ends before it. */
  hasCornerCopy: boolean
  setHasCornerCopy: (hasCornerCopy: boolean) => void
}

// Copy in the header stays in the header's row; anywhere else in a well it
// takes the corner.
const SyntaxHighlightHeaderContext = React.createContext(false)

const SyntaxHighlightContext =
  React.createContext<SyntaxHighlightContextValue | null>(null)

function useSyntaxHighlight() {
  const context = React.use(SyntaxHighlightContext)
  if (!context) {
    throw new Error(
      "SyntaxHighlight parts must be used within <SyntaxHighlight>."
    )
  }
  return context
}

type SyntaxHighlightProps = React.ComponentProps<typeof View> &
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
  const [hasCornerCopy, setHasCornerCopy] = React.useState(false)
  const resolvedVariant = variant ?? "default"
  const value = React.useMemo(
    () => ({
      code,
      language: requested ?? null,
      filename,
      lines,
      variant: resolvedVariant,
      hasCornerCopy,
      setHasCornerCopy,
    }),
    [code, requested, filename, lines, resolvedVariant, hasCornerCopy]
  )

  return (
    <SyntaxHighlightContext value={value}>
      <View
        data-slot="syntax-highlight"
        data-language={resolveLanguage(requested) ?? "text"}
        data-variant={resolvedVariant}
        // self-stretch: a block on the website fills its parent's width.
        className={cn(
          syntaxHighlightVariants({ variant: resolvedVariant }),
          className
        )}
        {...props}
      >
        {children ?? <SyntaxHighlightContent />}
      </View>
    </SyntaxHighlightContext>
  )
}

function SyntaxHighlightHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <TextStyle className="cn-syntax-highlight-header-text">
      <SyntaxHighlightHeaderContext value={true}>
        <View
          data-slot="syntax-highlight-header"
          className={cn(
            "cn-syntax-highlight-header shrink-0 flex-row items-center",
            className
          )}
          {...props}
        >
          {children}
        </View>
      </SyntaxHighlightHeaderContext>
    </TextStyle>
  )
}

const SHELL_LANGUAGES = new Set(["bash", "docker", "makefile"])

/** A terminal for shell code, a file for everything else. */
function SyntaxHighlightIcon({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { language } = useSyntaxHighlight()
  const isShell = SHELL_LANGUAGES.has(resolveLanguage(language) ?? "")

  return (
    <View
      data-slot="syntax-highlight-icon"
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      className={cn(
        "cn-syntax-highlight-icon shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {isShell ? <SquareTerminalIcon /> : <FileCodeIcon />}
    </View>
  )
}

/** The file name, else the language's name. */
function SyntaxHighlightTitle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { filename, language } = useSyntaxHighlight()

  return (
    <Text
      data-slot="syntax-highlight-title"
      numberOfLines={1}
      className={cn("cn-syntax-highlight-title min-w-0", className)}
      {...props}
    >
      {children ?? filename ?? getLanguageLabel(language)}
    </Text>
  )
}

/** The language's name, for a header that already shows the file. */
function SyntaxHighlightLanguage({
  className,
  children,
  ...props
}: React.ComponentProps<typeof Text>) {
  const { language } = useSyntaxHighlight()

  return (
    <Text
      data-slot="syntax-highlight-language"
      numberOfLines={1}
      className={cn("cn-syntax-highlight-language shrink-0", className)}
      {...props}
    >
      {children ?? getLanguageLabel(language)}
    </Text>
  )
}

const COPIED_MS = 2000

// Copy in its row, or straight inside a well, in the corner. Internal
// states rather than variants anyone picks.
const copyClassName = cva("cn-syntax-highlight-copy")
const cornerCopyClassName = cva(
  "cn-syntax-highlight-copy cn-syntax-highlight-copy-corner absolute"
)
const copyIconClassName = cva("cn-syntax-highlight-copy-icon")
const copiedIconClassName = cva(
  "cn-syntax-highlight-copy-icon cn-syntax-highlight-copy-icon-copied"
)

type SyntaxHighlightCopyProps = Omit<
  React.ComponentProps<typeof Button>,
  "children" | "variant" | "size"
> & {
  /** What to copy. The code, by default; needed outside SyntaxHighlight. */
  value?: string
  /** Called once the text is on the clipboard. */
  onCopied?: (value: string) => void
}

// The icon turns in from a quarter turn back and pops to size on the pop
// spring, as on the website; its parent keys it, so each swap plays again.
// Reduce Motion and motion off show it at once.
function CopyIconSwap({ children }: { children: React.ReactNode }) {
  const motion = useMotion("feedback")
  const { springs } = useMotionSprings()
  const shouldAnimate = !motion.isReduced && springs !== null
  const progress = useSharedValue(shouldAnimate ? 0 : 1)
  React.useEffect(() => {
    if (!shouldAnimate || !springs) return
    progress.value = withSpring(1, { ...springs.pop, mass: 1 })
  }, [progress, shouldAnimate, springs])
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(progress.value, 1),
    transform: [
      { scale: 0.75 + 0.25 * progress.value },
      { rotate: `${(progress.value - 1) * 30}deg` },
    ],
  }))
  return <Animated.View style={style}>{children}</Animated.View>
}

function SyntaxHighlightCopy({
  value,
  onCopied,
  className,
  onPress,
  ...props
}: SyntaxHighlightCopyProps) {
  const highlight = React.use(SyntaxHighlightContext)
  const setHasCornerCopy = highlight?.setHasCornerCopy
  const isInHeader = React.use(SyntaxHighlightHeaderContext)
  const isCorner = highlight?.variant === "well" && !isInHeader
  const [isCopied, setIsCopied] = React.useState(false)

  React.useEffect(() => {
    if (!isCorner || !setHasCornerCopy) return
    setHasCornerCopy(true)
    return () => setHasCornerCopy(false)
  }, [isCorner, setHasCornerCopy])

  React.useEffect(() => {
    if (!isCopied) return
    const timeout = setTimeout(() => setIsCopied(false), COPIED_MS)
    return () => clearTimeout(timeout)
  }, [isCopied])

  async function copy() {
    const text = value ?? highlight?.code ?? ""
    await Clipboard.setStringAsync(text)
    setIsCopied(true)
    AccessibilityInfo.announceForAccessibility("Copied to clipboard")
    onCopied?.(text)
  }

  return (
    <Button
      data-slot="syntax-highlight-copy"
      data-copied={isCopied}
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={isCopied ? "Copied" : "Copy code"}
      className={cn(
        isCorner ? cornerCopyClassName() : copyClassName(),
        className
      )}
      onPress={(event) => {
        onPress?.(event)
        void copy()
      }}
      {...props}
    >
      <TextStyle
        className={isCopied ? copiedIconClassName() : copyIconClassName()}
        eases
      >
        <CopyIconSwap key={isCopied ? "copied" : "copy"}>
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </CopyIconSwap>
      </TextStyle>
    </Button>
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

function renderToken(token: SyntaxToken, index: number) {
  if (token.kind === "plain" && !token.isStrong && !token.isEmphasis) {
    return token.content
  }
  return (
    <Text
      key={index}
      data-token={token.kind}
      // A plain join: token classes never clash, and a long file has
      // thousands of tokens to skip class merging for.
      className={[
        TOKEN_CLASS_NAMES[token.kind],
        token.isStrong ? strongClassName : "",
        token.isEmphasis ? emphasisClassName : "",
      ].join(" ")}
    >
      {token.content}
    </Text>
  )
}

/** A line's tokens in their colours, for parts that lay out their own rows. */
function SyntaxHighlightTokens({ tokens }: { tokens: readonly SyntaxToken[] }) {
  return <>{tokens.map(renderToken)}</>
}

type SyntaxHighlightContentProps = React.ComponentProps<typeof ScrollView> & {
  /** Fixed height for large, unwrapped files: only the lines on screen mount. */
  viewport?: SyntaxViewport
  /** Numbers each line. */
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
  /**
   * Overrides the code's text size and leading. React Native text doesn't
   * inherit from a view, so a caption-size block
   * (`text-(length:--density-text-12)`) says so here rather than on
   * `className`.
   */
  textClassName?: string
}

const contentClassName = cva("cn-syntax-highlight-content min-h-0 grow-0", {
  variants: {
    variant: {
      default: "",
      well: "cn-syntax-highlight-content-variant-well",
      plain: "cn-syntax-highlight-content-variant-plain",
    },
  },
})
const contentTextClassName = cva("cn-syntax-highlight-content-text")
// A line, or the first line of a well, ending before Copy in its corner.
const lineClassName = cva("cn-syntax-highlight-line flex-row")
const lineBeforeCopyClassName = cva(
  "cn-syntax-highlight-line cn-syntax-highlight-line-before-copy flex-row"
)

/**
 * True once `signal` (the text's length) has held still for 700ms, the
 * website's reveal role, while `active`: a stream that stalled, rather than
 * one still writing.
 */
function useStreamStalled(active: boolean, signal: number) {
  const [stalledAt, setStalledAt] = React.useState<number | null>(null)
  React.useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setStalledAt(signal), 700)
    return () => clearTimeout(timer)
  }, [active, signal])
  return active && stalledAt === signal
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
  textClassName,
  style,
  className,
  ...props
}: SyntaxHighlightContentProps) {
  const { lines, variant, hasCornerCopy } = useSyntaxHighlight()
  const textClass = cn(contentTextClassName(), textClassName)
  const fixed = !wrap && viewport && viewport.height > 0 ? viewport : undefined
  const { fontScale } = useWindowDimensions()
  const { lineHeight: leading } = useResolveClassNames(fixed ? textClass : "")
  // A row is as tall as the text's own line, at the system's text size.
  const lineHeight =
    fixed && (fixed.lineHeight || parseNumber(leading, 26) * fontScale)
  // A row height of the caller's own sets the text's line too, before the
  // system's scale, so one line never overlaps the next.
  const textLine = fixed?.lineHeight ? fixed.lineHeight / fontScale : undefined
  const [topLine, setTopLine] = React.useState(0)
  const offsetRef = React.useRef(0)
  React.useEffect(() => {
    if (lineHeight)
      setTopLine(Math.max(0, Math.floor(offsetRef.current / lineHeight)))
  }, [lineHeight])
  const lastLine = lines[lines.length - 1]
  const isStalled = useStreamStalled(
    streaming,
    streaming && lastLine
      ? lines.length * 1e6 +
          lastLine.tokens.reduce(
            (length, token) => length + token.content.length,
            0
          )
      : 0
  )
  const { start, end } = getSyntaxWindow(
    lines.length,
    topLine,
    fixed && lineHeight ? { height: fixed.height, lineHeight } : undefined
  )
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
    const digits = String(startLine + lines.length - 1).length

    return (
      <View
        data-slot="syntax-highlight-code"
        className="cn-syntax-highlight-code grow"
        style={
          lineHeight
            ? {
                paddingTop: start * lineHeight,
                paddingBottom: (lines.length - end) * lineHeight,
              }
            : undefined
        }
      >
        {(start === 0 && end === lines.length
          ? lines
          : lines.slice(start, end)
        ).map((line, index) => {
          const number = startLine + start + index
          const isHighlighted = highlighted.has(number)
          // The caret shows only once the code stalls.
          const hasCaret =
            isStalled && streaming && start + index === lines.length - 1
          const diff =
            line.diff ??
            (inserted.has(number)
              ? "inserted"
              : deleted.has(number)
                ? "deleted"
                : undefined)
          return (
            <View
              key={number}
              data-slot="syntax-highlight-line"
              style={lineHeight ? { height: lineHeight } : undefined}
              data-highlighted={isHighlighted}
              data-diff={diff}
              data-variant={variant}
              className={
                hasCornerCopy && start + index === 0
                  ? lineBeforeCopyClassName()
                  : lineClassName()
              }
            >
              {showLineNumbers ? (
                <Text
                  data-slot="syntax-highlight-line-number"
                  data-highlighted={isHighlighted}
                  data-diff={diff}
                  aria-hidden
                  importantForAccessibility="no"
                  selectable={false}
                  style={textLine ? { lineHeight: textLine } : undefined}
                  className="cn-syntax-highlight-line-number shrink-0"
                >
                  {/* Padded to the last number's width: every digit and space
                    is as wide as the next in a mono font. */}
                  {String(number).padStart(digits, " ")}
                </Text>
              ) : null}
              <Text
                data-slot="syntax-highlight-line-content"
                selectable
                numberOfLines={wrap ? undefined : 1}
                style={textLine ? { lineHeight: textLine } : undefined}
                className={cn(
                  "cn-syntax-highlight-line-content",
                  wrap ? "min-w-0 flex-1" : "shrink-0"
                )}
              >
                {line.tokens.length > 0
                  ? line.tokens.map(renderToken)
                  : hasCaret
                    ? null
                    : " "}
                {hasCaret ? (
                  <Text
                    data-slot="syntax-highlight-caret"
                    aria-hidden
                    importantForAccessibility="no"
                    className="cn-syntax-highlight-caret"
                  >
                    ▍
                  </Text>
                ) : null}
              </Text>
            </View>
          )
        })}
      </View>
    )
  }, [
    lines,
    start,
    end,
    lineHeight,
    textLine,
    showLineNumbers,
    startLine,
    highlightLines,
    insertedLines,
    deletedLines,
    wrap,
    streaming,
    hasCornerCopy,
  ])

  return (
    <TextStyle className={textClass}>
      <ScrollView
        data-slot="syntax-highlight-content"
        data-wrap={wrap}
        data-streaming={streaming}
        style={fixed ? [style, { height: fixed.height }] : style}
        onScroll={
          lineHeight
            ? (event) => {
                offsetRef.current = event.nativeEvent.contentOffset.y
                setTopLine(
                  Math.max(0, Math.floor(offsetRef.current / lineHeight))
                )
                onScroll?.(event)
              }
            : onScroll
        }
        scrollEventThrottle={fixed ? 16 : undefined}
        nestedScrollEnabled
        className={cn(contentClassName({ variant }), className)}
        {...props}
      >
        {wrap ? (
          rows
        ) : (
          <ScrollView
            horizontal
            nestedScrollEnabled
            // At least as wide as the panel, so a marked line's fill reaches
            // its edge when the code is narrower.
            contentContainerStyle={{ flexGrow: 1 }}
          >
            {rows}
          </ScrollView>
        )}
      </ScrollView>
    </TextStyle>
  )
}

export {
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

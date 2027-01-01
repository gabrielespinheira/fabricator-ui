"use client"

// File Diff: an edit the agent made to one file. The header names the file
// (folder in grey, the path giving way from its start) with its counts and
// five squares for the share; the body streams unified rows with both line
// numbers in soft green and red, coloured in the file's language, with the
// words that changed in a stronger tint, and folds away once the edit lands. Long unchanged runs fold into a row that opens in place.
// Files too large to show, binaries and failed edits keep to one row.
// Consecutive edits fold under one "Edited 3 files" line.
import * as React from "react"
import { FileTypeIcon } from "@fabricator-ui/icons/files"
import { cn } from "cn"

import { type AgentStatus } from "@/registry/bases/__base__/lib/agent-status-model"
import {
  type FileDiffChange,
  type FileDiffLine,
  type FileDiffRange,
  foldUnchangedLines,
  getFileDiffCounts,
  getFileDiffShare,
  getFileDiffWordChanges,
  highlightFileDiff,
  isFileDiffTooLarge,
  parsePatch,
  splitFilePath,
  splitTokensAtRanges,
  toSplitRows,
} from "@/registry/bases/__base__/lib/file-diff-model"
import { isMotionReduced } from "@/registry/bases/__base__/lib/motion-policy"
import {
  getCriticalSpring,
  isSpringAtRest,
  resolveSpring,
  type SpringState,
  stepSpring,
} from "@/registry/bases/__base__/lib/spring-model"
import {
  getLanguageFromFilename,
  type SyntaxToken,
} from "@/registry/bases/__base__/lib/syntax-highlight-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
} from "@/registry/bases/__base__/ui/agent-status"
import { Badge } from "@/registry/bases/__base__/ui/badge"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import { SyntaxHighlightTokens } from "@/registry/bases/__base__/ui/syntax-highlight"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type FileDiffStatus = "streaming" | "complete" | "error"
type FileDiffView = "unified" | "split"

const AGENT_STATUS: Record<FileDiffStatus, AgentStatus> = {
  streaming: "running",
  complete: "success",
  error: "error",
}

/** Split view needs room for two columns of code. */
const SPLIT_MIN_WIDTH = 720

const FileDiffGroupContext = React.createContext(false)

type FileDiffProps = Omit<React.ComponentProps<"div">, "children"> & {
  /** The file's path; read from `patch` when it has a header. */
  path?: string
  /** The edit as lines, or as a unified `patch` to parse. */
  lines?: readonly FileDiffLine[]
  patch?: string
  status?: FileDiffStatus
  /** Read from `patch` when it says; "modified" otherwise. */
  change?: FileDiffChange
  /** The path before a rename. */
  previousPath?: string
  /** Split shows old beside new where the diff is 720px wide or more. */
  view?: FileDiffView
  /** The file's language for the colours; read from its name by default. */
  language?: string
  /** Counts when the lines aren't sent, as for a file too large to show. */
  added?: number
  removed?: number
  /** A binary file shows one row with Open file. */
  binary?: boolean
  /** Why the edit failed: "The file changed since the agent read it." */
  error?: React.ReactNode
  onOpenFile?: () => void
  /** Folds to the header once the edit lands, unless opened by hand. */
  collapseOnComplete?: boolean
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function FileDiff({
  path: pathProp,
  lines: linesProp,
  patch,
  status = "complete",
  change: changeProp,
  previousPath: previousPathProp,
  view = "unified",
  language,
  added: addedProp,
  removed: removedProp,
  binary = false,
  error,
  onOpenFile,
  collapseOnComplete = true,
  open,
  defaultOpen,
  onOpenChange,
  className,
  ...props
}: FileDiffProps) {
  const isInGroup = React.use(FileDiffGroupContext)
  const parsed = React.useMemo(
    () => (patch === undefined ? undefined : parsePatch(patch)[0]),
    [patch]
  )
  const lines = linesProp ?? parsed?.lines ?? []
  const path = pathProp ?? parsed?.path ?? ""
  const change = changeProp ?? parsed?.change ?? "modified"
  const previousPath = previousPathProp ?? parsed?.previousPath
  const isBinary = binary || (parsed?.isBinary ?? false)
  const counts = getFileDiffCounts(lines)
  const added = addedProp ?? counts.added
  const removed = removedProp ?? counts.removed
  const isTooLarge = isFileDiffTooLarge({ added, removed })
  const hasRows = lines.length > 0 && !isTooLarge && !isBinary
  const hasBody = status !== "error" && hasRows
  const { name } = splitFilePath(path)

  const heading = (
    <>
      <FileTypeIcon
        name={name}
        kind="file"
        aria-hidden
        className="cn-file-diff-icon shrink-0"
      />
      {change === "renamed" && previousPath ? (
        <>
          <FileDiffPath path={previousPath} isPrevious />
          <IconPlaceholder
            aria-hidden
            lucide="ArrowRightIcon"
            tabler="IconArrowRight"
            hugeicons="ArrowRight01Icon"
            phosphor="ArrowRightIcon"
            remixicon="RiArrowRightLine"
            className="cn-file-diff-arrow shrink-0"
          />
          <span className="sr-only">renamed to</span>
        </>
      ) : null}
      <FileDiffPath path={path} isDeleted={change === "deleted"} />
      {change === "added" ? (
        <Badge variant="success" className="cn-file-diff-badge">
          New
        </Badge>
      ) : change === "deleted" ? (
        <Badge variant="error" className="cn-file-diff-badge">
          Deleted
        </Badge>
      ) : null}
    </>
  )

  const hasNote = isTooLarge || isBinary
  const end = (
    <span
      data-slot="file-diff-status"
      data-status={status}
      className={cn(
        "cn-file-diff-status ms-auto flex items-center",
        // A note gives way before the file's name; counts never do.
        hasNote ? "min-w-0" : "shrink-0"
      )}
    >
      {hasNote ? (
        <span className="cn-file-diff-note truncate">
          {isBinary ? (
            "Binary file"
          ) : (
            <>
              Too large to show
              <span className="cn-file-diff-note-count">
                {" · "}
                {(added + removed).toLocaleString("en-US")} lines changed
              </span>
            </>
          )}
        </span>
      ) : status === "error" ? null : (
        <FileDiffStats
          added={added}
          removed={removed}
          showShare={change === "modified" && !isInGroup}
        />
      )}
      {status === "streaming" ? (
        <>
          <AgentStatusIcon status="running" label="" />
          <span>Editing</span>
        </>
      ) : status === "error" ? (
        <>
          <AgentStatusIcon status="error" label="" />
          <span>Edit failed</span>
        </>
      ) : null}
    </span>
  )

  const openFile = onOpenFile ? (
    hasNote ? (
      <button
        type="button"
        data-slot="file-diff-open"
        className={cn(buttonVariants({ variant: "ghost", size: "xs" }))}
        onClick={onOpenFile}
      >
        Open file
      </button>
    ) : (
      <button
        type="button"
        data-slot="file-diff-open"
        aria-label={`Open ${name}`}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon-xs" }),
          "cn-file-diff-action"
        )}
        onClick={onOpenFile}
      >
        <IconPlaceholder
          lucide="ExternalLinkIcon"
          tabler="IconExternalLink"
          hugeicons="LinkSquare02Icon"
          phosphor="ArrowSquareOutIcon"
          remixicon="RiExternalLinkLine"
        />
      </button>
    )
  ) : null

  return (
    <AgentDisclosure
      data-slot="file-diff"
      data-change={change}
      data-in-group={isInGroup ? "" : undefined}
      status={AGENT_STATUS[status]}
      collapseOnComplete={collapseOnComplete}
      open={open}
      // A diff written line by line pushes the page about, so it stays shut
      // until the edit lands unless the person opens it.
      defaultOpen={defaultOpen ?? (!isInGroup && status !== "streaming")}
      onOpenChange={onOpenChange}
      className={cn("cn-file-diff @container/file-diff", className)}
      {...props}
    >
      <div
        data-slot="file-diff-header"
        className="cn-file-diff-header flex min-w-0 items-center"
      >
        {hasBody ? (
          <AgentDisclosureTrigger className="cn-file-diff-trigger flex-1">
            {heading}
            {end}
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        ) : (
          <div className="cn-file-diff-trigger flex min-w-0 flex-1 items-center">
            {heading}
            {end}
          </div>
        )}
        {openFile}
      </div>
      {status === "error" && error ? (
        <p data-slot="file-diff-error" className="cn-file-diff-error">
          {error}
        </p>
      ) : null}
      {hasBody ? (
        <AgentDisclosurePanel>
          <FileDiffContent
            lines={lines}
            language={language ?? getLanguageFromFilename(path) ?? undefined}
            view={view}
            isStreaming={status === "streaming"}
            aria-label={`Changes to ${name}`}
          />
        </AgentDisclosurePanel>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {status === "complete"
          ? `Edited ${name}: ${added} added, ${removed} removed`
          : status === "error"
            ? `Edit to ${name} failed`
            : ""}
      </span>
    </AgentDisclosure>
  )
}

/**
 * The folder in grey, then the name, as one run that loses its start: the
 * folder gives way first, then the name, so the extension always shows. The
 * name keeps up to 35% of the row before it truncates, so the row's notes
 * give way before it. A rename's old path gives way like a folder.
 */
function FileDiffPath({
  path,
  isDeleted = false,
  isPrevious = false,
}: {
  path: string
  isDeleted?: boolean
  isPrevious?: boolean
}) {
  const { directory, name } = splitFilePath(path)
  return (
    <span
      data-slot="file-diff-path"
      data-deleted={isDeleted ? "" : undefined}
      className="cn-file-diff-path min-w-0 shrink-[9999] truncate text-end [direction:rtl]"
      // The path is mono, so the name's width is its length in ch, plus the
      // ellipsis when a folder is cut.
      style={
        isPrevious
          ? undefined
          : {
              minWidth: `min(${name.length + (directory ? 1 : 0) + 0.25}ch, 35cqw)`,
            }
      }
    >
      <bdi>
        {directory ? (
          <span className="cn-file-diff-directory">{directory}</span>
        ) : null}
        <span className="cn-file-diff-name">{name}</span>
      </bdi>
    </span>
  )
}

type FileDiffStatsProps = Omit<React.ComponentProps<"span">, "children"> & {
  added: number
  removed: number
  /** Five squares for the share of added and removed lines. */
  showShare?: boolean
}

/** "+12 −4" in tabular figures, with five squares for the share. */
function FileDiffStats({
  added,
  removed,
  showShare = true,
  className,
  ...props
}: FileDiffStatsProps) {
  return (
    <span
      data-slot="file-diff-stats"
      className={cn(
        "cn-file-diff-stats flex shrink-0 items-center tabular-nums",
        className
      )}
      {...props}
    >
      <span className="sr-only">
        {added} {added === 1 ? "line" : "lines"} added, {removed} removed
      </span>
      {added > 0 ? (
        <span aria-hidden className="cn-file-diff-added">
          +{added}
        </span>
      ) : null}
      {removed > 0 ? (
        <span aria-hidden className="cn-file-diff-removed">
          −{removed}
        </span>
      ) : null}
      {showShare ? (
        <span aria-hidden className="cn-file-diff-share flex">
          {getFileDiffShare(added, removed).map((square, index) => (
            <span
              key={index}
              data-square={square}
              className="cn-file-diff-square"
            />
          ))}
        </span>
      ) : null}
    </span>
  )
}

type FileDiffContentProps = React.ComponentProps<"div"> & {
  lines: readonly FileDiffLine[]
  language?: string
  view?: FileDiffView
  /** Follows the end as rows arrive, unless the person scrolled up. */
  isStreaming?: boolean
}

/** True once the element is at least `width` wide. */
function useIsWiderThan(
  ref: React.RefObject<HTMLElement | null>,
  width: number,
  isEnabled: boolean
) {
  const [isWider, setIsWider] = React.useState(false)
  React.useLayoutEffect(() => {
    const element = ref.current
    if (!element || !isEnabled) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setIsWider(entry.contentRect.width >= width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, width, isEnabled])
  return isEnabled && isWider
}

/** The rows: unified, or old beside new where there's room. */
function FileDiffContent({
  lines,
  language,
  view = "unified",
  isStreaming = false,
  className,
  style,
  ...props
}: FileDiffContentProps) {
  const contentRef = React.useRef<HTMLDivElement>(null)
  const { follow, onScroll } = useFollowEnd(contentRef)
  const hasMounted = useHasMounted()
  const [openFolds, setOpenFolds] = React.useState<ReadonlySet<string>>(
    () => new Set()
  )
  const isSplit = useIsWiderThan(contentRef, SPLIT_MIN_WIDTH, view === "split")

  const tokens = React.useMemo(() => {
    const highlighted = highlightFileDiff(lines, language)
    const byLine = new Map<FileDiffLine, readonly SyntaxToken[]>()
    lines.forEach((line, index) => {
      const lineTokens = highlighted[index]
      if (lineTokens) byLine.set(line, lineTokens)
    })
    return byLine
  }, [lines, language])

  const rows = React.useMemo(
    () => foldUnchangedLines(lines, { isOpenEnded: isStreaming }),
    [lines, isStreaming]
  )
  const words = React.useMemo(() => getFileDiffWordChanges(lines), [lines])
  const lastNumber = lines.reduce(
    (largest, line) =>
      Math.max(largest, line.oldNumber ?? 0, line.newNumber ?? 0),
    0
  )

  React.useLayoutEffect(() => {
    if (isStreaming) follow()
  }, [lines, isStreaming, follow])

  // The fold's button goes away as it opens; focus stays in the rows.
  const openFold = (id: string) => {
    setOpenFolds((current) => new Set(current).add(id))
    contentRef.current?.focus({ preventScroll: true })
  }

  const shownLines = rows.flatMap((row) => {
    if (row.type === "fold") return openFolds.has(row.id) ? row.lines : []
    return [row.line]
  })

  return (
    <div
      ref={contentRef}
      data-slot="file-diff-content"
      data-view={isSplit ? "split" : "unified"}
      // Rows that arrive after the first paint rise in: streamed lines and
      // an opened fold's.
      data-animate={isStreaming || hasMounted}
      role="group"
      // A scrolling region must take focus, so keyboard users can scroll it.
      tabIndex={0}
      className={cn("cn-file-diff-content overflow-auto", className)}
      style={
        {
          "--file-diff-gutter": `${Math.max(2, String(lastNumber).length)}ch`,
          ...style,
        } as React.CSSProperties
      }
      onScroll={onScroll}
      {...props}
    >
      <div className="cn-file-diff-rows grid">
        {isSplit
          ? toSplitRows(shownLines).map((row, index) =>
              "gap" in row ? (
                <FileDiffGap key={row.gap} />
              ) : (
                <div
                  key={index}
                  data-slot="file-diff-split-row"
                  className="cn-file-diff-split-row grid grid-cols-2"
                >
                  <FileDiffSide
                    line={row.old}
                    side="old"
                    tokens={tokens}
                    words={words}
                  />
                  <FileDiffSide
                    line={row.new}
                    side="new"
                    tokens={tokens}
                    words={words}
                  />
                </div>
              )
            )
          : rows.map((row) => {
              if (row.type === "fold") {
                if (openFolds.has(row.id)) {
                  return row.lines.map((line) => (
                    <FileDiffRow
                      key={`${row.id}-${line.oldNumber}`}
                      line={line}
                      tokens={tokens.get(line) ?? []}
                      words={words.get(line)}
                    />
                  ))
                }
                return (
                  <button
                    key={row.id}
                    type="button"
                    data-slot="file-diff-fold"
                    className="cn-file-diff-fold flex items-center text-start"
                    onClick={() => openFold(row.id)}
                  >
                    <IconPlaceholder
                      aria-hidden
                      lucide="MoreHorizontalIcon"
                      tabler="IconDots"
                      hugeicons="MoreHorizontalCircle01Icon"
                      phosphor="DotsThreeOutlineIcon"
                      remixicon="RiMoreLine"
                    />
                    {row.lines.length} unchanged lines
                  </button>
                )
              }
              if (row.type === "gap") return <FileDiffGap key={row.id} />
              const { line } = row
              return (
                <FileDiffRow
                  key={`${line.kind}-${line.oldNumber}-${line.newNumber}`}
                  line={line}
                  tokens={tokens.get(line) ?? []}
                  words={words.get(line)}
                />
              )
            })}
      </div>
    </div>
  )
}

const SIGNS: Record<FileDiffLine["kind"], string> = {
  context: " ",
  added: "+",
  removed: "−",
  hunk: "",
}

/** Where the line numbers jump between two hunks. */
function FileDiffGap() {
  return (
    <div
      role="separator"
      aria-label="Skipped lines"
      data-slot="file-diff-gap"
      className="cn-file-diff-gap col-span-full"
    />
  )
}

/**
 * Glides a scroller to its end as rows arrive, on the follow spring damped
 * so it never overshoots. Each new row bends the glide instead of restarting
 * it, so a stream reads as one motion. A scroll up by the person stops it
 * until they come back to the end; Reduce Motion and motion off jump.
 */
function useFollowEnd(ref: React.RefObject<HTMLElement | null>) {
  const isFollowingRef = React.useRef(true)
  const lastTopRef = React.useRef(0)
  const frameRef = React.useRef(0)
  const stateRef = React.useRef<SpringState | null>(null)

  React.useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const follow = React.useCallback(() => {
    const element = ref.current
    if (!element || !isFollowingRef.current) return
    const getEnd = () => element.scrollHeight - element.clientHeight
    const style = getComputedStyle(element)
    const spring = resolveSpring(
      style.getPropertyValue("--motion-spring-follow"),
      style.getPropertyValue("--motion-scale")
    )
    if (!spring || isMotionReduced()) {
      element.scrollTop = getEnd()
      return
    }
    if (stateRef.current) return
    const critical = getCriticalSpring(spring)
    stateRef.current = { value: element.scrollTop, velocity: 0 }
    let last = performance.now()
    const tick = (now: number) => {
      const state = stateRef.current
      if (!state || !isFollowingRef.current) {
        stateRef.current = null
        return
      }
      const end = getEnd()
      const next = stepSpring(state, end, critical, (now - last) / 1000)
      last = now
      if (isSpringAtRest(next, end)) {
        element.scrollTop = end
        stateRef.current = null
        return
      }
      stateRef.current = next
      element.scrollTop = next.value
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
  }, [ref])

  const onScroll = React.useCallback((event: React.UIEvent<HTMLElement>) => {
    const element = event.currentTarget
    const isAtEnd =
      element.scrollHeight - element.scrollTop - element.clientHeight < 8
    if (isAtEnd) isFollowingRef.current = true
    else if (element.scrollTop < lastTopRef.current - 1) {
      isFollowingRef.current = false
    }
    lastTopRef.current = element.scrollTop
  }, [])

  return { follow, onScroll }
}

/** False on the first paint, so rows already there don't animate in. */
function useHasMounted() {
  const [hasMounted, setHasMounted] = React.useState(false)
  React.useEffect(() => setHasMounted(true), [])
  return hasMounted
}

type FileDiffCodeProps = {
  line: FileDiffLine
  tokens: readonly SyntaxToken[]
  /** The words that changed against the line this one replaces. */
  words?: readonly FileDiffRange[]
}

function FileDiffCode({ line, tokens, words }: FileDiffCodeProps) {
  const code =
    tokens.length === 0 ? (
      "\n"
    ) : words ? (
      splitTokensAtRanges(tokens, words).map((segment, index) =>
        segment.isChanged ? (
          <span key={index} className="cn-file-diff-word">
            <SyntaxHighlightTokens tokens={segment.tokens} />
          </span>
        ) : (
          <SyntaxHighlightTokens key={index} tokens={segment.tokens} />
        )
      )
    ) : (
      <SyntaxHighlightTokens tokens={tokens} />
    )
  if (line.kind === "added") {
    return <ins className="cn-file-diff-code min-w-0 flex-1">{code}</ins>
  }
  if (line.kind === "removed") {
    return <del className="cn-file-diff-code min-w-0 flex-1">{code}</del>
  }
  return <span className="cn-file-diff-code min-w-0 flex-1">{code}</span>
}

function FileDiffRow({ line, tokens, words }: FileDiffCodeProps) {
  return (
    <div
      data-slot="file-diff-line"
      data-kind={line.kind}
      className="cn-file-diff-line flex"
    >
      <span aria-hidden className="cn-file-diff-number shrink-0 text-end">
        {line.oldNumber}
      </span>
      <span aria-hidden className="cn-file-diff-number shrink-0 text-end">
        {line.newNumber}
      </span>
      <span aria-hidden className="cn-file-diff-sign shrink-0">
        {SIGNS[line.kind]}
      </span>
      <FileDiffCode line={line} tokens={tokens} words={words} />
    </div>
  )
}

function FileDiffSide({
  line,
  side,
  tokens,
  words,
}: {
  line: FileDiffLine | undefined
  side: "old" | "new"
  tokens: ReadonlyMap<FileDiffLine, readonly SyntaxToken[]>
  words: ReadonlyMap<FileDiffLine, readonly FileDiffRange[]>
}) {
  if (!line) {
    return <div data-kind="empty" className="cn-file-diff-line flex" />
  }
  return (
    <div
      data-slot="file-diff-line"
      data-kind={line.kind}
      className="cn-file-diff-line flex min-w-0"
    >
      <span aria-hidden className="cn-file-diff-number shrink-0 text-end">
        {side === "old" ? line.oldNumber : line.newNumber}
      </span>
      <span aria-hidden className="cn-file-diff-sign shrink-0">
        {SIGNS[line.kind]}
      </span>
      <FileDiffCode
        line={line}
        tokens={tokens.get(line) ?? []}
        words={words.get(line)}
      />
    </div>
  )
}

type FileDiffGroupProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** Replaces "Edited 3 files". */
  title?: React.ReactNode
  /** Adds "Review all" at the end of the header. */
  onReviewAll?: () => void
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function isFileDiffElement(
  child: React.ReactNode
): child is React.ReactElement<FileDiffProps> {
  return React.isValidElement(child) && child.type === FileDiff
}

function getElementCounts({ lines, patch, added, removed }: FileDiffProps) {
  const counts = getFileDiffCounts(
    lines ?? (patch === undefined ? [] : (parsePatch(patch)[0]?.lines ?? []))
  )
  return {
    added: added ?? counts.added,
    removed: removed ?? counts.removed,
  }
}

/** One turn's edits under one line, with the totals across them. */
function FileDiffGroup({
  title,
  onReviewAll,
  open,
  defaultOpen = true,
  onOpenChange,
  className,
  children,
  ...props
}: FileDiffGroupProps) {
  const diffs = React.Children.toArray(children).filter(isFileDiffElement)
  const isStreaming = diffs.some((diff) => diff.props.status === "streaming")
  const hasError = diffs.some((diff) => diff.props.status === "error")
  const totals = diffs.reduce(
    (sum, diff) => {
      const counts = getElementCounts(diff.props)
      return {
        added: sum.added + counts.added,
        removed: sum.removed + counts.removed,
      }
    },
    { added: 0, removed: 0 }
  )
  const count = diffs.length
  const noun = count === 1 ? "file" : "files"
  const status: AgentStatus = isStreaming
    ? "running"
    : hasError
      ? "error"
      : "success"

  return (
    <AgentDisclosure
      data-slot="file-diff-group"
      status={status}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("cn-file-diff", className)}
      {...props}
    >
      <div
        data-slot="file-diff-header"
        className="cn-file-diff-header flex min-w-0 items-center"
      >
        <AgentDisclosureTrigger className="cn-file-diff-trigger flex-1">
          <IconPlaceholder
            aria-hidden
            lucide="FileDiffIcon"
            tabler="IconFileDiff"
            hugeicons="FileEditIcon"
            phosphor="GitDiffIcon"
            remixicon="RiFileEditLine"
            className="cn-file-diff-group-icon shrink-0"
          />
          <span className="cn-file-diff-title min-w-0 truncate">
            {title ?? `${isStreaming ? "Editing" : "Edited"} ${count} ${noun}`}
          </span>
          <span className="cn-file-diff-status ms-auto flex shrink-0 items-center">
            {isStreaming ? <AgentStatusIcon status="running" /> : null}
            <FileDiffStats
              added={totals.added}
              removed={totals.removed}
              showShare={false}
            />
          </span>
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
        {onReviewAll ? (
          <button
            type="button"
            data-slot="file-diff-review-all"
            className={cn(buttonVariants({ variant: "ghost", size: "xs" }))}
            onClick={onReviewAll}
          >
            Review all
          </button>
        ) : null}
      </div>
      <AgentDisclosurePanel>
        <div
          data-slot="file-diff-group-body"
          className="cn-file-diff-group-body flex flex-col"
        >
          <FileDiffGroupContext.Provider value>
            {children}
          </FileDiffGroupContext.Provider>
        </div>
      </AgentDisclosurePanel>
    </AgentDisclosure>
  )
}

export {
  FileDiff,
  FileDiffContent,
  FileDiffPath,
  FileDiffGroup,
  FileDiffStats,
  type FileDiffLine,
  type FileDiffStatus,
  type FileDiffView,
}

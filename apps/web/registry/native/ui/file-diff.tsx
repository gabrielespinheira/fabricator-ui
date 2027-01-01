import * as React from "react"
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  FileDiffIcon,
  MoreHorizontalIcon,
} from "@fabricator-ui/icons-react-native"
import { FileTypeIcon } from "@fabricator-ui/icons-react-native/files"
import { cn } from "cn"
import {
  AccessibilityInfo,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
} from "react-native"
import Animated from "react-native-reanimated"

import { type AgentStatus } from "@/registry/fabricator/shared/lib/agent-status-model"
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
} from "@/registry/fabricator/shared/lib/file-diff-model"
import {
  getCriticalSpring,
  isSpringAtRest,
  type SpringState,
  stepSpring,
} from "@/registry/fabricator/shared/lib/spring-model"
import {
  getLanguageFromFilename,
  type SyntaxToken,
} from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import {
  useMotionSprings,
  useSurfaceAnimation,
} from "@/registry/native/lib/motion"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAgentCardRadius,
  useAuxiliaryIconSize,
  useHasMounted,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import { SyntaxHighlightTokens } from "@/registry/native/ui/syntax-highlight"
import { Text, TextStyle } from "@/registry/native/ui/text"

// File Diff: an edit the agent made to one file. The header names the file
// (folder in grey, the path giving way from its start) with its counts and
// five squares for the share; the body streams unified rows with both line
// numbers in soft green and red, coloured in the file's language, with the
// words that changed in a stronger tint, and folds away once the edit lands. Long unchanged runs fold into a row that opens in place. A
// narrow container always shows unified rows.

type FileDiffView = "unified" | "split"
type FileDiffStatus = "streaming" | "complete" | "error"

const AGENT_STATUS: Record<FileDiffStatus, AgentStatus> = {
  streaming: "running",
  complete: "success",
  error: "error",
}

const FileDiffGroupContext = React.createContext(false)

type FileDiffProps = Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The file's path; read from `patch` when it has a header. */
  path?: string
  /** The edit as lines, or as a unified `patch` to parse. */
  lines?: readonly FileDiffLine[]
  patch?: string
  view?: FileDiffView
  status?: FileDiffStatus
  /** Read from `patch` when it says; "modified" otherwise. */
  change?: FileDiffChange
  /** The path before a rename. */
  previousPath?: string
  /** The file's language for the colours; read from its name by default. */
  language?: string
  /** Counts when the lines aren't sent, as for a file too large to show. */
  added?: number
  removed?: number
  /** A binary file shows one row with Open file. */
  binary?: boolean
  /** Why the edit failed: "The file changed since the agent read it." */
  error?: string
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
  view,
  status = "complete",
  change: changeProp,
  previousPath: previousPathProp,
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
  const corners = useAgentCardRadius()
  const separatorSize = useAuxiliaryIconSize(14)
  const iconSize = useIconSize()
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
  const hasNote = isTooLarge || isBinary
  const hasBody = status !== "error" && lines.length > 0 && !hasNote
  const { name } = splitFilePath(path)

  const settledMessage =
    status === "complete"
      ? `Edited ${name}: ${added} added, ${removed} removed`
      : status === "error"
        ? `Edit to ${name} failed`
        : undefined
  React.useEffect(() => {
    if (settledMessage) {
      AccessibilityInfo.announceForAccessibility(settledMessage)
    }
  }, [settledMessage])

  const row = (
    <>
      <View aria-hidden className="cn-file-diff-icon shrink-0">
        <FileTypeIcon name={name} kind="file" size={iconSize} />
      </View>
      {change === "renamed" && previousPath ? (
        <>
          <FileDiffPath path={previousPath} isPrevious />
          <TextStyle className="cn-file-diff-arrow">
            <ArrowRightIcon size={separatorSize} />
          </TextStyle>
        </>
      ) : null}
      <FileDiffPath path={path} isDeleted={change === "deleted"} />
      {change === "added" ? (
        <Badge variant="success" className="cn-file-diff-badge self-center">
          New
        </Badge>
      ) : change === "deleted" ? (
        <Badge variant="error" className="cn-file-diff-badge self-center">
          Deleted
        </Badge>
      ) : null}
      <View
        data-slot="file-diff-status"
        className={cn(
          "cn-file-diff-status ms-auto flex-row items-center",
          hasNote ? "min-w-0 shrink" : "shrink-0"
        )}
      >
        {hasNote ? (
          <Text numberOfLines={1} className="cn-file-diff-note">
            {isBinary ? "Binary file" : "Too large to show"}
          </Text>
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
            <Text className="cn-file-diff-status-text">Editing</Text>
          </>
        ) : status === "error" ? (
          <>
            <AgentStatusIcon status="error" label="" />
            <Text className="cn-file-diff-status-text" data-status="error">
              Edit failed
            </Text>
          </>
        ) : null}
      </View>
    </>
  )

  const openIconSize = useAuxiliaryIconSize(12)
  return (
    <AgentDisclosure
      data-slot="file-diff"
      data-change={change}
      data-in-group={isInGroup}
      status={AGENT_STATUS[status]}
      collapseOnComplete={collapseOnComplete}
      open={open}
      // A diff written line by line pushes the page about, so it stays shut
      // until the edit lands unless the person opens it.
      defaultOpen={defaultOpen ?? (!isInGroup && status !== "streaming")}
      onOpenChange={onOpenChange}
      className={cn("cn-file-diff", className)}
      {...props}
      style={[{ borderRadius: isInGroup ? 0 : corners.card }, props.style]}
    >
      <View
        data-slot="file-diff-header"
        data-in-group={isInGroup}
        className="cn-file-diff-header min-w-0 flex-row items-center"
      >
        {hasBody ? (
          <AgentDisclosureTrigger
            accessibilityLabel={path}
            className="cn-file-diff-trigger flex-1"
            style={{ borderRadius: corners.row }}
          >
            {row}
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        ) : (
          <View
            className="cn-file-diff-trigger min-w-0 flex-1 flex-row items-center"
            style={{ borderRadius: corners.row }}
          >
            {row}
          </View>
        )}
        {onOpenFile ? (
          hasNote ? (
            <Button
              data-slot="file-diff-open"
              variant="ghost"
              size="xs"
              onPress={onOpenFile}
            >
              Open file
            </Button>
          ) : (
            <Button
              data-slot="file-diff-open"
              variant="ghost"
              size="icon-xs"
              accessibilityLabel={`Open ${name}`}
              className="cn-file-diff-action"
              onPress={onOpenFile}
            >
              <ExternalLinkIcon size={openIconSize} />
            </Button>
          )
        ) : null}
      </View>
      {status === "error" && error ? (
        <Text data-slot="file-diff-error" className="cn-file-diff-error">
          {error}
        </Text>
      ) : null}
      {hasBody ? (
        <AgentDisclosurePanel>
          <FileDiffContent
            view={view}
            lines={lines}
            language={language ?? getLanguageFromFilename(path) ?? undefined}
            isStreaming={status === "streaming"}
            accessibilityLabel={`Changes to ${name}`}
          />
        </AgentDisclosurePanel>
      ) : null}
    </AgentDisclosure>
  )
}

/** The folder in grey, then the name; the folder gives way first. */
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
  // The folder and the name are Texts of their own: the context gives both
  // the caption mono. A renamed file's old path is cut before its new one.
  return (
    <TextStyle className="cn-file-diff-path">
      <Text
        data-slot="file-diff-path"
        numberOfLines={1}
        ellipsizeMode="head"
        className={isPrevious ? "shrink-[50]" : "shrink"}
      >
        {directory ? (
          <Text className="cn-file-diff-directory">{directory}</Text>
        ) : null}
        <Text data-deleted={isDeleted} className="cn-file-diff-name">
          {name}
        </Text>
      </Text>
    </TextStyle>
  )
}

type FileDiffStatsProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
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
    <View
      data-slot="file-diff-stats"
      accessible
      accessibilityLabel={`${added} ${added === 1 ? "line" : "lines"} added, ${removed} removed`}
      className={cn(
        "cn-file-diff-stats shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {added > 0 ? (
        <Text className="cn-file-diff-added tabular-nums">+{added}</Text>
      ) : null}
      {removed > 0 ? (
        <Text className="cn-file-diff-removed tabular-nums">−{removed}</Text>
      ) : null}
      {showShare ? (
        <View className="cn-file-diff-share flex-row">
          {getFileDiffShare(added, removed).map((square, index) => (
            <View
              key={index}
              data-square={square}
              className="cn-file-diff-square"
            />
          ))}
        </View>
      ) : null}
    </View>
  )
}

type FileDiffContentProps = React.ComponentProps<typeof ScrollView> & {
  lines: readonly FileDiffLine[]
  language?: string
  /** Follows the end as rows arrive, unless the person scrolled up. */
  view?: FileDiffView
  isStreaming?: boolean
}

const SIGNS: Record<FileDiffLine["kind"], string> = {
  context: " ",
  added: "+",
  removed: "−",
  hunk: "",
}

/** The rows, unified; long lines wrap. */
function FileDiffContent({
  lines,
  language,
  view,
  onLayout,
  isStreaming = false,
  className,
  ...props
}: FileDiffContentProps) {
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [isWide, setIsWide] = React.useState(false)
  const isSplit = view === "split" && isWide
  const followEnd = useFollowEnd(scrollRef, isStreaming)
  const [openFolds, setOpenFolds] = React.useState<ReadonlySet<string>>(
    () => new Set()
  )
  const iconSize = useIconSize()
  // Rows that arrive after the first paint (streamed, or out of an opened
  // fold) rise 4px and fade in on the move timing.
  const { entering } = useSurfaceAnimation("move", { translateY: 4, scale: 1 })
  const hasMounted = useHasMounted()
  const rowEntering = isStreaming || hasMounted ? entering : undefined

  const tokens = React.useMemo(() => {
    const highlighted = highlightFileDiff(lines, language)
    return new Map(lines.map((line, index) => [line, highlighted[index]]))
  }, [lines, language])
  const rows = React.useMemo(
    () => foldUnchangedLines(lines, { isOpenEnded: isStreaming }),
    [lines, isStreaming]
  )
  const words = React.useMemo(() => getFileDiffWordChanges(lines), [lines])
  const gutter = String(
    lines.reduce(
      (largest, line) =>
        Math.max(largest, line.oldNumber ?? 0, line.newNumber ?? 0),
      0
    )
  ).length

  return (
    <ScrollView
      ref={scrollRef}
      data-slot="file-diff-content"
      nestedScrollEnabled
      className={cn("cn-file-diff-content", className)}
      scrollEventThrottle={16}
      {...followEnd}
      data-view={isSplit ? "split" : "unified"}
      onLayout={(event) => {
        setIsWide(event.nativeEvent.layout.width >= 720)
        followEnd.onLayout(event)
        onLayout?.(event)
      }}
      {...props}
    >
      {/* Tokens are Texts of their own: this gives them the mono code text,
          as Syntax Highlight's content does. */}
      <TextStyle className="cn-file-diff-content-text">
        {isSplit
          ? toSplitRows(lines).map((row) => {
              if ("gap" in row)
                return (
                  <View
                    key={row.gap}
                    data-slot="file-diff-gap"
                    className="cn-file-diff-gap"
                  />
                )
              return (
                <View
                  key={`${row.old?.oldNumber}-${row.new?.newNumber}`}
                  data-slot="file-diff-split-row"
                  className="flex-row"
                >
                  {[row.old, row.new].map((line, side) => (
                    <View key={side} className="min-w-0 flex-1">
                      {line && (
                        <FileDiffRow
                          line={line}
                          gutter={gutter}
                          tokens={tokens.get(line) ?? []}
                          words={words.get(line)}
                          entering={rowEntering}
                        />
                      )}
                    </View>
                  ))}
                </View>
              )
            })
          : rows.map((row) => {
              if (row.type === "fold") {
                if (openFolds.has(row.id)) {
                  return row.lines.map((line) => (
                    <FileDiffRow
                      key={`${row.id}-${line.oldNumber}`}
                      line={line}
                      tokens={tokens.get(line) ?? []}
                      words={words.get(line)}
                      gutter={gutter}
                      entering={rowEntering}
                    />
                  ))
                }
                return (
                  <Animated.View key={row.id} entering={rowEntering}>
                    <Pressable
                      role="button"
                      data-slot="file-diff-fold"
                      className="cn-file-diff-fold flex-row items-center"
                      onPress={() =>
                        setOpenFolds((current) => new Set(current).add(row.id))
                      }
                    >
                      <TextStyle className="cn-file-diff-fold-text">
                        <MoreHorizontalIcon size={iconSize - 2} />
                      </TextStyle>
                      <Text className="cn-file-diff-fold-text">
                        {row.lines.length} unchanged lines
                      </Text>
                    </Pressable>
                  </Animated.View>
                )
              }
              // Hunk headers never show; a short band marks where the line
              // numbers jump between two hunks.
              if (row.type === "gap") {
                return (
                  <View
                    key={row.id}
                    role="separator"
                    aria-label="Skipped lines"
                    data-slot="file-diff-gap"
                    className="cn-file-diff-gap"
                  />
                )
              }
              const { line } = row
              return (
                <FileDiffRow
                  key={`${line.kind}-${line.oldNumber}-${line.newNumber}`}
                  line={line}
                  tokens={tokens.get(line) ?? []}
                  words={words.get(line)}
                  gutter={gutter}
                  entering={rowEntering}
                />
              )
            })}
      </TextStyle>
    </ScrollView>
  )
}

/**
 * Glides the rows to their end as they arrive, on the follow spring damped so
 * it never overshoots. Each new row bends the glide instead of restarting it,
 * so a stream reads as one motion. A scroll up by the person stops it until
 * they come back to the end; Reduce Motion and motion off jump.
 */
function useFollowEnd(
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>,
  isStreaming: boolean
) {
  const { springs, isReduced } = useMotionSprings()
  const isFollowingRef = React.useRef(true)
  const metricsRef = React.useRef({ top: 0, content: 0, layout: 0 })
  const stateRef = React.useRef<SpringState | null>(null)
  const frameRef = React.useRef(0)

  React.useEffect(() => () => cancelAnimationFrame(frameRef.current), [])

  const getEnd = () => {
    const { content, layout } = metricsRef.current
    return Math.max(0, content - layout)
  }

  const follow = () => {
    const scroll = scrollRef.current
    if (!scroll || !isStreaming || !isFollowingRef.current) return
    if (!springs || isReduced) {
      scroll.scrollToEnd({ animated: false })
      return
    }
    if (stateRef.current) return
    const spring = getCriticalSpring(springs.follow)
    stateRef.current = { value: metricsRef.current.top, velocity: 0 }
    let last = performance.now()
    const tick = (now: number) => {
      const state = stateRef.current
      if (!state || !isFollowingRef.current) {
        stateRef.current = null
        return
      }
      const end = getEnd()
      const next = stepSpring(state, end, spring, (now - last) / 1000)
      last = now
      const isDone = isSpringAtRest(next, end)
      stateRef.current = isDone ? null : next
      scrollRef.current?.scrollTo({
        y: isDone ? end : next.value,
        animated: false,
      })
      if (!isDone) frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
  }

  return {
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } =
        event.nativeEvent
      const isAtEnd =
        contentSize.height - contentOffset.y - layoutMeasurement.height < 8
      if (isAtEnd) isFollowingRef.current = true
      else if (contentOffset.y < metricsRef.current.top - 1) {
        isFollowingRef.current = false
      }
      metricsRef.current.top = contentOffset.y
    },
    onLayout: (event: LayoutChangeEvent) => {
      metricsRef.current.layout = event.nativeEvent.layout.height
    },
    onContentSizeChange: (_width: number, height: number) => {
      metricsRef.current.content = height
      follow()
    },
  }
}

function FileDiffRow({
  line,
  tokens,
  words,
  gutter,
  entering,
}: {
  line: FileDiffLine
  tokens: readonly SyntaxToken[]
  /** The words that changed against the line this one replaces. */
  words?: readonly FileDiffRange[]
  gutter: number
  entering: ReturnType<typeof useSurfaceAnimation>["entering"]
}) {
  const number = (value: number | undefined) =>
    String(value ?? "").padStart(gutter, " ")
  return (
    <Animated.View
      entering={entering}
      data-slot="file-diff-line"
      data-kind={line.kind}
      accessibilityLabel={
        line.kind === "added"
          ? `Added: ${line.content}`
          : line.kind === "removed"
            ? `Removed: ${line.content}`
            : undefined
      }
      className="cn-file-diff-line flex-row"
    >
      <Text aria-hidden data-kind={line.kind} className="cn-file-diff-number">
        {number(line.oldNumber)} {number(line.newNumber)}
      </Text>
      <Text aria-hidden data-kind={line.kind} className="cn-file-diff-sign">
        {SIGNS[line.kind]}
      </Text>
      <Text className="cn-file-diff-code min-w-0 flex-1">
        {tokens.length === 0 ? (
          " "
        ) : words ? (
          splitTokensAtRanges(tokens, words).map((segment, index) =>
            segment.isChanged ? (
              <Text
                key={index}
                data-kind={line.kind}
                className="cn-file-diff-word"
              >
                <SyntaxHighlightTokens tokens={segment.tokens} />
              </Text>
            ) : (
              <SyntaxHighlightTokens key={index} tokens={segment.tokens} />
            )
          )
        ) : (
          <SyntaxHighlightTokens tokens={tokens} />
        )}
      </Text>
    </Animated.View>
  )
}

type FileDiffGroupProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  children?: React.ReactNode
  /** Replaces "Edited 3 files". */
  title?: string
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
  const iconSize = useIconSize()
  const corners = useAgentCardRadius()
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
      style={[{ borderRadius: corners.card }, props.style]}
    >
      <View
        data-slot="file-diff-header"
        className="cn-file-diff-header min-w-0 flex-row items-center"
      >
        <AgentDisclosureTrigger
          className="cn-file-diff-trigger flex-1"
          style={{ borderRadius: corners.row }}
        >
          <TextStyle className="cn-file-diff-group-icon">
            <FileDiffIcon size={iconSize} />
          </TextStyle>
          <Text numberOfLines={1} className="cn-file-diff-title min-w-0 shrink">
            {title ?? `${isStreaming ? "Editing" : "Edited"} ${count} ${noun}`}
          </Text>
          <View className="cn-file-diff-status ms-auto shrink-0 flex-row items-center">
            {isStreaming ? <AgentStatusIcon status="running" /> : null}
            <FileDiffStats
              added={totals.added}
              removed={totals.removed}
              showShare={false}
            />
          </View>
          <AgentDisclosureChevron />
        </AgentDisclosureTrigger>
        {onReviewAll ? (
          <Button
            data-slot="file-diff-review-all"
            variant="ghost"
            size="xs"
            onPress={onReviewAll}
          >
            Review all
          </Button>
        ) : null}
      </View>
      <AgentDisclosurePanel>
        <View
          data-slot="file-diff-group-body"
          className="cn-file-diff-group-body"
        >
          <FileDiffGroupContext value>{children}</FileDiffGroupContext>
        </View>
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

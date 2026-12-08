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
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native"

import { type AgentStatus } from "@/registry/fabricator/shared/lib/agent-status"
import {
  foldUnchangedLines,
  getFileDiffCounts,
  getFileDiffShare,
  highlightFileDiff,
  isFileDiffTooLarge,
  parsePatch,
  splitFilePath,
  type FileDiffChange,
  type FileDiffLine,
} from "@/registry/fabricator/shared/lib/file-diff-model"
import {
  getLanguageFromFilename,
  type SyntaxToken,
} from "@/registry/fabricator/shared/lib/syntax-highlight-model"
import {
  AgentDisclosure,
  AgentDisclosureChevron,
  AgentDisclosurePanel,
  AgentDisclosureTrigger,
  AgentStatusIcon,
  useAuxiliaryIconSize,
  useIconSize,
} from "@/registry/native/ui/agent-status"
import { Badge } from "@/registry/native/ui/badge"
import { Button } from "@/registry/native/ui/button"
import { SyntaxHighlightTokens } from "@/registry/native/ui/syntax-highlight"
import { Text, TextStyle } from "@/registry/native/ui/text"

// File Diff: an edit the agent made to one file. The header names the file
// (folder in grey, the name kept whole) with its counts and five squares for
// the share; the body streams unified rows with both line numbers in soft
// green and red, coloured in the file's language, and folds away once the
// edit lands. Long unchanged runs fold into a row that opens in place. A
// phone has no room for split view, so rows are unified and wrap.

type FileDiffStatus = "streaming" | "complete" | "error"

const AGENT_STATUS: Record<FileDiffStatus, AgentStatus> = {
  streaming: "running",
  complete: "success",
  error: "error",
}

// Uniwind's font-mono is Menlo, which Android doesn't have.
const ANDROID_MONO =
  Platform.OS === "android" ? { fontFamily: "monospace" } : undefined

const FileDiffGroupContext = React.createContext(false)

type FileDiffProps = Omit<React.ComponentProps<typeof View>, "children"> & {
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
          <FileDiffPath path={previousPath} />
          <TextStyle className="cn-file-diff-arrow">
            <ArrowRightIcon size={iconSize - 2} />
          </TextStyle>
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
      defaultOpen={defaultOpen ?? !isInGroup}
      onOpenChange={onOpenChange}
      className={cn("cn-file-diff", className)}
      {...props}
    >
      <View
        data-slot="file-diff-header"
        className="cn-file-diff-header min-w-0 flex-row items-center"
      >
        {hasBody ? (
          <AgentDisclosureTrigger
            accessibilityLabel={path}
            className="cn-file-diff-trigger flex-1"
          >
            {row}
            <AgentDisclosureChevron />
          </AgentDisclosureTrigger>
        ) : (
          <View className="cn-file-diff-trigger min-w-0 flex-1 flex-row items-center">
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
}: {
  path: string
  isDeleted?: boolean
}) {
  const { directory, name } = splitFilePath(path)
  return (
    <Text
      data-slot="file-diff-path"
      numberOfLines={1}
      ellipsizeMode="head"
      className="cn-file-diff-path shrink"
      style={ANDROID_MONO}
    >
      {directory ? (
        <Text className="cn-file-diff-directory">{directory}</Text>
      ) : null}
      <Text data-deleted={isDeleted} className="cn-file-diff-name">
        {name}
      </Text>
    </Text>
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
      accessibilityLabel={`${added} lines added, ${removed} removed`}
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
  isStreaming = false,
  className,
  ...props
}: FileDiffContentProps) {
  const scrollRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null)
  const isFollowingRef = React.useRef(true)
  const [openFolds, setOpenFolds] = React.useState<ReadonlySet<string>>(
    () => new Set()
  )
  const iconSize = useIconSize()

  const tokens = React.useMemo(() => {
    const highlighted = highlightFileDiff(lines, language)
    return new Map(lines.map((line, index) => [line, highlighted[index]]))
  }, [lines, language])
  const rows = React.useMemo(() => foldUnchangedLines(lines), [lines])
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
      onScroll={(event) => {
        const { contentOffset, contentSize, layoutMeasurement } =
          event.nativeEvent
        isFollowingRef.current =
          contentSize.height - contentOffset.y - layoutMeasurement.height < 8
      }}
      scrollEventThrottle={64}
      onContentSizeChange={() => {
        if (isStreaming && isFollowingRef.current) {
          scrollRef.current?.scrollToEnd({ animated: false })
        }
      }}
      {...props}
    >
      {rows.map((row) => {
        if (row.type === "fold") {
          if (openFolds.has(row.id)) {
            return row.lines.map((line) => (
              <FileDiffRow
                key={`${row.id}-${line.oldNumber}`}
                line={line}
                tokens={tokens.get(line) ?? []}
                gutter={gutter}
              />
            ))
          }
          return (
            <Pressable
              key={row.id}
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
          )
        }
        const { line } = row
        if (line.kind === "hunk") {
          return (
            <Text
              key={line.content}
              data-slot="file-diff-hunk"
              numberOfLines={1}
              className="cn-file-diff-hunk"
              style={ANDROID_MONO}
            >
              {line.content}
            </Text>
          )
        }
        return (
          <FileDiffRow
            key={`${line.kind}-${line.oldNumber}-${line.newNumber}`}
            line={line}
            tokens={tokens.get(line) ?? []}
            gutter={gutter}
          />
        )
      })}
    </ScrollView>
  )
}

function FileDiffRow({
  line,
  tokens,
  gutter,
}: {
  line: FileDiffLine
  tokens: readonly SyntaxToken[]
  gutter: number
}) {
  const number = (value: number | undefined) =>
    String(value ?? "").padStart(gutter, " ")
  return (
    <View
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
      <Text
        aria-hidden
        data-kind={line.kind}
        className="cn-file-diff-number"
        style={ANDROID_MONO}
      >
        {number(line.oldNumber)} {number(line.newNumber)}
      </Text>
      <Text
        aria-hidden
        data-kind={line.kind}
        className="cn-file-diff-sign"
        style={ANDROID_MONO}
      >
        {SIGNS[line.kind]}
      </Text>
      <Text className="cn-file-diff-code min-w-0 flex-1" style={ANDROID_MONO}>
        {tokens.length > 0 ? <SyntaxHighlightTokens tokens={tokens} /> : " "}
      </Text>
    </View>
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
      <View
        data-slot="file-diff-header"
        className="cn-file-diff-header min-w-0 flex-row items-center"
      >
        <AgentDisclosureTrigger className="cn-file-diff-trigger flex-1">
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
  FileDiffGroup,
  FileDiffStats,
  type FileDiffLine,
  type FileDiffStatus,
}

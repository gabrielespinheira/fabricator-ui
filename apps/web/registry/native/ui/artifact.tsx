// Artifact: the frame a chat component draws in, named by its title, with a
// pager across versions and the moves a host offers (panel, full screen). Its
// content box keeps one size from the first moment to the last: while there
// is nothing to draw, the box says why in its middle ("2nd in line",
// "Generating 40%", or what failed, with Try again). A picture or a film is
// its own surface; anything else sits on a card. A denied call is one line,
// since there is nothing to show.
//
// Spread `useChatComponent()` onto Artifact and every part wires itself; or
// pass the props by hand, outside a chat.
import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  MaximizeIcon,
  PanelBottomIcon,
} from "@fabricator-ui/icons-react-native"
import { cn } from "cn"
import { View } from "react-native"
import Animated from "react-native-reanimated"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/fabricator/shared/lib/agent-status-model"
import type {
  ChatComponentDisplay,
  ChatComponentProgress,
  ChatComponentSize,
} from "@/registry/fabricator/shared/lib/chat-component-model"
import { AgentStatusIcon } from "@/registry/native/ui/agent-status"
import { Button } from "@/registry/native/ui/button"
import type { ChatComponentArtifact } from "@/registry/native/ui/chat-component"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Text, TextStyle } from "@/registry/native/ui/text"

type ArtifactContextValue = {
  status?: AgentStatus
  progress?: ChatComponentProgress
  error?: { message: string; code?: string }
  approval?: "requested" | "approved" | "denied"
  /** Waiting for the person's answer. */
  waiting: boolean
  aspectRatio?: string
  height?: number
  title?: string
  display: ChatComponentDisplay
  displays: readonly ChatComponentDisplay[]
  artifact?: ChatComponentArtifact
  open?: (display: Exclude<ChatComponentDisplay, "inline">) => void
  close?: () => void
  retry?: () => void
  variant: "card" | "plain"
  /** The content box says the call's state, so nothing else repeats it. */
  isStateShown: boolean
  /** Called by the box that says it; returns the undo. */
  showState: () => () => void
}

const ArtifactContext = React.createContext<ArtifactContextValue | null>(null)

function useArtifact(part: string) {
  const context = React.use(ArtifactContext)
  if (!context) throw new Error(`<${part}> must be inside <Artifact>.`)
  return context
}

/** Whether the work is under way: the title pulses and the content holds its size. */
const isLive = (status?: AgentStatus) =>
  status === "pending" || status === "running"

/** "16:9" or "16 / 9" as React Native's ratio. */
function toAspectRatio(value: string | undefined) {
  if (!value) return undefined
  const [width, height] = value.split(/[:/]/).map((part) => Number(part.trim()))
  if (!width || !height) return undefined
  return width / height
}

// ── Root ────────────────────────────────────────────────────────────────────

type ArtifactProps = Omit<
  React.ComponentProps<typeof View>,
  "id" | "children"
> & {
  status?: AgentStatus
  /**
   * `compact` for a line-height card in a list; or a chat component's size,
   * as spread from `useChatComponent()`, whose aspect ratio the content keeps.
   */
  size?: "compact" | "default" | ChatComponentSize
  /** Reserves the content box while the work runs, so nothing shifts. */
  aspectRatio?: string
  /**
   * `plain` when the content is its own surface, a picture or a film: the
   * default with an aspect ratio. `card` for the rest.
   */
  variant?: "card" | "plain"
  display?: ChatComponentDisplay
  displays?: readonly ChatComponentDisplay[]
  progress?: ChatComponentProgress
  error?: { message: string; code?: string }
  approval?: "requested" | "approved" | "denied"
  artifact?: ChatComponentArtifact
  open?: (display: Exclude<ChatComponentDisplay, "inline">) => void
  close?: () => void
  retry?: () => void
  /** The title, when the definition's isn't the one to show. */
  title?: string
  // What `useChatComponent()` also carries; the card reads what it needs.
  id?: string
  definition?: { title?: string; mode?: string }
  respond?: unknown
  input?: unknown
  inputComplete?: boolean
  name?: string
  server?: string
  output?: unknown
  invalid?: string
  text?: string
  send?: unknown
  draft?: unknown
  setPlaying?: unknown
  children?: React.ReactNode
}

/** A group named by its title. */
function Artifact({
  status,
  size = "default",
  aspectRatio: aspectRatioProp,
  variant: variantProp,
  display = "inline",
  displays = ["inline"],
  progress,
  error,
  approval,
  artifact,
  open,
  close,
  retry,
  title,
  definition,
  respond,
  // The rest of a chat component's props stay off the view.
  id: _id,
  input: _input,
  inputComplete: _inputComplete,
  name: _name,
  server: _server,
  output: _output,
  invalid: _invalid,
  text: _text,
  send: _send,
  draft: _draft,
  setPlaying: _setPlaying,
  className,
  children,
  ...props
}: ArtifactProps) {
  const sizeObject = typeof size === "object" ? size : undefined
  const sizeName = typeof size === "string" ? size : "default"
  const name = title ?? definition?.title
  const aspectRatio = aspectRatioProp ?? sizeObject?.aspectRatio
  const variant =
    variantProp ?? (aspectRatio && sizeName !== "compact" ? "plain" : "card")
  const [stateBoxes, setStateBoxes] = React.useState(0)
  const showState = React.useCallback(() => {
    setStateBoxes((count) => count + 1)
    return () => setStateBoxes((count) => count - 1)
  }, [])
  const isStateShown = stateBoxes > 0
  const value = React.useMemo<ArtifactContextValue>(
    () => ({
      status,
      progress,
      error,
      approval,
      waiting: respond !== undefined && definition?.mode === "ask",
      aspectRatio,
      height: sizeObject?.height,
      title: name,
      display,
      displays,
      artifact,
      open,
      close,
      retry,
      variant,
      isStateShown,
      showState,
    }),
    [
      status,
      progress,
      error,
      approval,
      respond,
      definition,
      aspectRatio,
      sizeObject?.height,
      name,
      display,
      displays,
      artifact,
      open,
      close,
      retry,
      variant,
      isStateShown,
      showState,
    ]
  )
  return (
    <ArtifactContext value={value}>
      <View
        role="group"
        accessibilityLabel={name}
        data-slot="artifact"
        data-size={sizeName}
        data-variant={variant}
        data-status={status}
        data-display={display}
        data-live={isLive(status)}
        className={cn("cn-artifact min-w-0 flex-col", className)}
        {...props}
      >
        <TextStyle className="cn-artifact-text">{children}</TextStyle>
      </View>
    </ArtifactContext>
  )
}

// ── Header ──────────────────────────────────────────────────────────────────

function ArtifactHeader({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { display, status, variant } = useArtifact("ArtifactHeader")
  return (
    <View
      data-slot="artifact-header"
      data-display={display}
      data-flush={variant === "plain" || status === "skipped"}
      className={cn(
        "cn-artifact-header min-w-0 flex-row items-center",
        className
      )}
      {...props}
    />
  )
}

/** The 16pt slot before the title. */
function ArtifactIcon({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      data-slot="artifact-icon"
      className={cn(
        "cn-artifact-icon shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      <TextStyle className="cn-artifact-icon-text">{children}</TextStyle>
    </View>
  )
}

/** The name. Work that was denied says so here: there is no box to say it. */
function ArtifactTitle({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  const { title, status, approval, waiting, isStateShown } =
    useArtifact("ArtifactTitle")
  // The box pulses when it says the state, and nothing does while the card
  // waits for the person: a pulse means the agent is at work.
  const isPulsing =
    isLive(status) && !isStateShown && !waiting && approval !== "requested"
  const pulseStyle = usePulse(isPulsing)
  return (
    <Animated.View className="min-w-0 shrink" style={pulseStyle}>
      <Text
        data-slot="artifact-title"
        data-live={isPulsing}
        data-denied={status === "skipped"}
        accessibilityRole="header"
        numberOfLines={1}
        className={cn("cn-artifact-title", className)}
        {...props}
      >
        {children ?? title}
        {status === "skipped" ? (
          <Text className="cn-artifact-title-note"> denied</Text>
        ) : null}
      </Text>
    </Animated.View>
  )
}

const ordinal = (value: number) => {
  const tens = value % 100
  if (tens >= 11 && tens <= 13) return `${value}th`
  return `${value}${["th", "st", "nd", "rd"][value % 10] ?? "th"}`
}

/** The call's progress in words: "2nd in line", "Rendering 40%". */
function getArtifactProgressText(
  progress: ChatComponentProgress | undefined,
  status?: AgentStatus
) {
  if (!progress || isAgentStatusSettled(status ?? "running")) return undefined
  if (progress.position !== undefined && progress.position > 0) {
    return `${ordinal(progress.position)} in line`
  }
  const label = progress.label ?? "Working"
  if (progress.value !== undefined) {
    return `${label} ${Math.round(progress.value * 100)}%`
  }
  return progress.label
}

/** Quieter words after the title; the call's progress unless given. */
function ArtifactDescription({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Text>, "children"> & {
  children?: React.ReactNode
}) {
  const { progress, status, isStateShown } = useArtifact("ArtifactDescription")
  const text =
    children ??
    (isStateShown ? undefined : getArtifactProgressText(progress, status))
  if (!text) return null
  return (
    <Text
      data-slot="artifact-description"
      numberOfLines={1}
      className={cn("cn-artifact-description min-w-0", className)}
      {...props}
    >
      {text}
    </Text>
  )
}

/** "v2 / 3" with previous and next, when there's more than one version. */
function ArtifactVersions({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { artifact } = useArtifact("ArtifactVersions")
  if (!artifact || artifact.versions < 2) return null
  const { version, versions, select } = artifact
  return (
    <View
      data-slot="artifact-versions"
      role="group"
      accessibilityLabel="Versions"
      className={cn(
        "cn-artifact-versions shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <Button
        variant="ghost"
        size="icon-xs"
        accessibilityLabel="Previous version"
        disabled={version <= 1}
        onPress={() => select(version - 1)}
      >
        <ChevronLeftIcon />
      </Button>
      <Text
        accessibilityLiveRegion="polite"
        tabular
        className="cn-artifact-versions-label"
      >
        v{version} / {versions}
      </Text>
      <Button
        variant="ghost"
        size="icon-xs"
        accessibilityLabel="Next version"
        disabled={version >= versions}
        onPress={() => select(version + 1)}
      >
        <ChevronRightIcon />
      </Button>
    </View>
  )
}

// ── Actions ─────────────────────────────────────────────────────────────────

/**
 * The header's buttons. Without children: the panel and full screen, each
 * only where the component and its host have it. Away from its card, the
 * sheet it's in has the close button.
 */
function ArtifactActions({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { open, display, displays, artifact } = useArtifact("ArtifactActions")
  const has = (item: ChatComponentDisplay) =>
    displays.includes(item) && open !== undefined
  return (
    <View
      data-slot="artifact-actions"
      data-after-versions={Boolean(artifact && artifact.versions > 1)}
      className={cn(
        "cn-artifact-actions shrink-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {children}
      {children === undefined && display === "inline" ? (
        <>
          {has("panel") ? (
            <ArtifactAction
              label="Open in panel"
              onPress={() => open!("panel")}
            >
              <PanelBottomIcon />
            </ArtifactAction>
          ) : null}
          {has("fullscreen") ? (
            <ArtifactAction
              label="Full screen"
              onPress={() => open!("fullscreen")}
            >
              <MaximizeIcon />
            </ArtifactAction>
          ) : null}
        </>
      ) : null}
    </View>
  )
}

type ArtifactActionProps = Omit<
  React.ComponentProps<typeof Button>,
  "accessibilityLabel"
> & {
  /** The button's name; its icon is the children. */
  label: string
}

/** An icon button in the header, named by `label`. */
function ArtifactAction({ label, className, ...props }: ArtifactActionProps) {
  return (
    <Button
      data-slot="artifact-action"
      variant="ghost"
      size="icon-xs"
      accessibilityLabel={label}
      className={cn("cn-artifact-action", className)}
      {...props}
    />
  )
}

// ── Body ────────────────────────────────────────────────────────────────────

/**
 * The body. It keeps the call's aspect ratio or height in every state, so
 * trying again moves nothing. While it has nothing to draw it says why in its
 * middle; a bar along its bottom edge follows the progress.
 */
function ArtifactContent({
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { aspectRatio, height, status, progress, display, showState } =
    useArtifact("ArtifactContent")
  const live = isLive(status)
  const isSized = aspectRatio !== undefined || height !== undefined
  const isBlank =
    children === undefined || children === null || children === false
  const isOver = status === "error" || status === "cancelled"
  const saysState = isSized && isBlank && (live || isOver)
  React.useLayoutEffect(
    () => (saysState ? showState() : undefined),
    [saysState, showState]
  )
  // Nothing was made and there is no size to keep: it takes no room.
  if (status === "skipped" || (isOver && !isSized)) {
    if (isBlank) return null
  }
  const value =
    live && progress?.value !== undefined
      ? Math.max(0, Math.min(1, progress.value))
      : undefined
  return (
    <View
      data-slot="artifact-content"
      data-pending={live || saysState}
      data-display={display}
      className={cn(
        "cn-artifact-content relative min-w-0 overflow-hidden",
        className
      )}
      style={[{ aspectRatio: toAspectRatio(aspectRatio), height }, style]}
      {...props}
    >
      {saysState ? <ArtifactState /> : children}
      {value !== undefined ? (
        <View
          role="progressbar"
          accessibilityLabel="Progress"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(value * 100),
          }}
          data-slot="artifact-progress"
          className="cn-artifact-progress absolute inset-x-0 bottom-0"
        >
          <View
            className="cn-artifact-progress-bar h-full"
            style={{ width: `${value * 100}%` }}
          />
        </View>
      ) : null}
    </View>
  )
}

/** Why the box has nothing to draw yet, or at all, in its middle. */
function ArtifactState() {
  const { status, progress, error, approval, waiting, retry } =
    useArtifact("ArtifactContent")
  const live = isLive(status)
  const pulseStyle = usePulse(status === "running")
  const words =
    approval === "requested"
      ? "Waiting for your approval"
      : waiting && live
        ? "Waiting for you"
        : live
          ? (getArtifactProgressText(progress, status) ??
            (status === "pending" ? "Queued" : "Working"))
          : status === "error"
            ? (error?.message ?? "It didn't work")
            : "Stopped"
  return (
    <View
      data-slot="artifact-state"
      role={status === "error" ? "alert" : undefined}
      accessibilityLiveRegion={status === "error" ? "polite" : "none"}
      className="cn-artifact-state absolute inset-0 items-center justify-center"
    >
      <Animated.View style={pulseStyle}>
        <Text
          data-failed={status === "error"}
          className="cn-artifact-state-text text-center"
        >
          {words}
        </Text>
      </Animated.View>
      {!live && retry ? (
        <Button variant="secondary" size="sm" onPress={retry}>
          Try again
        </Button>
      ) : null}
    </View>
  )
}

/** Follow-ups under the body: "Continue with take 2", Note. */
function ArtifactFooter({
  className,
  ...props
}: React.ComponentProps<typeof View>) {
  const { display, variant } = useArtifact("ArtifactFooter")
  return (
    <View
      data-slot="artifact-footer"
      data-display={display}
      data-flush={variant === "plain"}
      className={cn(
        "cn-artifact-footer min-w-0 flex-row flex-wrap items-center",
        className
      )}
      {...props}
    />
  )
}

const NOTICE_WORDS: Partial<Record<AgentStatus, string>> = {
  error: "Failed",
  cancelled: "Stopped",
}

/**
 * Why a card with no content box can't show its result, or what it waits on:
 * failed with Try again, stopped, waiting for approval or for the person.
 * Nothing shows while the content box says it. Children replace the words,
 * such as "Files expired" with a Restore action.
 */
function ArtifactNotice({
  className,
  children,
  action,
  ...props
}: React.ComponentProps<typeof View> & {
  /** A button after the words, such as Restore. */
  action?: React.ReactNode
}) {
  const { status, error, approval, waiting, retry, isStateShown } =
    useArtifact("ArtifactNotice")
  const words =
    approval === "requested"
      ? "Waiting for your approval"
      : waiting
        ? "Waiting for you"
        : status && NOTICE_WORDS[status]
          ? `${NOTICE_WORDS[status]}${status === "error" && error?.message ? `: ${error.message}` : ""}`
          : undefined
  if (!children && (!words || isStateShown)) return null
  const tone =
    status === "error"
      ? "error"
      : approval === "requested" || waiting
        ? "waiting"
        : "muted"
  // The run's own mark leads the words, so a notice reads like the line it
  // came from: a red cross, a waiting clock, a denial's or a stop's mark.
  const mark: AgentStatus | undefined =
    tone === "waiting"
      ? "pending"
      : status && NOTICE_WORDS[status]
        ? status
        : undefined
  return (
    <View
      data-slot="artifact-notice"
      data-tone={tone}
      role={status === "error" ? "alert" : "status"}
      accessibilityLiveRegion="polite"
      className={cn(
        "cn-artifact-notice min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      {mark && !children ? (
        <AgentStatusIcon
          status={mark}
          label=""
          className="cn-artifact-notice-icon"
        />
      ) : null}
      <Text data-tone={tone} className="cn-artifact-notice-text min-w-0 flex-1">
        {children ?? words}
      </Text>
      {action ??
        (status === "error" && retry ? (
          <Button
            variant="outline"
            size="xs"
            className="cn-artifact-notice-action"
            onPress={retry}
          >
            Try again
          </Button>
        ) : null)}
    </View>
  )
}

type ArtifactReferenceProps = Omit<
  React.ComponentProps<typeof View>,
  "children"
> & {
  title: React.ReactNode
  /** "replaced by v2", "Shown in the panel". */
  description?: React.ReactNode
  /** Show, Return. */
  action?: { label: string; onClick: () => void }
}

/** The folded form: one line for an older version or a card shown elsewhere. */
function ArtifactReference({
  title,
  description,
  action,
  className,
  ...props
}: ArtifactReferenceProps) {
  return (
    <View
      data-slot="artifact-reference"
      className={cn(
        "cn-artifact-reference min-w-0 flex-row items-center",
        className
      )}
      {...props}
    >
      <Text
        numberOfLines={1}
        className="cn-artifact-reference-title min-w-0 shrink"
      >
        {title}
      </Text>
      {description ? (
        <Text
          numberOfLines={1}
          className="cn-artifact-reference-description min-w-0"
        >
          {description}
        </Text>
      ) : null}
      {action ? (
        <Button
          variant="ghost"
          size="xs"
          className="cn-artifact-reference-action"
          onPress={action.onClick}
        >
          {action.label}
        </Button>
      ) : null}
    </View>
  )
}

export {
  Artifact,
  ArtifactAction,
  ArtifactActions,
  ArtifactContent,
  ArtifactDescription,
  ArtifactFooter,
  ArtifactHeader,
  ArtifactIcon,
  ArtifactNotice,
  ArtifactReference,
  ArtifactTitle,
  ArtifactVersions,
  getArtifactProgressText,
  type ArtifactProps,
}

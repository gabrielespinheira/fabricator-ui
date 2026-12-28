"use client"

// Artifact: the frame a chat component draws in, named by its title, with a
// pager across versions and the moves a host offers (panel, full screen, the
// dock). Its content box keeps one size from the first moment to the last:
// while there is nothing to draw, the box says why in its middle ("2nd in
// line", "Generating 40%", or what failed, with Try again). A picture or a
// film is its own surface; anything else sits on a card. A denied call is
// one line, since there is nothing to show.
//
// Spread `useChatComponent()` onto Artifact and every part wires itself; or
// pass the props by hand, outside a chat.
import * as React from "react"
import { cn } from "cn"

import {
  type AgentStatus,
  isAgentStatusSettled,
} from "@/registry/bases/__base__/lib/agent-status-model"
import type {
  ChatComponentDisplay,
  ChatComponentProgress,
  ChatComponentSize,
} from "@/registry/bases/__base__/lib/chat-component-model"
import { AgentStatusIcon } from "@/registry/bases/__base__/ui/agent-status"
import { Button, buttonVariants } from "@/registry/bases/__base__/ui/button"
import type { ChatComponentArtifact } from "@/registry/bases/__base__/ui/chat-component"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type ArtifactContextValue = {
  titleId: string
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
  /** The content box says the call's state, so nothing else repeats it. */
  isStateShown: boolean
  /** Called by the box that says it; returns the undo. */
  showState: () => () => void
}

const ArtifactContext = React.createContext<ArtifactContextValue | null>(null)

function useArtifact(part: string) {
  const context = React.useContext(ArtifactContext)
  if (!context) throw new Error(`<${part}> must be inside <Artifact>.`)
  return context
}

/** Whether the work is under way: the header shimmers and the content holds its size. */
const isLive = (status?: AgentStatus) =>
  status === "pending" || status === "running"

// ── Root ────────────────────────────────────────────────────────────────────

type ArtifactProps = Omit<React.ComponentProps<"div">, "title" | "id"> & {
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
  // The rest of a chat component's props stay off the DOM.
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
  style,
  children,
  ...props
}: ArtifactProps) {
  const titleId = React.useId()
  const sizeObject = typeof size === "object" ? size : undefined
  const sizeName = typeof size === "string" ? size : "default"
  const aspectRatio = aspectRatioProp ?? sizeObject?.aspectRatio
  const [stateBoxes, setStateBoxes] = React.useState(0)
  const showState = React.useCallback(() => {
    setStateBoxes((count) => count + 1)
    return () => setStateBoxes((count) => count - 1)
  }, [])
  const isStateShown = stateBoxes > 0
  const value = React.useMemo<ArtifactContextValue>(
    () => ({
      titleId,
      status,
      progress,
      error,
      approval,
      waiting: respond !== undefined && definition?.mode === "ask",
      aspectRatio,
      height: sizeObject?.height,
      title: title ?? definition?.title,
      display,
      displays,
      artifact,
      open,
      close,
      retry,
      isStateShown,
      showState,
    }),
    [
      titleId,
      status,
      progress,
      error,
      approval,
      respond,
      definition,
      aspectRatio,
      sizeObject?.height,
      title,
      display,
      displays,
      artifact,
      open,
      close,
      retry,
      isStateShown,
      showState,
    ]
  )
  return (
    <ArtifactContext.Provider value={value}>
      <div
        role="group"
        aria-labelledby={titleId}
        data-slot="artifact"
        data-size={sizeName}
        data-variant={
          variantProp ??
          (aspectRatio && sizeName !== "compact" ? "plain" : "card")
        }
        data-status={status}
        data-display={display}
        data-live={isLive(status) ? "" : undefined}
        className={cn("cn-artifact flex min-w-0 flex-col", className)}
        style={style}
        {...props}
      >
        {children}
      </div>
    </ArtifactContext.Provider>
  )
}

// ── Header ──────────────────────────────────────────────────────────────────

function ArtifactHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-header"
      className={cn("cn-artifact-header flex min-w-0 items-center", className)}
      {...props}
    />
  )
}

/** The 16px slot before the title. */
function ArtifactIcon({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      aria-hidden
      data-slot="artifact-icon"
      className={cn(
        "cn-artifact-icon flex shrink-0 items-center justify-center",
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}

/** The name. Work that was denied says so here: there is no box to say it. */
function ArtifactTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { titleId, title, status, approval, waiting, isStateShown } =
    useArtifact("ArtifactTitle")
  // The box shimmers when it says the state, and nothing does while the card
  // waits for the person: shimmer means the agent is at work.
  const isShimmering =
    isLive(status) && !isStateShown && !waiting && approval !== "requested"
  return (
    <span
      id={titleId}
      data-slot="artifact-title"
      data-live={isShimmering ? "" : undefined}
      className={cn(
        "cn-artifact-title min-w-0 truncate",
        isShimmering && "motion-shimmer",
        className
      )}
      {...props}
    >
      {children ?? title}
      {status === "skipped" ? (
        <span className="cn-artifact-title-note"> denied</span>
      ) : null}
    </span>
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
  if (progress.value !== undefined)
    return `${label} ${Math.round(progress.value * 100)}%`
  return progress.label
}

/** Quieter words after the title; the call's progress unless given. */
function ArtifactDescription({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { progress, status, isStateShown } = useArtifact("ArtifactDescription")
  const text =
    children ??
    (isStateShown ? undefined : getArtifactProgressText(progress, status))
  if (!text) return null
  return (
    <span
      data-slot="artifact-description"
      className={cn("cn-artifact-description min-w-0 truncate", className)}
      {...props}
    >
      {text}
    </span>
  )
}

/** "v2 / 3" with previous and next, when there's more than one version. */
function ArtifactVersions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { artifact } = useArtifact("ArtifactVersions")
  if (!artifact || artifact.versions < 2) return null
  const { version, versions, select } = artifact
  return (
    <div
      data-slot="artifact-versions"
      role="group"
      aria-label="Versions"
      className={cn(
        "cn-artifact-versions flex shrink-0 items-center",
        className
      )}
      {...props}
    >
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Previous version"
        disabled={version <= 1}
        onClick={() => select(version - 1)}
      >
        <IconPlaceholder
          lucide="ChevronLeftIcon"
          tabler="IconChevronLeft"
          hugeicons="ArrowLeft01Icon"
          phosphor="CaretLeftIcon"
          remixicon="RiArrowLeftSLine"
        />
      </Button>
      <span
        className="cn-artifact-versions-label tabular-nums"
        aria-live="polite"
      >
        v{version} / {versions}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Next version"
        disabled={version >= versions}
        onClick={() => select(version + 1)}
      >
        <IconPlaceholder
          lucide="ChevronRightIcon"
          tabler="IconChevronRight"
          hugeicons="ArrowRight01Icon"
          phosphor="CaretRightIcon"
          remixicon="RiArrowRightSLine"
        />
      </Button>
    </div>
  )
}

// ── Actions ─────────────────────────────────────────────────────────────────

/**
 * The header's buttons. Without children: the panel, the dock and full
 * screen, each only where the component and its host have it. Away from its
 * card, the panel or dialog it's in has the close button.
 */
function ArtifactActions({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const { open, display, displays } = useArtifact("ArtifactActions")
  const has = (item: ChatComponentDisplay) =>
    displays.includes(item) && open !== undefined
  return (
    <div
      data-slot="artifact-actions"
      className={cn(
        "cn-artifact-actions flex shrink-0 items-center",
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
              onClick={() => open!("panel")}
            >
              <IconPlaceholder
                lucide="PanelLeftIcon"
                tabler="IconLayoutSidebar"
                hugeicons="SidebarLeftIcon"
                phosphor="SidebarIcon"
                remixicon="RiLayoutLeftLine"
              />
            </ArtifactAction>
          ) : null}
          {has("pip") ? (
            <ArtifactAction
              label="Dock the player"
              onClick={() => open!("pip")}
            >
              <IconPlaceholder
                lucide="PictureInPicture2Icon"
                tabler="IconPictureInPicture"
                hugeicons="PictureInPictureOnIcon"
                phosphor="PictureInPictureIcon"
                remixicon="RiPictureInPictureLine"
              />
            </ArtifactAction>
          ) : null}
          {has("fullscreen") ? (
            <ArtifactAction
              label="Full screen"
              onClick={() => open!("fullscreen")}
            >
              <IconPlaceholder
                lucide="MaximizeIcon"
                tabler="IconMaximize"
                hugeicons="ArrowExpandIcon"
                phosphor="CornersOutIcon"
                remixicon="RiFullscreenLine"
              />
            </ArtifactAction>
          ) : null}
        </>
      ) : null}
    </div>
  )
}

type ArtifactActionProps = Omit<
  React.ComponentProps<typeof Button>,
  "aria-label"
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
      aria-label={label}
      title={label}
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
}: React.ComponentProps<"div">) {
  const { aspectRatio, height, status, progress, showState } =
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
    <div
      data-slot="artifact-content"
      data-pending={live || saysState ? "" : undefined}
      className={cn(
        "cn-artifact-content relative min-w-0 overflow-hidden",
        className
      )}
      style={{ aspectRatio, height, ...style }}
      {...props}
    >
      {saysState ? <ArtifactState /> : children}
      {value !== undefined ? (
        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(value * 100)}
          data-slot="artifact-progress"
          className="cn-artifact-progress absolute inset-x-0 bottom-0"
        >
          <div
            className="cn-artifact-progress-bar h-full"
            style={{ "--meter-fill": `${value * 100}%` } as React.CSSProperties}
          />
        </div>
      ) : null}
    </div>
  )
}

/** Why the box has nothing to draw yet, or at all, in its middle. */
function ArtifactState() {
  const { status, progress, error, approval, waiting, retry } =
    useArtifact("ArtifactContent")
  const live = isLive(status)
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
    <div
      data-slot="artifact-state"
      role={status === "error" ? "alert" : undefined}
      className="cn-artifact-state absolute inset-0 flex flex-col items-center justify-center text-center"
    >
      <span
        className={cn(
          "cn-artifact-state-text tabular-nums",
          status === "running" && "motion-shimmer"
        )}
      >
        {words}
      </span>
      {!live && retry ? (
        <Button variant="secondary" size="sm" onClick={retry}>
          Try again
        </Button>
      ) : null}
    </div>
  )
}

/** Follow-ups under the body: "Continue with take 2", Note. */
function ArtifactFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-footer"
      className={cn(
        "cn-artifact-footer flex min-w-0 flex-wrap items-center",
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
}: React.ComponentProps<"div"> & {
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
    <div
      data-slot="artifact-notice"
      data-tone={tone}
      role={status === "error" ? "alert" : "status"}
      className={cn("cn-artifact-notice flex min-w-0 items-center", className)}
      {...props}
    >
      {mark && !children ? (
        <AgentStatusIcon
          status={mark}
          label=""
          className="cn-artifact-notice-icon"
        />
      ) : null}
      <span className="cn-artifact-notice-text min-w-0 flex-1">
        {children ?? words}
      </span>
      {action ??
        (status === "error" && retry ? (
          <button
            type="button"
            className={cn(
              buttonVariants({ variant: "outline", size: "xs" }),
              "cn-artifact-notice-action"
            )}
            onClick={retry}
          >
            Try again
          </button>
        ) : null)}
    </div>
  )
}

type ArtifactReferenceProps = Omit<React.ComponentProps<"div">, "title"> & {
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
    <div
      data-slot="artifact-reference"
      className={cn(
        "cn-artifact-reference flex min-w-0 items-center",
        className
      )}
      {...props}
    >
      <span className="cn-artifact-reference-title min-w-0 truncate">
        {title}
      </span>
      {description ? (
        <span className="cn-artifact-reference-description min-w-0 truncate">
          {description}
        </span>
      ) : null}
      {action ? (
        <Button
          variant="ghost"
          size="xs"
          className="cn-artifact-reference-action"
          onClick={action.onClick}
        >
          {action.label}
        </Button>
      ) : null}
    </div>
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

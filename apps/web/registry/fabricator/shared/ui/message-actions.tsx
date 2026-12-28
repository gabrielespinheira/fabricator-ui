"use client"

// Message Actions: what a person does with a finished reply, in a row of
// quiet icon buttons under it. Copy swaps to a check for two seconds, Retry
// asks again, the thumbs rate it (a bad rating asks why, in place), and a
// pager steps through the replies retries made. A stopped reply says so with
// Continue. Message is upstream's item, so these sit beside it rather than
// in it.
import * as React from "react"
import { cn } from "cn"

import {
  getMessageBranch,
  MESSAGE_FEEDBACK_REASONS,
  type MessageFeedback,
  toggleMessageFeedback,
} from "@/registry/bases/__base__/lib/message-actions-model"
import { buttonVariants } from "@/registry/bases/__base__/ui/button"
import {
  MessageActionButton,
  type MessageActionButtonProps,
} from "@/registry/bases/__base__/ui/message-actions-button"
import { IconPlaceholder } from "@/app/(create)/components/icon-placeholder"

type MessageActionsReveal = "always" | "hover"

function MessageActions({
  reveal = "always",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /**
   * `hover` keeps the row in its place but out of sight until the pointer
   * or the focus is on the Message around it, or a tap on touch, for replies
   * above the last. Nothing moves when it shows.
   */
  reveal?: MessageActionsReveal
}) {
  return (
    <div
      role="group"
      aria-label="Message actions"
      data-slot="message-actions"
      data-reveal={reveal}
      className={cn("cn-message-actions", className)}
      {...props}
    />
  )
}

/** Any other action: an icon button named by its tooltip. */
function MessageAction(props: MessageActionButtonProps) {
  return <MessageActionButton {...props} />
}

const COPY_FEEDBACK_MS = 2000

type CopyState = "idle" | "copied" | "failed"

const COPY_LABELS: Record<CopyState, string> = {
  idle: "Copy",
  copied: "Copied",
  failed: "Couldn't copy",
}

function MessageActionCopy({
  text,
  onCopied,
}: {
  /** What goes on the clipboard: the reply's Markdown, usually. */
  text: string
  /** Called once the text is on the clipboard. */
  onCopied?: (text: string) => void
}) {
  const [state, setState] = React.useState<CopyState>("idle")
  // Set by the first press: the icon pops in when it swaps, not when the
  // actions first appear.
  const [hasSwapped, setHasSwapped] = React.useState(false)

  React.useEffect(() => {
    if (state === "idle") return
    const timeout = window.setTimeout(() => setState("idle"), COPY_FEEDBACK_MS)
    return () => window.clearTimeout(timeout)
  }, [state])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // No clipboard (an insecure page, a denied permission): say so rather
      // than show a check for a copy that didn't happen.
      setState("failed")
      setHasSwapped(true)
      return
    }
    setState("copied")
    setHasSwapped(true)
    onCopied?.(text)
  }

  return (
    <>
      <MessageActionButton
        label={COPY_LABELS[state]}
        onClick={() => void copy()}
        className="cn-message-action-copy"
      >
        {/* Keyed by state, so each swap mounts the icon afresh and pops. */}
        <span
          key={state}
          data-state={state}
          data-swapped={hasSwapped ? "" : undefined}
          className="cn-message-action-copy-icon"
        >
          {state === "copied" ? (
            <IconPlaceholder
              lucide="CheckIcon"
              tabler="IconCheck"
              hugeicons="Tick02Icon"
              phosphor="CheckIcon"
              remixicon="RiCheckLine"
            />
          ) : state === "failed" ? (
            <IconPlaceholder
              lucide="XIcon"
              tabler="IconX"
              hugeicons="Cancel01Icon"
              phosphor="XIcon"
              remixicon="RiCloseLine"
            />
          ) : (
            <IconPlaceholder
              lucide="CopyIcon"
              tabler="IconCopy"
              hugeicons="Copy01Icon"
              phosphor="CopyIcon"
              remixicon="RiFileCopyLine"
            />
          )}
        </span>
      </MessageActionButton>
      <span className="sr-only" aria-live="polite">
        {state === "copied"
          ? "Copied to clipboard"
          : state === "failed"
            ? "Couldn't copy to the clipboard"
            : ""}
      </span>
    </>
  )
}

function MessageActionRetry({
  onRetry,
  disabled,
}: {
  onRetry: () => void
  disabled?: boolean
}) {
  return (
    <MessageActionButton label="Retry" disabled={disabled} onClick={onRetry}>
      <IconPlaceholder
        lucide="RotateCwIcon"
        tabler="IconRotateClockwise"
        hugeicons="RotateClockwiseIcon"
        phosphor="ArrowClockwiseIcon"
        remixicon="RiRestartLine"
      />
    </MessageActionButton>
  )
}

/**
 * Thumbs up and down. The rating the reply has turns solid; pressing it
 * again clears it.
 */
function MessageActionFeedback({
  value,
  onValueChange,
}: {
  value: MessageFeedback | null
  onValueChange: (value: MessageFeedback | null) => void
}) {
  return (
    <>
      <MessageActionButton
        label="Good response"
        isPressed={value === "good"}
        onClick={() => onValueChange(toggleMessageFeedback(value, "good"))}
      >
        {value === "good" ? (
          <IconPlaceholder
            lucide="ThumbsUpIcon"
            tabler="IconThumbUpFilled"
            hugeicons="ThumbsUpIcon"
            phosphor="ThumbsUpIcon"
            remixicon="RiThumbUpFill"
          />
        ) : (
          <IconPlaceholder
            lucide="ThumbsUpIcon"
            tabler="IconThumbUp"
            hugeicons="ThumbsUpIcon"
            phosphor="ThumbsUpIcon"
            remixicon="RiThumbUpLine"
          />
        )}
      </MessageActionButton>
      <MessageActionButton
        label="Bad response"
        isPressed={value === "bad"}
        onClick={() => onValueChange(toggleMessageFeedback(value, "bad"))}
      >
        {value === "bad" ? (
          <IconPlaceholder
            lucide="ThumbsDownIcon"
            tabler="IconThumbDownFilled"
            hugeicons="ThumbsDownIcon"
            phosphor="ThumbsDownIcon"
            remixicon="RiThumbDownFill"
          />
        ) : (
          <IconPlaceholder
            lucide="ThumbsDownIcon"
            tabler="IconThumbDown"
            hugeicons="ThumbsDownIcon"
            phosphor="ThumbsDownIcon"
            remixicon="RiThumbDownLine"
          />
        )}
      </MessageActionButton>
    </>
  )
}

/**
 * Asks why after a bad rating, under the actions. Picking a reason thanks
 * the person in its place; the reason goes to `onSelect`.
 */
function MessageFeedbackReasons({
  reasons = MESSAGE_FEEDBACK_REASONS,
  onSelect,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "onSelect"> & {
  reasons?: readonly string[]
  onSelect: (reason: string) => void
}) {
  const [selected, setSelected] = React.useState<string | null>(null)
  const titleId = React.useId()

  if (selected) {
    return (
      <div
        role="status"
        data-slot="message-feedback-reasons"
        data-sent=""
        className={cn("cn-message-feedback-reasons", className)}
        {...props}
      >
        <span className="cn-message-feedback-title">
          Thanks for the feedback.
        </span>
      </div>
    )
  }

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      data-slot="message-feedback-reasons"
      className={cn("cn-message-feedback-reasons", className)}
      {...props}
    >
      <span id={titleId} className="cn-message-feedback-title">
        What went wrong?
      </span>
      {reasons.map((reason) => (
        <button
          key={reason}
          type="button"
          data-slot="message-feedback-reason"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "cn-message-feedback-reason"
          )}
          onClick={() => {
            setSelected(reason)
            onSelect(reason)
          }}
        >
          {reason}
        </button>
      ))}
    </div>
  )
}

/**
 * Steps through the replies retries made: "2 / 2" between two arrows.
 * Draws nothing while there's only one.
 */
function MessageBranch({
  index,
  count,
  onIndexChange,
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** The reply shown, counting from 0. */
  index: number
  count: number
  onIndexChange: (index: number) => void
}) {
  if (count < 2) return null
  const branch = getMessageBranch(index, count)
  return (
    <div
      data-slot="message-branch"
      className={cn("cn-message-branch", className)}
      {...props}
    >
      <MessageActionButton
        label="Previous reply"
        disabled={!branch.hasPrevious}
        onClick={() => onIndexChange(index - 1)}
      >
        <IconPlaceholder
          lucide="ChevronLeftIcon"
          tabler="IconChevronLeft"
          hugeicons="ArrowLeft01Icon"
          phosphor="CaretLeftIcon"
          remixicon="RiArrowLeftSLine"
          className="rtl:-scale-x-100"
        />
      </MessageActionButton>
      <span aria-hidden="true" className="cn-message-branch-label">
        {branch.label}
      </span>
      <span className="sr-only" aria-live="polite">
        {branch.spokenLabel}
      </span>
      <MessageActionButton
        label="Next reply"
        disabled={!branch.hasNext}
        onClick={() => onIndexChange(index + 1)}
      >
        <IconPlaceholder
          lucide="ChevronRightIcon"
          tabler="IconChevronRight"
          hugeicons="ArrowRight01Icon"
          phosphor="CaretRightIcon"
          remixicon="RiArrowRightSLine"
          className="rtl:-scale-x-100"
        />
      </MessageActionButton>
    </div>
  )
}

/** A reply the person stopped: a grey "Stopped" with Continue. */
function MessageStopped({
  onContinue,
  children = "Stopped",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  /** Leave out for a reply that can't pick up where it stopped. */
  onContinue?: () => void
}) {
  return (
    <div
      data-slot="message-stopped"
      className={cn("cn-message-stopped", className)}
      {...props}
    >
      <IconPlaceholder
        lucide="SquareIcon"
        tabler="IconSquare"
        hugeicons="SquareIcon"
        phosphor="SquareIcon"
        remixicon="RiStopLine"
        aria-hidden="true"
        className="cn-message-stopped-icon"
      />
      <span>{children}</span>
      {onContinue && (
        <button
          type="button"
          data-slot="message-stopped-continue"
          className={cn(
            buttonVariants({ variant: "outline", size: "xs" }),
            "cn-message-stopped-continue"
          )}
          onClick={onContinue}
        >
          Continue
        </button>
      )}
    </div>
  )
}

export {
  MessageAction,
  MessageActionCopy,
  MessageActionFeedback,
  MessageActionRetry,
  MessageActions,
  MessageBranch,
  MessageFeedbackReasons,
  MessageStopped,
  type MessageActionsReveal,
  type MessageFeedback,
}

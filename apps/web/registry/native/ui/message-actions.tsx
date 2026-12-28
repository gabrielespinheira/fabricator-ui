import * as React from "react"
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  getAutoStrokeWidth,
  IconProvider,
  RotateCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  XIcon,
} from "@fabricator-ui/icons-react-native"
import { cva } from "class-variance-authority"
import { cn } from "cn"
import * as Clipboard from "expo-clipboard"
import { AccessibilityInfo, View } from "react-native"
import { useCSSVariable, useResolveClassNames } from "uniwind"

import {
  getMessageBranch,
  MESSAGE_FEEDBACK_REASONS,
  type MessageFeedback,
  toggleMessageFeedback,
} from "@/registry/fabricator/shared/lib/message-actions-model"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { Button } from "@/registry/native/ui/button"
import { useControlSize } from "@/registry/native/ui/density"
import { Text, TextClassContext, TextStyle } from "@/registry/native/ui/text"

// Message Actions, as the website's: a row of quiet icon buttons under a
// finished reply. There is no hover on a phone, so the row always shows and
// each button is named for screen readers instead of in a tooltip.

type MessageActionsReveal = "always" | "hover"

function MessageActions({
  reveal = "always",
  className,
  style,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Kept for the website's API: touch has no hover, so the row always shows. */
  reveal?: MessageActionsReveal
}) {
  // An empty row is as tall as an action, so a reply can hold its place while
  // it streams.
  const { height } = useControlSize("sm")
  return (
    <View
      role="group"
      aria-label="Message actions"
      data-slot="message-actions"
      data-reveal={reveal}
      className={cn("cn-message-actions", className)}
      style={[{ minHeight: height }, style]}
      {...props}
    />
  )
}

// The icon's colour: muted, or the text colour while a toggle is on. One
// cva() per class, where the build reaches the placeholder.
const actionIconClassName = cva("cn-message-action-icon")
const pressedActionIconClassName = cva(
  "cn-message-action-icon cn-message-action-icon-pressed"
)

type MessageActionProps = {
  /** Names the button to screen readers. */
  label: string
  /** For a toggle: whether it's on. Leave out for a plain button. */
  isPressed?: boolean
  disabled?: boolean
  onClick: () => void
  className?: string
  children: React.ReactNode
}

/** The icons take the region's 16pt, as on the website. */
function useActionIconSize() {
  return parseNumber(useCSSVariable("--density-icon-16"), 16)
}

/** A toggle's icon starts as an outline in any theme: filled says it's on. */
function ActionIcon({
  isToggle = false,
  children,
}: {
  isToggle?: boolean
  children: React.ReactNode
}) {
  return (
    <IconProvider
      size={useActionIconSize()}
      {...(isToggle && { variant: "outline" })}
    >
      {children}
    </IconProvider>
  )
}

/** A pressed rating's thumb, filled with the button's text colour. */
function ActionFilledIcon({ icon: Icon }: { icon: typeof ThumbsUpIcon }) {
  const inherited = React.use(TextClassContext)
  const { color } = useResolveClassNames(inherited ?? "")
  return <Icon fill={typeof color === "string" ? color : undefined} />
}

/**
 * A chevron's glyph is half the height of the other icons, so it draws a
 * quarter larger at the same drawn stroke and reads at their size.
 */
function ActionChevronIcon({ icon: Icon }: { icon: typeof ChevronLeftIcon }) {
  const size = useActionIconSize()
  return (
    <Icon
      size={size * 1.25}
      strokeWidth={getAutoStrokeWidth(1.75, size) / 1.25}
    />
  )
}

/** Any other action: an icon button named for screen readers. */
function MessageAction({
  label,
  isPressed,
  disabled,
  onClick,
  className,
  children,
}: MessageActionProps) {
  const isToggle = isPressed !== undefined
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={label}
      disabled={disabled}
      data-slot="message-action"
      data-pressed={isPressed === true}
      onPress={onClick}
      className={cn("cn-message-action", className)}
      {...(isToggle
        ? {
            accessibilityRole: "togglebutton" as const,
            "aria-checked": isPressed,
          }
        : {})}
    >
      <TextStyle
        className={
          isPressed ? pressedActionIconClassName() : actionIconClassName()
        }
      >
        <ActionIcon isToggle={isToggle}>{children}</ActionIcon>
      </TextStyle>
    </Button>
  )
}

const COPY_FEEDBACK_MS = 2000

type CopyState = "idle" | "copied" | "failed"

const COPY_LABELS: Record<CopyState, string> = {
  idle: "Copy",
  copied: "Copied",
  failed: "Couldn't copy",
}

const COPY_ICON_CLASS_NAMES: Record<CopyState, () => string> = {
  idle: cva("cn-message-action-copy-icon"),
  copied: cva("cn-message-action-copy-icon cn-message-action-copy-icon-copied"),
  failed: cva("cn-message-action-copy-icon cn-message-action-copy-icon-failed"),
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

  React.useEffect(() => {
    if (state === "idle") return
    const timeout = setTimeout(() => setState("idle"), COPY_FEEDBACK_MS)
    return () => clearTimeout(timeout)
  }, [state])

  async function copy() {
    const isCopied = await Clipboard.setStringAsync(text)
    if (!isCopied) {
      setState("failed")
      AccessibilityInfo.announceForAccessibility(
        "Couldn't copy to the clipboard"
      )
      return
    }
    setState("copied")
    AccessibilityInfo.announceForAccessibility("Copied to clipboard")
    onCopied?.(text)
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      accessibilityLabel={COPY_LABELS[state]}
      data-slot="message-action"
      onPress={() => void copy()}
      className="cn-message-action cn-message-action-copy"
    >
      <TextStyle className={COPY_ICON_CLASS_NAMES[state]()}>
        <ActionIcon>
          {state === "copied" ? (
            <CheckIcon />
          ) : state === "failed" ? (
            <XIcon />
          ) : (
            <CopyIcon />
          )}
        </ActionIcon>
      </TextStyle>
    </Button>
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
    <MessageAction label="Retry" disabled={disabled} onClick={onRetry}>
      <RotateCwIcon />
    </MessageAction>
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
      <MessageAction
        label="Good response"
        isPressed={value === "good"}
        onClick={() => onValueChange(toggleMessageFeedback(value, "good"))}
      >
        {value === "good" ? (
          <ActionFilledIcon icon={ThumbsUpIcon} />
        ) : (
          <ThumbsUpIcon />
        )}
      </MessageAction>
      <MessageAction
        label="Bad response"
        isPressed={value === "bad"}
        onClick={() => onValueChange(toggleMessageFeedback(value, "bad"))}
      >
        {value === "bad" ? (
          <ActionFilledIcon icon={ThumbsDownIcon} />
        ) : (
          <ThumbsDownIcon />
        )}
      </MessageAction>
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
}: React.ComponentProps<typeof View> & {
  reasons?: readonly string[]
  onSelect: (reason: string) => void
}) {
  const [selected, setSelected] = React.useState<string | null>(null)

  if (selected) {
    return (
      <View
        data-slot="message-feedback-reasons"
        className={cn("cn-message-feedback-reasons", className)}
        {...props}
      >
        <Text
          accessibilityLiveRegion="polite"
          className="cn-message-feedback-title"
        >
          Thanks for the feedback.
        </Text>
      </View>
    )
  }

  return (
    <View
      role="group"
      aria-label="What went wrong?"
      data-slot="message-feedback-reasons"
      className={cn("cn-message-feedback-reasons", className)}
      {...props}
    >
      <Text className="cn-message-feedback-title">What went wrong?</Text>
      {reasons.map((reason) => (
        <Button
          key={reason}
          variant="outline"
          size="sm"
          data-slot="message-feedback-reason"
          className="cn-message-feedback-reason"
          onPress={() => {
            setSelected(reason)
            AccessibilityInfo.announceForAccessibility(
              "Thanks for the feedback."
            )
            onSelect(reason)
          }}
        >
          {reason}
        </Button>
      ))}
    </View>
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
}: React.ComponentProps<typeof View> & {
  /** The reply shown, counting from 0. */
  index: number
  count: number
  onIndexChange: (index: number) => void
}) {
  const branch = getMessageBranch(index, count)
  const isFirstRender = React.useRef(true)

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    AccessibilityInfo.announceForAccessibility(branch.spokenLabel)
  }, [branch.spokenLabel])

  if (count < 2) return null
  return (
    <View
      data-slot="message-branch"
      className={cn("cn-message-branch", className)}
      {...props}
    >
      <MessageAction
        label="Previous reply"
        disabled={!branch.hasPrevious}
        onClick={() => onIndexChange(index - 1)}
      >
        <ActionChevronIcon icon={ChevronLeftIcon} />
      </MessageAction>
      <Text
        aria-hidden
        importantForAccessibility="no"
        className="cn-message-branch-label"
      >
        {branch.label}
      </Text>
      <MessageAction
        label="Next reply"
        disabled={!branch.hasNext}
        onClick={() => onIndexChange(index + 1)}
      >
        <ActionChevronIcon icon={ChevronRightIcon} />
      </MessageAction>
    </View>
  )
}

/** A reply the person stopped: a grey "Stopped" with Continue. */
function MessageStopped({
  onContinue,
  children = "Stopped",
  className,
  ...props
}: React.ComponentProps<typeof View> & {
  /** Leave out for a reply that can't pick up where it stopped. */
  onContinue?: () => void
  children?: string
}) {
  return (
    <View
      data-slot="message-stopped"
      className={cn("cn-message-stopped", className)}
      {...props}
    >
      <View
        aria-hidden
        importantForAccessibility="no"
        className="cn-message-stopped-icon"
      />
      <Text className="cn-message-stopped-text">{children}</Text>
      {onContinue && (
        <Button
          variant="outline"
          size="xs"
          data-slot="message-stopped-continue"
          className="cn-message-stopped-continue"
          onPress={onContinue}
        >
          Continue
        </Button>
      )}
    </View>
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

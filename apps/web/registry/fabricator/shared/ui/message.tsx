"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import {
  getMentionName,
  getMentionTone,
} from "@/registry/bases/__base__/lib/mention-model"
import {
  getMessageTextSegments,
  hasMoreLines,
  isMessageTextClipped,
  MESSAGE_TEXT_MAX_LINES,
  type MessageMentionData,
  type MessageTextPart,
} from "@/registry/bases/__base__/lib/message-model"
import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

type MessageSize = "sm" | "default" | "lg"

// The reading size parts inside a message follow (Message Response reads it
// to size its Markdown).
const MessageSizeContext = React.createContext<MessageSize>("default")

/** The reading size of the message around a part. */
function useMessageSize() {
  return React.use(MessageSizeContext)
}

function MessageGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-group"
      className={cn("cn-message-group flex min-w-0 flex-col", className)}
      {...props}
    />
  )
}

// A tap on anything that acts on its own (a link, a button, a field) is
// that thing's, not the message's.
const OWN_TAP =
  'a, button, input, select, textarea, label, summary, [role="button"], [role="link"], [contenteditable="true"]'

// Longer than this is a long press, which belongs to a context menu.
const LONG_PRESS_MS = 500

type MessageRevealProps = {
  /**
   * `hover` keeps the row in its place but out of sight until the pointer
   * or the focus is on the message, or a tap on a touch screen. Its space
   * stays, so nothing moves when it shows.
   */
  reveal?: "always" | "hover"
}

function Message({
  className,
  align = "start",
  size = "default",
  onPointerDown,
  onPointerUp,
  ...props
}: React.ComponentProps<"div"> & {
  align?: "start" | "end"
  /**
   * The reading size of its text: `sm` 14px for side panels, `default` 16px,
   * `lg` 18px. It never drops below the interface text around it.
   */
  size?: MessageSize
}) {
  // The message a tap revealed, until a tap lands outside it. Touch has no
  // hover, so a tap stands in for it.
  const [revealed, setRevealed] = React.useState<HTMLElement | null>(null)
  const pressedAt = React.useRef(0)

  React.useEffect(() => {
    if (!revealed) return
    const hide = (event: PointerEvent) => {
      if (event.target instanceof Node && revealed.contains(event.target))
        return
      setRevealed(null)
    }
    document.addEventListener("pointerdown", hide)
    return () => document.removeEventListener("pointerdown", hide)
  }, [revealed])

  return (
    <MessageSizeContext value={size}>
      <div
        data-slot="message"
        data-align={align}
        data-size={size}
        data-revealed={revealed ? "" : undefined}
        className={cn(
          "cn-message group/message relative flex w-full min-w-0 data-[align=end]:flex-row-reverse",
          className
        )}
        onPointerDown={(event) => {
          onPointerDown?.(event)
          pressedAt.current = event.timeStamp
        }}
        onPointerUp={(event) => {
          onPointerUp?.(event)
          if (event.defaultPrevented || event.pointerType === "mouse") return
          if (event.timeStamp - pressedAt.current > LONG_PRESS_MS) return
          const own =
            event.target instanceof Element
              ? event.target.closest(OWN_TAP)
              : null
          if (own && own !== event.currentTarget) return
          const message = event.currentTarget
          setRevealed((current) => (current ? null : message))
        }}
        {...props}
      />
    </MessageSizeContext>
  )
}

function MessageAvatar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-avatar"
      className={cn(
        "cn-message-avatar flex w-fit shrink-0 items-center justify-center self-end overflow-hidden rounded-full bg-muted",
        className
      )}
      {...props}
    />
  )
}

function MessageContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-content"
      className={cn(
        "cn-message-content flex w-full min-w-0 flex-col wrap-break-word",
        className
      )}
      {...props}
    />
  )
}

function MessageHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-header"
      className={cn(
        "cn-message-header flex max-w-full min-w-0 items-center",
        className
      )}
      {...props}
    />
  )
}

function MessageFooter({
  reveal = "always",
  className,
  ...props
}: React.ComponentProps<"div"> & MessageRevealProps) {
  return (
    <div
      data-slot="message-footer"
      data-reveal={reveal}
      className={cn(
        "cn-message-footer flex max-w-full min-w-0 items-center group-data-[align=end]/message:justify-end",
        className
      )}
      {...props}
    />
  )
}

function MessageBubbleGroup({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="message-bubble-group"
      className={cn("cn-message-bubble-group flex min-w-0 flex-col", className)}
      {...props}
    />
  )
}

const messageBubbleVariants = cva(
  "cn-message-bubble group/message-bubble relative flex w-fit min-w-0 flex-col",
  {
    variants: {
      variant: {
        default: "cn-message-bubble-variant-default",
        secondary: "cn-message-bubble-variant-secondary",
        muted: "cn-message-bubble-variant-muted",
        tinted: "cn-message-bubble-variant-tinted",
        outline: "cn-message-bubble-variant-outline",
        ghost: "cn-message-bubble-variant-ghost",
        destructive: "cn-message-bubble-variant-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function MessageBubble({
  variant = "default",
  align = "start",
  className,
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof messageBubbleVariants> & {
    align?: "start" | "end"
  }) {
  return (
    <div
      data-slot="message-bubble"
      data-variant={variant}
      data-align={align}
      className={cn(messageBubbleVariants({ variant }), className)}
      {...props}
    />
  )
}

function MessageBubbleContent({
  className,
  render,
  ...props
}: useRender.ComponentProps<"div">) {
  return useRender({
    defaultTagName: "div",
    props: mergeProps<"div">(
      {
        className: cn(
          "cn-message-bubble-content w-fit max-w-full min-w-0 overflow-hidden wrap-break-word [button]:text-left [button,a]:transition-colors",
          className
        ),
      },
      props
    ),
    render,
    state: {
      slot: "message-bubble-content",
    },
  })
}

/**
 * A mention in a message: Chat Input's chip once sent, in the tint of its
 * sigil (files @, skills /, artifacts $, cards #) or, without one, its kind.
 * With an `icon` the icon takes the sigil's place; the sigil stays in the
 * text for copying and screen readers.
 */
function MessageMention({
  kind,
  sigil: givenSigil,
  icon,
  className,
  children,
  render,
  ...props
}: useRender.ComponentProps<"span"> & {
  /** What it names, such as `file`, `skill` or `person`; tints a label without a sigil. */
  kind?: string
  /** The label's sigil, when it isn't one of @, /, $ and #. */
  sigil?: string
  /** Drawn in the sigil's place, such as a file-type icon. */
  icon?: React.ReactNode
}) {
  const label = typeof children === "string" ? children : undefined
  const parsed = label
    ? getMentionName(label, givenSigil ? [givenSigil] : undefined)
    : undefined
  const sigil = givenSigil ?? parsed?.sigil
  const content =
    icon && parsed?.sigil ? (
      <>
        <span className="sr-only">{parsed.sigil}</span>
        <span
          aria-hidden="true"
          data-slot="message-mention-icon"
          className="cn-message-mention-icon"
        >
          {icon}
        </span>
        {parsed.name}
      </>
    ) : (
      <>
        {icon && (
          <span
            aria-hidden="true"
            data-slot="message-mention-icon"
            className="cn-message-mention-icon"
          >
            {icon}
          </span>
        )}
        {children}
      </>
    )
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn("cn-message-mention", className),
        children: content,
      },
      props
    ),
    render,
    state: {
      slot: "message-mention",
      tone: getMentionTone({ sigil, kind }),
      kind,
    },
  })
}

/**
 * The text of a sent message: its line breaks kept, its mentions drawn as
 * chips, and folded past `maxLines` with Show more, so a pasted log doesn't
 * fill the screen.
 */
function MessageText({
  children,
  parts,
  mentions,
  isKnownMention,
  renderMention,
  maxLines = MESSAGE_TEXT_MAX_LINES,
  className,
  ...props
}: Omit<React.ComponentProps<"div">, "children"> & {
  /** The text as sent. */
  children?: string
  /** Chat Input's `onSubmit` parts, as stored; drawn in place of `children`. */
  parts?: readonly MessageTextPart[]
  /** Sigils whose mentions become chips, as on Chat Input's textarea. */
  mentions?: readonly string[]
  /** Whether a mention names something real; unknown ones stay text. */
  isKnownMention?: (mention: string) => boolean
  /** Draws a mention, for example as a link that opens the file. */
  renderMention?: (mention: MessageMentionData) => React.ReactNode
  /** Lines shown before the text folds; `false` never folds. */
  maxLines?: number | false
}) {
  const bodyId = React.useId()
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const [isExpanded, setExpanded] = React.useState(false)
  const canFold = maxLines !== false && maxLines > 0
  const sigilKey = mentions?.length ? mentions.join(" ") : undefined
  const segments = React.useMemo(
    () =>
      getMessageTextSegments({
        text: children,
        parts,
        mentions: sigilKey?.split(" "),
        isKnownMention,
      }),
    [children, parts, sigilKey, isKnownMention]
  )
  const [isClipped, setClipped] = React.useState(() =>
    hasMoreLines(segments, maxLines || Infinity)
  )

  // Decided before paint, so the fold and its button never jump in. A width
  // change rewraps the text, so the observer measures again.
  React.useLayoutEffect(() => {
    const body = bodyRef.current
    if (!body || !canFold || isExpanded) return
    const measure = () =>
      setClipped(isMessageTextClipped(body.scrollHeight, body.clientHeight))
    // In a long thread the browser skips rows out of view. Measuring one would
    // lay it out, so the observer does it when the row is about to be seen.
    if (body.checkVisibility?.({ contentVisibilityAuto: true }) ?? true) {
      measure()
    }
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    return () => observer.disconnect()
  }, [canFold, isExpanded, segments])

  return (
    <div
      data-slot="message-text"
      data-clipped={canFold && isClipped && !isExpanded ? "" : undefined}
      data-expanded={isExpanded ? "" : undefined}
      className={cn(
        "cn-message-text group/message-text flex min-w-0 flex-col",
        className
      )}
      {...props}
    >
      <div
        ref={bodyRef}
        id={bodyId}
        data-slot="message-text-body"
        className="cn-message-text-body min-w-0 whitespace-pre-wrap"
        style={
          canFold
            ? ({ "--message-text-max-lines": maxLines } as React.CSSProperties)
            : undefined
        }
      >
        {segments.map((segment, index) =>
          segment.type === "text" ? (
            <React.Fragment key={index}>{segment.text}</React.Fragment>
          ) : (
            <React.Fragment key={index}>
              {renderMention ? (
                renderMention(segment.mention)
              ) : (
                <MessageMention
                  kind={segment.mention.kind}
                  sigil={segment.mention.sigil}
                >
                  {segment.mention.label}
                </MessageMention>
              )}
            </React.Fragment>
          )
        )}
      </div>
      {canFold && (isClipped || isExpanded) && (
        <button
          type="button"
          data-slot="message-text-toggle"
          aria-expanded={isExpanded}
          aria-controls={bodyId}
          className="cn-message-text-toggle self-start"
          onClick={() => setExpanded((current) => !current)}
        >
          {isExpanded ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  )
}

const messageReactionsVariants = cva(
  "cn-message-reactions absolute z-10 flex w-fit items-center justify-center",
  {
    variants: {
      side: {
        top: "cn-message-reactions-side-top",
        bottom: "cn-message-reactions-side-bottom",
      },
      align: {
        start: "cn-message-reactions-align-start",
        end: "cn-message-reactions-align-end",
      },
    },
    defaultVariants: {
      side: "bottom",
      align: "end",
    },
  }
)

function MessageReactions({
  side = "bottom",
  align = "end",
  className,
  ...props
}: React.ComponentProps<"div"> & {
  align?: "start" | "end"
  side?: "top" | "bottom"
}) {
  return (
    <div
      data-slot="message-reactions"
      data-align={align}
      data-side={side}
      className={cn(messageReactionsVariants({ side, align }), className)}
      {...props}
    />
  )
}

export {
  MessageGroup,
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageContent,
  MessageFooter,
  MessageHeader,
  MessageMention,
  MessageReactions,
  MessageText,
  useMessageSize,
}
export type { MessageMentionData, MessageSize, MessageTextPart }

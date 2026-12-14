"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

import { mergeProps, useRender } from "@/registry/bases/__base__/lib/use-render"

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
  onPointerDown,
  onPointerUp,
  ...props
}: React.ComponentProps<"div"> & { align?: "start" | "end" }) {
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
    <div
      data-slot="message"
      data-align={align}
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
          event.target instanceof Element ? event.target.closest(OWN_TAP) : null
        if (own && own !== event.currentTarget) return
        const message = event.currentTarget
        setRevealed((current) => (current ? null : message))
      }}
      {...props}
    />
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
  MessageReactions,
}

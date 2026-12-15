import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

import { useMotion } from "@/registry/native/lib/motion"
import { renderSlot, type RenderProps } from "@/registry/native/lib/render"
import { renderTextChildren, TextStyle } from "@/registry/native/ui/text"

type MessageAlign = "start" | "end"

type MessageReveal = "always" | "hover"

type PartProps = {
  children?: React.ReactNode
  variant?: string
  reveal?: MessageReveal
}

// React Native has no group-data-* or group-has-*: parts read the message's
// alignment, what it holds and whether a press revealed it from here.
const MessageContext = React.createContext<{
  align: MessageAlign
  hasFooter: boolean
  hasGhost: boolean
  isRevealed: boolean
}>({ align: "start", hasFooter: false, hasGhost: false, isRevealed: false })

// Which edges a bubble shares with a neighbour from the same sender: the
// website's `:not(:first-child)` and `:not(:last-child)` in a group.
type Joins = { top: boolean; bottom: boolean }

const JoinContext = React.createContext<Joins>({ top: false, bottom: false })

/** Shares the edges a child meets its neighbours on. */
function JoinProvider({
  top,
  bottom,
  children,
}: Joins & { children: React.ReactNode }) {
  const joins = React.useMemo(() => ({ top, bottom }), [top, bottom])
  return <JoinContext value={joins}>{children}</JoinContext>
}

/** Hands each element child the edges it shares with its neighbours. */
function joinChildren(children: React.ReactNode, outer: Joins) {
  const items = React.Children.toArray(children)
  const last = items.length - 1
  return items.map((child, index) =>
    React.isValidElement(child) ? (
      <JoinProvider
        key={child.key ?? index}
        top={index > 0 || outer.top}
        bottom={index < last || outer.bottom}
      >
        {child}
      </JoinProvider>
    ) : (
      child
    )
  )
}

/** Whether anything written below `children` matches. */
function hasPart(
  children: React.ReactNode,
  matches: (element: React.ReactElement<PartProps>) => boolean
): boolean {
  return React.Children.toArray(children).some(
    (child) =>
      React.isValidElement<PartProps>(child) &&
      (matches(child) || hasPart(child.props.children, matches))
  )
}

function MessageGroup({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  return (
    <View
      data-slot="message-group"
      className={cn("cn-message-group min-w-0 flex-col", className)}
      {...props}
    >
      {renderTextChildren(
        joinChildren(children, { top: false, bottom: false })
      )}
    </View>
  )
}

function Message({
  className,
  align = "start",
  children,
  ...props
}: React.ComponentProps<typeof View> & { align?: "start" | "end" }) {
  const hasFooter = hasPart(children, (part) => part.type === MessageFooter)
  const hasGhost = hasPart(children, (part) => part.props.variant === "ghost")
  // A row that waits for hover on the website waits for a press here: the
  // message becomes pressable, and a press shows or hides it. Buttons inside
  // keep their own presses.
  const hasReveal = hasPart(children, (part) => part.props.reveal === "hover")
  const [isRevealed, setRevealed] = React.useState(false)
  const context = React.useMemo(
    () => ({
      align,
      hasFooter,
      hasGhost,
      isRevealed: hasReveal && isRevealed,
    }),
    [align, hasFooter, hasGhost, hasReveal, isRevealed]
  )
  const rowProps = {
    "data-slot": "message",
    "data-align": align,
    "data-revealed": hasReveal && isRevealed,
    className: cn(
      "cn-message relative w-full min-w-0 flex-row data-[align=end]:flex-row-reverse",
      className
    ),
  }
  return (
    <MessageContext value={context}>
      <TextStyle className="cn-message-text">
        {hasReveal ? (
          <Pressable
            {...rowProps}
            // The message isn't a control: its parts stay their own
            // accessibility elements.
            accessible={false}
            onPress={() => setRevealed((current) => !current)}
            {...props}
          >
            {renderTextChildren(children)}
          </Pressable>
        ) : (
          <View {...rowProps} {...props}>
            {renderTextChildren(children)}
          </View>
        )}
      </TextStyle>
    </MessageContext>
  )
}

function MessageAvatar({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { hasFooter } = React.use(MessageContext)
  return (
    <View
      data-slot="message-avatar"
      data-footer={hasFooter}
      className={cn(
        "cn-message-avatar shrink-0 items-center justify-center self-end overflow-hidden",
        className
      )}
      {...props}
    >
      {renderTextChildren(children)}
    </View>
  )
}

function MessageContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { align } = React.use(MessageContext)
  // The website's `*:data-slot:self-end`: every part, whatever its own alignment.
  const content =
    align === "end"
      ? React.Children.map(children, (child) =>
          React.isValidElement<{ className?: string }>(child) &&
          child.type !== React.Fragment
            ? React.cloneElement(child, {
                className: cn("self-end", child.props.className),
              })
            : child
        )
      : children
  return (
    <View
      data-slot="message-content"
      className={cn("cn-message-content min-w-0 flex-1 flex-col", className)}
      {...props}
    >
      {renderTextChildren(content)}
    </View>
  )
}

function MessageHeader({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { hasGhost } = React.use(MessageContext)
  return (
    <TextStyle className="cn-message-header-text">
      <View
        data-slot="message-header"
        data-ghost={hasGhost}
        className={cn(
          "cn-message-header max-w-full min-w-0 flex-row items-center",
          className
        )}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </TextStyle>
  )
}

function MessageFooter({
  reveal = "always",
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  /**
   * `hover` keeps the row in its place but out of sight until a press on
   * the message, as the website waits for the pointer. Nothing moves when
   * it shows.
   */
  reveal?: MessageReveal
}) {
  const { align, hasGhost, isRevealed } = React.use(MessageContext)
  const isShown = reveal === "always" || isRevealed
  const motion = useMotion("feedback")
  const opacity = useSharedValue(isShown ? 1 : 0)
  React.useEffect(() => {
    opacity.value = withTiming(isShown ? 1 : 0, {
      duration: isShown ? motion.enterMs : motion.exitMs,
      easing: isShown ? motion.enterEasing : motion.exitEasing,
    })
  }, [isShown, motion, opacity])
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return (
    <TextStyle className="cn-message-footer-text">
      <Animated.View
        data-slot="message-footer"
        data-align={align}
        data-ghost={hasGhost}
        data-reveal={reveal}
        pointerEvents={isShown ? "auto" : "none"}
        className={cn(
          "cn-message-footer max-w-full min-w-0 flex-row items-center",
          className
        )}
        style={[fade, style]}
        {...props}
      >
        {renderTextChildren(children)}
      </Animated.View>
    </TextStyle>
  )
}

type MessageBubbleAlign = "start" | "end"
type MessageBubbleVariant = NonNullable<
  VariantProps<typeof messageBubbleVariants>["variant"]
>

// React Native has no `*:data-[slot=message-bubble-content]`: the content reads the
// bubble's variant and alignment from here, and holds the fill itself.
const MessageBubbleContext = React.createContext<{
  variant: MessageBubbleVariant
  align: MessageBubbleAlign
  side: MessageBubbleAlign
  joins: Joins
}>({
  variant: "default",
  align: "start",
  side: "start",
  joins: { top: false, bottom: false },
})

function MessageBubbleGroup({
  className,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const outer = React.use(JoinContext)
  return (
    <View
      data-slot="message-bubble-group"
      className={cn("cn-message-bubble-group min-w-0 flex-col", className)}
      {...props}
    >
      {renderTextChildren(joinChildren(children, outer))}
    </View>
  )
}

const messageBubbleVariants = cva(
  "cn-message-bubble relative min-w-0 flex-col self-start",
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
  children,
  ...props
}: React.ComponentProps<typeof View> &
  VariantProps<typeof messageBubbleVariants> & {
    align?: "start" | "end"
  }) {
  const message = React.use(MessageContext)
  const joins = React.use(JoinContext)
  // The side the bubble hangs from: its own, or its message's.
  const side = message.align === "end" ? "end" : align
  const context = React.useMemo(
    () => ({ variant: variant ?? "default", align, side, joins }),
    [variant, align, side, joins]
  )
  return (
    <MessageBubbleContext value={context}>
      <View
        data-slot="message-bubble"
        data-variant={variant}
        data-align={align}
        className={cn(messageBubbleVariants({ variant }), className)}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </MessageBubbleContext>
  )
}

const messageBubbleContentVariants = cva(
  "cn-message-bubble-content max-w-full min-w-0 self-start overflow-hidden",
  {
    variants: {
      variant: {
        default: "cn-message-bubble-content-variant-default",
        secondary: "cn-message-bubble-content-variant-secondary",
        muted: "cn-message-bubble-content-variant-muted",
        tinted: "cn-message-bubble-content-variant-tinted",
        outline: "cn-message-bubble-content-variant-outline",
        ghost: "cn-message-bubble-content-variant-ghost",
        destructive: "cn-message-bubble-content-variant-destructive",
      },
    },
  }
)

const messageBubbleTextVariants = cva("cn-message-bubble-text", {
  variants: {
    variant: {
      default: "cn-message-bubble-text-variant-default",
      secondary: "cn-message-bubble-text-variant-secondary",
      muted: "cn-message-bubble-text-variant-muted",
      tinted: "cn-message-bubble-text-variant-tinted",
      outline: "cn-message-bubble-text-variant-outline",
      ghost: "cn-message-bubble-text-variant-ghost",
      destructive: "cn-message-bubble-text-variant-destructive",
    },
  },
})

const messageBubbleOutlineActionText = cva(
  "cn-message-bubble-text-outline-action"
)

function MessageBubbleContent({
  className,
  render,
  asChild,
  children,
  ...props
}: React.ComponentProps<typeof View> & RenderProps) {
  const { variant, align, side, joins } = React.use(MessageBubbleContext)
  const isAction = Boolean(render || asChild)
  const shared = {
    "data-slot": "message-bubble-content",
    "data-variant": variant,
    "data-align": align,
    // The corners shared with a neighbour, on the side the bubble hangs from.
    "data-joined-ss": joins.top && side === "start",
    "data-joined-se": joins.top && side === "end",
    "data-joined-es": joins.bottom && side === "start",
    "data-joined-ee": joins.bottom && side === "end",
    className: cn(messageBubbleContentVariants({ variant }), className),
    // A ghost action is only its text, so it reaches for a full touch target.
    ...(isAction && variant === "ghost" ? { hitSlop: 10 } : {}),
    ...props,
  }
  const slotted = renderSlot(
    { render, asChild },
    shared,
    render ? renderTextChildren(children ?? render.props.children) : children
  )
  return (
    <TextStyle
      className={cn(
        messageBubbleTextVariants({ variant }),
        isAction && variant === "outline" && messageBubbleOutlineActionText()
      )}
    >
      {slotted ?? <View {...shared}>{renderTextChildren(children)}</View>}
    </TextStyle>
  )
}

const messageReactionsVariants = cva(
  "cn-message-reactions absolute z-10 flex-row items-center justify-center",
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
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  align?: "start" | "end"
  side?: "top" | "bottom"
}) {
  return (
    <TextStyle className="cn-message-reactions-text">
      <View
        data-slot="message-reactions"
        data-align={align}
        data-side={side}
        className={cn(messageReactionsVariants({ side, align }), className)}
        {...props}
      >
        {renderTextChildren(children)}
      </View>
    </TextStyle>
  )
}

export {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageBubbleGroup,
  MessageContent,
  MessageFooter,
  MessageGroup,
  MessageHeader,
  MessageReactions,
}

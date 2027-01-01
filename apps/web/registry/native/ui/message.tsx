import * as React from "react"
import { IconProvider } from "@fabricator-ui/icons-react-native"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Pressable, View } from "react-native"
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useCSSVariable } from "uniwind"

import {
  getMentionName,
  getMentionTone,
  type MentionTone,
} from "@/registry/fabricator/shared/lib/mention-model"
import {
  getMessageTextSegments,
  hasMoreLines,
  MESSAGE_TEXT_MAX_LINES,
  type MessageMentionData,
  type MessageTextPart,
} from "@/registry/fabricator/shared/lib/message-model"
import { useMotion } from "@/registry/native/lib/motion"
import { parseNumber } from "@/registry/native/lib/motion-tokens"
import { type RenderProps, renderSlot } from "@/registry/native/lib/render"
import { renderTextChildren, Text, TextStyle } from "@/registry/native/ui/text"

type MessageAlign = "start" | "end"

type MessageSize = "sm" | "default" | "lg"

// The reading size parts inside a message follow (Message Response reads it
// to size its Markdown).
const MessageSizeContext = React.createContext<MessageSize>("default")

/** The reading size of the message around a part. */
function useMessageSize() {
  return React.use(MessageSizeContext)
}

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

// Sizes are classes rather than `data-[size]` variants: a TextStyle resolves a
// variant by dropping its prefix, and a class that only appears behind a
// prefix is never generated.
const messageTextVariants = cva("", {
  variants: {
    size: {
      sm: "cn-message-text-size-sm",
      default: "cn-message-text-size-default",
      lg: "cn-message-text-size-lg",
    } satisfies Record<MessageSize, string>,
  },
})

function Message({
  className,
  align = "start",
  size = "default",
  children,
  ...props
}: React.ComponentProps<typeof View> & {
  align?: "start" | "end"
  /** The reading size: 14, 16 or 18pt (Markdown's sizes), at every density. */
  size?: MessageSize
}) {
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
    "data-size": size,
    "data-revealed": hasReveal && isRevealed,
    className: cn(
      "cn-message relative w-full min-w-0 flex-row data-[align=end]:flex-row-reverse",
      className
    ),
  }
  return (
    <MessageSizeContext value={size}>
      <MessageContext value={context}>
        <TextStyle className={messageTextVariants({ size })}>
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
    </MessageSizeContext>
  )
}

function MessageAvatar({
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof View>) {
  const { hasFooter } = React.use(MessageContext)
  // Lifted to the bubble over a footer: its caption line and the gap above.
  const [footerLine, gap] = useCSSVariable(["--type-sm-leading", "--density-8"])
  const lift = parseNumber(footerLine, 20) + parseNumber(gap, 8)
  return (
    <View
      data-slot="message-avatar"
      data-footer={hasFooter}
      className={cn(
        "cn-message-avatar shrink-0 items-center justify-center self-end overflow-hidden",
        className
      )}
      style={[hasFooter ? { transform: [{ translateY: -lift }] } : null, style]}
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
        data-revealed={isShown}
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

const messageBubbleTextVariants = cva("", {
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
  const size = useMessageSize()
  const isAction = Boolean(render || asChild)
  const shared = {
    "data-slot": "message-bubble-content",
    "data-variant": variant,
    "data-align": align,
    "data-size": size,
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
        messageTextVariants({ size }),
        messageBubbleTextVariants({ variant }),
        isAction && variant === "outline" && messageBubbleOutlineActionText()
      )}
    >
      {slotted ?? <View {...shared}>{renderTextChildren(children)}</View>}
    </TextStyle>
  )
}

const messageMentionVariants = cva("cn-message-mention", {
  variants: {
    tone: {
      info: "cn-message-mention-tone-info",
      skill: "cn-message-mention-tone-skill",
      warning: "cn-message-mention-tone-warning",
      success: "cn-message-mention-tone-success",
      primary: "cn-message-mention-tone-primary",
    } satisfies Record<MentionTone, string>,
  },
})

// Keeps an inline icon on its name's line.
const WORD_JOINER = "\u2060"

/**
 * A mention in sent text or a reply: the composer's colour for its sigil or
 * `kind`, and an icon in the sigil's place. Renders inside a Text.
 */
function MessageMention({
  kind,
  sigil: givenSigil,
  icon,
  render,
  asChild,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<typeof Text> &
  RenderProps & {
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
  const tone = getMentionTone({ sigil, kind })
  // Skills take the syntax keyword's violet, as the composer's chips do.
  const keyword = useCSSVariable("--syntax-keyword")
  const skillColor =
    tone === "skill" && typeof keyword === "string" ? keyword : undefined
  const tint = skillColor ? { color: skillColor } : undefined
  const iconSize = parseNumber(useCSSVariable("--density-icon-16"), 16)
  const iconNode = icon ? (
    <View
      aria-hidden
      importantForAccessibility="no"
      data-slot="message-mention-icon"
      className="cn-message-mention-icon"
    >
      {skillColor ? (
        <IconProvider size={iconSize} color={skillColor}>
          {icon}
        </IconProvider>
      ) : (
        icon
      )}
    </View>
  ) : null
  // An icon takes the sigil's place, joined to the name so a line never
  // breaks between them. (Nested Text isn't its own element to a screen
  // reader, so the name reads within its sentence.)
  const content = iconNode ? (
    <>
      {iconNode}
      {WORD_JOINER}
      {parsed?.sigil ? parsed.name : children}
    </>
  ) : (
    children
  )
  const shared = {
    "data-slot": "message-mention",
    "data-tone": tone,
    ...(kind !== undefined && { "data-kind": kind }),
    className: cn(messageMentionVariants({ tone }), className),
    style: [tint, style],
    ...props,
  }
  return (
    <TextStyle className={messageMentionVariants({ tone })}>
      {renderSlot({ render, asChild }, shared, content) ?? (
        <Text {...shared}>{content}</Text>
      )}
    </TextStyle>
  )
}

/**
 * The person's text: line breaks kept, mentions as chips, folded past
 * `maxLines` with Show more.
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
}: Omit<React.ComponentProps<typeof View>, "children"> & {
  /** The text as sent. */
  children?: string
  /** Chat Input's `onSubmit` parts, as stored; drawn in place of `children`. */
  parts?: readonly MessageTextPart[]
  /** Sigils whose mentions become chips, as on Chat Input's textarea. */
  mentions?: readonly string[]
  /** Whether a mention names something real; unknown ones stay text. */
  isKnownMention?: (mention: string) => boolean
  /** Draws a mention, for example as a chip that opens the file. */
  renderMention?: (mention: MessageMentionData) => React.ReactNode
  /** Lines shown before the text folds; `false` never folds. */
  maxLines?: number | false
}) {
  const [isExpanded, setExpanded] = React.useState(false)
  const lineLimit = maxLines === false ? 0 : maxLines
  const canFold = lineLimit > 0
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
    hasMoreLines(segments, lineLimit || Infinity)
  )
  const content = segments.map((segment, index) =>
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
  )
  const isFolded = canFold && !isExpanded
  return (
    <View
      data-slot="message-text"
      data-clipped={isFolded && isClipped}
      data-expanded={isExpanded}
      className={cn("cn-message-text min-w-0 flex-col", className)}
      {...props}
    >
      {isFolded && (
        // Laid out in full, out of sight: its line count says whether the
        // shown text is cut, without the shown text ever growing first.
        <View
          aria-hidden
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          pointerEvents="none"
          className="absolute inset-x-0 top-0 opacity-0"
        >
          <Text
            onTextLayout={(event) =>
              setClipped(event.nativeEvent.lines.length > lineLimit)
            }
          >
            {content}
          </Text>
        </View>
      )}
      <Text
        data-slot="message-text-body"
        className="cn-message-text-body"
        lines={isFolded ? lineLimit : undefined}
      >
        {content}
      </Text>
      {canFold && (isClipped || isExpanded) && (
        <Pressable
          data-slot="message-text-toggle"
          accessibilityRole="button"
          accessibilityState={{ expanded: isExpanded }}
          hitSlop={8}
          className="cn-message-text-toggle self-start"
          onPress={() => setExpanded((current) => !current)}
        >
          <Text className="cn-message-text-toggle-text">
            {isExpanded ? "Show less" : "Show more"}
          </Text>
        </Pressable>
      )}
    </View>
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
  MessageMention,
  MessageReactions,
  MessageText,
  useMessageSize,
}
export type { MessageMentionData, MessageSize, MessageTextPart }

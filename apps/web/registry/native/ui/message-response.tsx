import * as React from "react"
import { cn } from "cn"
import { View } from "react-native"
import Animated from "react-native-reanimated"

import { useLiveText } from "@/registry/fabricator/shared/lib/live-text"
import { useStreamingText } from "@/registry/fabricator/shared/lib/markdown-stream"
import {
  getMentionName,
  getMentionTone,
} from "@/registry/fabricator/shared/lib/mention-model"
import { useReducedMotion } from "@/registry/native/lib/motion-policy"
import {
  Markdown,
  type MarkdownComponents,
  type MarkdownMentionProps,
  type MarkdownSize,
} from "@/registry/native/ui/markdown"
import {
  MessageMention,
  type MessageMentionData,
  useMessageSize,
} from "@/registry/native/ui/message"
import { usePulse } from "@/registry/native/ui/skeleton"
import { Text } from "@/registry/native/ui/text"

// An assistant's reply, as the website's: Markdown with no frame, the full
// width of its row, at the message's reading size. Before the first word it
// says it's thinking (a pulse stands in for the website's shimmer), and a
// reply that ends with nothing says so. Mentions the app knows become
// Message's chips.

/** A mention in a reply: inline code that named it says `code`. */
type MessageResponseMention = MessageMentionData & { code: boolean }

const RenderMentionContext = React.createContext<
  ((mention: MessageResponseMention) => React.ReactNode) | undefined
>(undefined)

// One component for every reply, so Markdown's memo holds across tokens; it
// reads how to draw from the reply around it.
function ResponseMention({ label, sigil, code }: MarkdownMentionProps) {
  const renderMention = React.use(RenderMentionContext)
  // Inline code with no sigil is almost always a path.
  const kind = code && sigil === undefined ? "file" : undefined
  if (renderMention) {
    const { name } = getMentionName(label, sigil ? [sigil] : [])
    return renderMention({
      label,
      ...(sigil !== undefined && { sigil }),
      name,
      ...(kind !== undefined && { kind }),
      tone: getMentionTone({ sigil, kind }),
      code,
    })
  }
  return (
    <MessageMention kind={kind} sigil={sigil}>
      {label}
    </MessageMention>
  )
}

function MessageResponseThinking({ children }: { children: React.ReactNode }) {
  const { isWhole } = useLiveText(false)
  const pulse = usePulse(!isWhole)
  return (
    <Animated.View style={pulse} className="self-start">
      <Text
        role="status"
        data-slot="message-response-placeholder"
        className="cn-message-response-placeholder"
      >
        {children}
      </Text>
    </Animated.View>
  )
}

function MessageResponse({
  children = "",
  size: givenSize,
  streaming = false,
  placeholder = "Thinking…",
  empty = "No response",
  components,
  mentions,
  isKnownMention,
  renderMention,
  syntax,
  className,
  ...props
}: Omit<
  React.ComponentProps<typeof Markdown>,
  "size" | "children" | "streaming"
> & {
  /** The reply's Markdown; none yet while it streams in. */
  children?: string
  /** The reply is still arriving. */
  streaming?: boolean
  /** The reading size; the message's when it sits in one. */
  size?: MarkdownSize
  /** Shown with a pulse while `streaming` and nothing has arrived yet. */
  placeholder?: React.ReactNode
  /** Shown when the reply finished with no text. */
  empty?: React.ReactNode
  /** Draws a mention, for example as a chip that opens the file. */
  renderMention?: (mention: MessageResponseMention) => React.ReactNode
}) {
  const messageSize = useMessageSize()
  const size = givenSize ?? messageSize
  const resolved = React.useMemo<MarkdownComponents>(
    () => ({ mention: ResponseMention, ...components }),
    [components]
  )
  // Words flow out at a steady pace rather than in the bursts they arrive in.
  const { isStill, isWhole } = useLiveText(useReducedMotion())
  const revealed = useStreamingText(children, streaming, isStill)
  const isStreaming = streaming || revealed.isRevealing
  const state =
    revealed.text.trim() !== "" ? "text" : isStreaming ? "thinking" : "empty"

  return (
    <View
      data-slot="message-response"
      data-size={size}
      data-state={state}
      className={cn("cn-message-response w-full min-w-0 flex-col", className)}
      {...props}
    >
      {state === "thinking" && (
        <MessageResponseThinking>{placeholder}</MessageResponseThinking>
      )}
      {state === "empty" && (
        <Text
          data-slot="message-response-empty"
          className="cn-message-response-empty"
        >
          {empty}
        </Text>
      )}
      {state === "text" && (
        <RenderMentionContext value={renderMention}>
          <Markdown
            size={size}
            streaming={isStreaming && isWhole ? "whole" : isStreaming}
            components={resolved}
            mentions={mentions}
            isKnownMention={isKnownMention}
            syntax={syntax}
            className="cn-message-response-markdown"
          >
            {revealed.text}
          </Markdown>
        </RenderMentionContext>
      )}
    </View>
  )
}

export { MessageResponse, ResponseMention as MessageResponseMentionChip }
export type { MessageResponseMention }

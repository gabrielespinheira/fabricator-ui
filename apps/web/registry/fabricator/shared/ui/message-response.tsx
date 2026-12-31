"use client"

import * as React from "react"
import { cn } from "cn"

import { useLiveText } from "@/registry/bases/__base__/lib/live-text"
import { useStreamingText } from "@/registry/bases/__base__/lib/markdown-stream"
import {
  getMentionName,
  getMentionTone,
} from "@/registry/bases/__base__/lib/mention-model"
import { useMotionPolicy } from "@/registry/bases/__base__/lib/motion-policy"
import {
  Markdown,
  type MarkdownComponents,
  type MarkdownMentionProps,
  type MarkdownSize,
} from "@/registry/bases/__base__/ui/markdown"
import {
  MessageMention,
  type MessageMentionData,
  useMessageSize,
} from "@/registry/bases/__base__/ui/message"

// An assistant's reply: Markdown with no frame, the full width of its row,
// at the message's reading size. While it streams, words flow out at a
// steady pace whatever bursts they arrive in, the unfinished end is repaired
// and the newest words fade in (Markdown's `streaming`); a dot shows at the
// end only when the reply stalls. Before the first word it says it's
// thinking, and a reply
// that ends with nothing says so. Mentions the app knows become Message's
// chips, so a reply can point at the file it edited.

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
  /** Shown with a shimmer while `streaming` and nothing has arrived yet. */
  placeholder?: React.ReactNode
  /** Shown when the reply finished with no text. */
  empty?: React.ReactNode
  /** Draws a mention, for example as a link that opens the file. */
  renderMention?: (mention: MessageResponseMention) => React.ReactNode
}) {
  const messageSize = useMessageSize()
  const size = givenSize ?? messageSize
  const resolved = React.useMemo<MarkdownComponents>(
    () => ({ mention: ResponseMention, ...components }),
    [components]
  )
  // Words flow out at a steady pace rather than in the bursts they arrive in.
  const { isStill, isWhole } = useLiveText(useMotionPolicy().still)
  const revealed = useStreamingText(children, streaming, isStill)
  const isStreaming = streaming || revealed.isRevealing
  const state =
    revealed.text.trim() !== "" ? "text" : isStreaming ? "thinking" : "empty"

  return (
    <div
      data-slot="message-response"
      data-size={size}
      data-state={state}
      className={cn(
        "cn-message-response flex w-full min-w-0 flex-col",
        className
      )}
      {...props}
    >
      {state === "thinking" && (
        <span
          role="status"
          data-slot="message-response-placeholder"
          data-motion={isWhole ? "off" : undefined}
          className="cn-message-response-placeholder"
        >
          {placeholder}
        </span>
      )}
      {state === "empty" && (
        <span
          data-slot="message-response-empty"
          className="cn-message-response-empty"
        >
          {empty}
        </span>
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
    </div>
  )
}

export { MessageResponse, ResponseMention as MessageResponseMentionChip }
export type { MessageResponseMention }

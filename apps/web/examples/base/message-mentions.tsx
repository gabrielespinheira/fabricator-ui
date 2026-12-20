"use client"

import { BoxIcon, ScanSearchIcon, SquareKanbanIcon } from "@fabricator-ui/icons"
import { FileTypeIcon } from "@fabricator-ui/icons/files"

import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageMention,
  type MessageMentionData,
  MessageText,
  type MessageTextPart,
} from "@/styles/base-fabricator/ui/message"

// Chat Input's `onSubmit` parts, stored with the message as they came.
const PARTS: MessageTextPart[] = [
  { type: "text", text: "Review " },
  { type: "mention", kind: "file", id: "src/app.tsx", label: "@src/app.tsx" },
  { type: "text", text: " with " },
  { type: "mention", kind: "skill", id: "code-review", label: "/code-review" },
  { type: "text", text: ", then update " },
  { type: "mention", kind: "card", id: "612", label: "#612" },
  { type: "text", text: " and " },
  {
    type: "mention",
    kind: "artifact",
    id: "launch-brief",
    label: "$launch-brief",
  },
  { type: "text", text: "." },
]

// The same kind of message stored as plain text: sigils and the app's list
// of what exists find the mentions. @nobody and the email stay text.
const TEXT =
  "Ask @nobody, or mail ops@acme.dev. Meanwhile, run /code-review on @src/app.tsx."
const KNOWN = new Set(["@src/app.tsx", "/code-review"])

function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

const ICONS: Record<string, React.ReactNode> = {
  skill: <ScanSearchIcon />,
  card: <SquareKanbanIcon />,
  artifact: <BoxIcon />,
}

// Each kind with its icon; the sigil stays for screen readers.
function renderMention(mention: MessageMentionData) {
  const kind =
    mention.kind ??
    (mention.sigil === "/" ? "skill" : mention.sigil === "@" ? "file" : "")
  return (
    <MessageMention
      kind={kind}
      sigil={mention.sigil}
      icon={ICONS[kind] ?? <FileTypeIcon name={mention.name} kind="file" />}
    >
      {mention.label}
    </MessageMention>
  )
}

export function MessageMentions() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-10">
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              <MessageText parts={PARTS} renderMention={renderMention} />
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
      <Message align="end">
        <MessageContent>
          <MessageBubble>
            <MessageBubbleContent>
              <MessageText
                mentions={["@", "/"]}
                isKnownMention={isKnownMention}
                renderMention={renderMention}
              >
                {TEXT}
              </MessageText>
            </MessageBubbleContent>
          </MessageBubble>
        </MessageContent>
      </Message>
    </div>
  )
}

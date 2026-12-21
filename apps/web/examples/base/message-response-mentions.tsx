"use client"

import { BoxIcon, ScanSearchIcon } from "@fabricator-ui/icons"
import { FileTypeIcon } from "@fabricator-ui/icons/files"
import { toast } from "sonner"

import {
  Message,
  MessageContent,
  MessageMention,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageResponse,
  type MessageResponseMention,
} from "@/styles/base-fabricator/ui/message-response"

const REPLY = `I ran /code-review on @src/cart.tsx. Two findings:

1. \`src/cart/totals.ts\` rounds each line before summing.
2. The tax table in $tax-rates is a year old.

Inline code the app doesn't know stays code: \`roundHalfEven\`. Code blocks, links and emails are never scanned:

\`\`\`ts
import { sum } from "@src/cart.tsx"
\`\`\`

Questions go to [@src/cart.tsx's owner](https://example.com) or billing@acme.dev.`

// The app's files, skills and artifacts. Inline code is asked about too,
// so a path the model wrote as code becomes a chip.
const KNOWN = new Set([
  "/code-review",
  "@src/cart.tsx",
  "src/cart/totals.ts",
  "$tax-rates",
])

function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

function renderMention(mention: MessageResponseMention) {
  const icon =
    mention.sigil === "/" ? (
      <ScanSearchIcon />
    ) : mention.sigil === "$" ? (
      <BoxIcon />
    ) : (
      <FileTypeIcon name={mention.name} kind="file" />
    )
  return (
    <MessageMention
      kind={mention.kind}
      sigil={mention.sigil}
      icon={icon}
      render={
        <button
          type="button"
          onClick={() => toast(`Opening ${mention.name}`)}
        />
      }
    >
      {mention.label}
    </MessageMention>
  )
}

export function MessageResponseMentions() {
  return (
    <div className="w-full max-w-xl py-10">
      <Message>
        <MessageContent>
          <MessageResponse
            mentions={["@", "/", "$"]}
            isKnownMention={isKnownMention}
            renderMention={renderMention}
          >
            {REPLY}
          </MessageResponse>
        </MessageContent>
      </Message>
    </div>
  )
}

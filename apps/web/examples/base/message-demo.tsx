"use client"

import * as React from "react"
import { ScanSearchIcon } from "@fabricator-ui/icons"
import { FileTypeIcon } from "@fabricator-ui/icons/files"
import { toast } from "sonner"

import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "@/styles/base-fabricator/ui/attachment"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageFooter,
  MessageMention,
  MessageText,
  type MessageMentionData,
} from "@/styles/base-fabricator/ui/message"
import {
  MessageActionCopy,
  MessageActionFeedback,
  MessageActions,
  type MessageFeedback,
} from "@/styles/base-fabricator/ui/message-actions"
import { MessageResponse } from "@/styles/base-fabricator/ui/message-response"

const QUESTION =
  "Totals on the cart page are off by the tax again. Can you fix @checkout.ts with /review before we ship?"

const REPLY = `The tax is applied twice: \`applyTax\` runs in @checkout.ts and again in \`src/cart/totals.ts\`. I followed /review and made three changes:

1. Removed the second call from \`src/cart/totals.ts\`.
2. Added a regression test in \`src/checkout.test.ts\`.
3. Rounded once, at the end, so cents never drift.

\`\`\`ts title="src/checkout.ts"
export function getTotal(cart: Cart) {
  const subtotal = sum(cart.items)
  return round(applyTax(subtotal, cart.region))
}
\`\`\`

All 48 tests pass. Want me to open a pull request?`

// What the app knows: its files and skills. Anything else stays text.
const KNOWN = new Set([
  "@checkout.ts",
  "/review",
  "src/cart/totals.ts",
  "src/checkout.test.ts",
])
const MENTIONS = ["@", "/"]

function isKnownMention(mention: string) {
  return KNOWN.has(mention)
}

// A chip that opens what it names, with the file's or skill's icon.
function renderMention(mention: MessageMentionData) {
  const isSkill = mention.sigil === "/" || mention.kind === "skill"
  return (
    <MessageMention
      kind={isSkill ? "skill" : "file"}
      sigil={mention.sigil}
      icon={
        isSkill ? (
          <ScanSearchIcon />
        ) : (
          <FileTypeIcon name={mention.name} kind="file" />
        )
      }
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

export function MessageDemo() {
  const [rating, setRating] = React.useState<MessageFeedback | null>(null)
  return (
    <div className="flex w-full max-w-xl flex-col gap-(--density-24) py-10">
      <Message align="end">
        <MessageContent>
          <Attachment size="sm">
            <AttachmentMedia>
              <FileTypeIcon name="cart-total.png" className="size-5" />
            </AttachmentMedia>
            <AttachmentContent>
              <AttachmentTitle>cart-total.png</AttachmentTitle>
              <AttachmentDescription>184 KB</AttachmentDescription>
            </AttachmentContent>
          </Attachment>
          <MessageBubble>
            <MessageBubbleContent>
              <MessageText
                mentions={MENTIONS}
                isKnownMention={isKnownMention}
                renderMention={renderMention}
              >
                {QUESTION}
              </MessageText>
            </MessageBubbleContent>
          </MessageBubble>
          <MessageFooter reveal="hover">
            <MessageActions>
              <MessageActionCopy text={QUESTION} />
            </MessageActions>
            <time dateTime="2026-12-17T09:41">9:41 AM</time>
          </MessageFooter>
        </MessageContent>
      </Message>
      <Message>
        <MessageContent>
          <MessageResponse
            mentions={MENTIONS}
            isKnownMention={isKnownMention}
            renderMention={renderMention}
          >
            {REPLY}
          </MessageResponse>
          <MessageFooter>
            <MessageActions>
              <MessageActionCopy text={REPLY} />
              <MessageActionFeedback value={rating} onValueChange={setRating} />
            </MessageActions>
          </MessageFooter>
        </MessageContent>
      </Message>
    </div>
  )
}

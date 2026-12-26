"use client"

import {
  Attachment,
  AttachmentPreview,
} from "@/styles/base-fabricator/ui/attachment"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"

export function MessageAttachmentDemo() {
  return (
    <AttachmentPreview>
      <div className="flex w-full max-w-sm flex-col gap-(--density-gap-32) py-12">
        <Message align="end">
          <MessageContent>
            <Attachment
              orientation="vertical"
              className="self-end"
              file={{
                name: "workspace.png",
                type: "image/png",
                size: 820_000,
                src: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1600&auto=format&fit=crop&q=80",
                thumbnail:
                  "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=600&auto=format&fit=crop&q=80",
              }}
            />
            <MessageBubble>
              <MessageBubbleContent>
                Here&apos;s the image. Can you add it to the PDF? Use it for the
                cover page.
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Done. Here&apos;s the PDF with the image added as the cover
                page.
              </MessageBubbleContent>
            </MessageBubble>
            <Attachment
              file={{
                name: "sales-dashboard.pdf",
                type: "application/pdf",
                size: 2_400_000,
                src: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
              }}
            />
          </MessageContent>
        </Message>
        <Message align="end">
          <MessageContent>
            <MessageBubble>
              <MessageBubbleContent>Thanks. Looks good.</MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
      </div>
    </AttachmentPreview>
  )
}

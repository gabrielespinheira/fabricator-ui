"use client"

import {
  Attachment,
  type AttachmentFile,
  AttachmentGroup,
  AttachmentPreview,
} from "@/styles/base-fabricator/ui/attachment"
import {
  Message,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
} from "@/styles/base-fabricator/ui/message"

const shared: AttachmentFile[] = [
  {
    name: "workspace.png",
    type: "image/png",
    size: 820_000,
    src: "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1600&auto=format&fit=crop&q=80",
    thumbnail:
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=300&auto=format&fit=crop&q=80",
  },
  {
    name: "desk-reference.jpg",
    type: "image/jpeg",
    size: 1_100_000,
    src: "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1600&auto=format&fit=crop&q=80",
    thumbnail:
      "https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=300&auto=format&fit=crop&q=80",
  },
  {
    name: "office-reference.jpg",
    type: "image/jpeg",
    size: 940_000,
    src: "https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=1600&auto=format&fit=crop&q=80",
    thumbnail:
      "https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=300&auto=format&fit=crop&q=80",
  },
]

const reply: AttachmentFile = {
  name: "sales-dashboard.pdf",
  type: "application/pdf",
  size: 2_400_000,
  src: "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf",
}

export function AttachmentDemo() {
  return (
    <AttachmentPreview>
      <div className="flex w-full max-w-md flex-col gap-(--density-gap-24) py-10">
        <Message align="end">
          <MessageContent>
            <AttachmentGroup aria-label="Shared images" className="self-end">
              {shared.map((file) => (
                <Attachment key={file.name} file={file} />
              ))}
            </AttachmentGroup>
            <MessageBubble>
              <MessageBubbleContent>
                Three references for the cover. Can you pull them into the
                dashboard PDF?
              </MessageBubbleContent>
            </MessageBubble>
          </MessageContent>
        </Message>
        <Message>
          <MessageContent>
            <MessageBubble variant="muted">
              <MessageBubbleContent>
                Done. The first one is the cover; the other two sit in the
                appendix.
              </MessageBubbleContent>
            </MessageBubble>
            <Attachment file={reply} />
          </MessageContent>
        </Message>
      </div>
    </AttachmentPreview>
  )
}

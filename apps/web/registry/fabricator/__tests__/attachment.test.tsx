import * as React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import {
  Attachment,
  AttachmentContent,
  AttachmentPreview,
  AttachmentTitle,
} from "@/registry/fabricator/shared/ui/attachment"
import {
  ChatInput,
  ChatInputAttachment,
  ChatInputAttachments,
} from "@/registry/fabricator/shared/ui/chat-input"

const render = (element: React.ReactElement) => renderToStaticMarkup(element)

const picture = {
  name: "workspace.png",
  src: "/workspace.png",
  type: "image/png",
}
const pdf = { name: "report.pdf", type: "application/pdf", size: 2_400_000 }

describe("Attachment", () => {
  it("draws an image file as a picture tile", () => {
    const html = render(<Attachment file={picture} />)
    expect(html).toContain('data-kind="image"')
    expect(html).toContain('src="/workspace.png"')
    expect(html).toContain('title="workspace.png"')
  })

  it("draws any other file as a chip with its name, type and size", () => {
    const html = render(<Attachment file={pdf} />)
    expect(html).toContain('data-kind="file"')
    expect(html).toContain("report.pdf")
    expect(html).toContain("PDF · 2.4 MB")
  })

  it("offers a labelled remove button while idle", () => {
    const html = render(<Attachment file={pdf} onRemove={() => {}} />)
    expect(html).toContain('data-slot="attachment-remove"')
    expect(html).toContain('aria-label="Remove report.pdf"')
  })

  it("marks an upload busy and hides remove until it settles", () => {
    const html = render(
      <Attachment file={pdf} state="uploading" onRemove={() => {}} />
    )
    expect(html).toContain('aria-busy="true"')
    expect(html).not.toContain('data-slot="attachment-remove"')
  })

  it("opens the preview from a dialog trigger inside AttachmentPreview", () => {
    const html = render(
      <AttachmentPreview>
        <Attachment file={picture} />
      </AttachmentPreview>
    )
    expect(html).toContain('aria-label="Open workspace.png"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain("data-preview")
  })

  it("keeps composed children as they were", () => {
    const html = render(
      <Attachment file={pdf}>
        <AttachmentContent>
          <AttachmentTitle>Custom</AttachmentTitle>
        </AttachmentContent>
      </Attachment>
    )
    expect(html).toContain("Custom")
    expect(html).not.toContain("PDF · 2.4 MB")
    expect(html).not.toContain("data-kind")
  })
})

describe("Chat Input attachments", () => {
  it("renders each attachment as an Attachment with its own slots", () => {
    const html = render(
      <ChatInput>
        <ChatInputAttachments>
          <ChatInputAttachment
            name="report.pdf"
            type="application/pdf"
            size={2_400_000}
            onRemove={() => {}}
          />
        </ChatInputAttachments>
      </ChatInput>
    )
    expect(html).toContain('data-slot="chat-input-attachment"')
    expect(html).toContain('data-slot="chat-input-attachment-tile"')
    expect(html).toContain("cn-attachment")
    expect(html).toContain('data-slot="chat-input-attachment-remove"')
  })
})

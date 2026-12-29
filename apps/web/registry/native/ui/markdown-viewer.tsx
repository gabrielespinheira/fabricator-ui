import * as React from "react"

import { Dialog, DialogContent, DialogTitle } from "@/registry/native/ui/dialog"

// A picture or a table from Markdown, large, in a dialog. It draws in a
// portal, outside the contexts around the text it came from.

function MarkdownViewer({
  title,
  open,
  onOpenChange,
  children,
}: {
  /** Names the dialog. */
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-slot="markdown-viewer" className="cn-markdown-viewer">
        <DialogTitle className="cn-markdown-viewer-title" numberOfLines={1}>
          {title}
        </DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export { MarkdownViewer }

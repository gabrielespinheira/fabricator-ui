"use client"

// A picture or a table from Markdown, large, in a dialog. A file of its own
// because Markdown loads it with the first press.
import * as React from "react"

import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"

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
        <DialogTitle className="sr-only">{title}</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export { MarkdownViewer }

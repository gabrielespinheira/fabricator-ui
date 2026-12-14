"use client"

import {
  Editor,
  EditorBubbleMenu,
  EditorContent,
  EditorFooter,
  EditorLinkPopover,
  EditorToolbar,
  EditorWordCount,
} from "@/styles/base-fabricator/ui/editor"

const NOTE = `## Launch checklist

The new checkout ships **Thursday**. Select text to *format* it, or type Markdown.

- [x] Move receipts to the new layout
- [x] Review the copy with legal
- [ ] Turn on the rollout flag`

// A short note with the toolbar and word count, ready to edit in place.
export function EditorShowcase() {
  return (
    <Editor defaultValue={NOTE} className="w-full max-w-md">
      <EditorToolbar />
      <EditorContent size="sm" aria-label="Launch checklist" />
      <EditorBubbleMenu />
      <EditorLinkPopover />
      <EditorFooter>
        <EditorWordCount />
      </EditorFooter>
    </Editor>
  )
}

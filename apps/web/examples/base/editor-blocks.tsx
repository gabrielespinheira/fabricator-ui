"use client"

import {
  Editor,
  EditorBlockHandle,
  EditorBubbleMenu,
  EditorContent,
  EditorKeyboardBar,
  EditorLinkPopover,
  EditorSlashMenu,
} from "@/styles/base-fabricator/ui/editor"

const plan = `# Launch plan

Type \`/\` for a block, or drag the handle beside one to move it.

> [!NOTE]
> The changelog goes out before the announcement.

## Before Friday

- [x] Freeze the release branch
- [ ] Record the walkthrough
  - [ ] Script
  - [ ] Captions
- [ ] Book the announcement

## After

1. Watch the error rate
2. Answer the first replies
`

export function EditorBlocks() {
  return (
    <Editor defaultValue={plan} className="w-full max-w-2xl">
      <EditorContent className="px-14 py-(--density-16)" />
      <EditorBlockHandle />
      <EditorSlashMenu />
      <EditorBubbleMenu />
      <EditorLinkPopover />
      <EditorKeyboardBar />
    </Editor>
  )
}

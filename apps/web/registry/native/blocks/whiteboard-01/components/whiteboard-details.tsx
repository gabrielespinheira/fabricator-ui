import { useAppShell } from "@/registry/native/ui/app-shell"
import { CanvasPanel, useCanvas } from "@/registry/native/ui/canvas"
import { CanvasInspector } from "@/registry/native/ui/canvas-inspector"

/**
 * What's picked, over the corner of the board so nothing moves to make room
 * for it. A phone opens the same rows as a sheet, from Change.
 */
export function WhiteboardDetails() {
  const isPhone = useAppShell().size === "phone"
  const { selection } = useCanvas()
  if (isPhone) return <CanvasInspector variant="sheet" />
  if (selection.nodeIds.length + selection.edgeIds.length === 0) return null
  return (
    <CanvasPanel position="top-end" className="max-h-[70%]">
      <CanvasInspector
        variant="panel"
        className="h-auto w-[calc(var(--density-36)*10)] rounded-(--radius-surface) bg-surface-3 shadow-surface-3"
      />
    </CanvasPanel>
  )
}

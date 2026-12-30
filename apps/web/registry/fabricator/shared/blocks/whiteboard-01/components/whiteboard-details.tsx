"use client"

import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import { CanvasPanel, useCanvas } from "@/registry/bases/__base__/ui/canvas"
import { CanvasInspector } from "@/registry/bases/__base__/ui/canvas-inspector"

/**
 * What's picked, over the corner of the board so nothing moves to make room
 * for it. A phone opens the same rows as a sheet, from Change.
 */
export function WhiteboardDetails() {
  const isMobile = useIsMobile()
  const { selection } = useCanvas()
  if (isMobile) return <CanvasInspector variant="sheet" />
  if (selection.nodeIds.length + selection.edgeIds.length === 0) return null
  return (
    <CanvasPanel position="top-end" className="max-h-full">
      <CanvasInspector
        variant="panel"
        className="h-auto max-h-[calc(100%-var(--density-48)*3)] w-[calc(var(--density-36)*8)] rounded-(--radius-surface) bg-surface-3 shadow-surface-3"
      />
    </CanvasPanel>
  )
}

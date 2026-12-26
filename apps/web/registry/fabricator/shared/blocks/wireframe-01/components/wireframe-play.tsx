"use client"

import { type CanvasController } from "@/registry/bases/__base__/ui/canvas"
import { CanvasPrototype } from "@/registry/bases/__base__/ui/canvas-wireframe"
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/registry/bases/__base__/ui/dialog"

/** The screens as someone would use them, from the one that's picked. */
export function WireframePlay({
  canvas,
  name,
  isOpen,
  onOpenChange,
}: {
  canvas: CanvasController
  name: string
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
}) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="h-[calc(100dvh-var(--density-32))]! max-w-[calc(100vw-var(--density-32))] gap-0 overflow-hidden p-0 sm:max-w-[calc(100vw-var(--density-48)*2)]">
        <DialogTitle className="sr-only">Play {name}</DialogTitle>
        <CanvasPrototype controller={canvas} />
      </DialogContent>
    </Dialog>
  )
}

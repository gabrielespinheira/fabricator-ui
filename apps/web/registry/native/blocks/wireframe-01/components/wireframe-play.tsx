import { View } from "react-native"

import { WireframeSheet } from "@/registry/native/blocks/wireframe-01/components/wireframe-sheet"
import { type CanvasController } from "@/registry/native/ui/canvas"
import { CanvasPrototype } from "@/registry/native/ui/canvas-wireframe"
import { SheetTitle } from "@/registry/native/ui/sheet"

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
    <WireframeSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      className="bg-background"
    >
      <SheetTitle className="sr-only">Play {name}</SheetTitle>
      <View className="min-h-0 flex-1">
        <CanvasPrototype controller={canvas} />
      </View>
    </WireframeSheet>
  )
}

// A team thinking something through together: one board edge to edge, with
// nothing beside it. What's picked is changed from the bar over it and, as on
// the website, from the rows in the corner, which are a sheet on phones. This
// holds the canvas's controller, above the layout, so turning the device
// keeps the board and its undo.
import { View } from "react-native"

import {
  BOARD_EDGES,
  BOARD_NAME,
  BOARD_NODES,
} from "@/registry/bases/__base__/blocks/whiteboard-01/lib/whiteboard-data"
import { WhiteboardDetails } from "@/registry/native/blocks/whiteboard-01/components/whiteboard-details"
import { WhiteboardHeader } from "@/registry/native/blocks/whiteboard-01/components/whiteboard-header"
import {
  AppShell,
  AppShellMain,
  useAppShell,
} from "@/registry/native/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasMinimap,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/native/ui/canvas"
import { createWhiteboardKit } from "@/registry/native/ui/canvas-whiteboard"
import { Toaster } from "@/registry/native/ui/toast"

const KITS = [createWhiteboardKit({ title: BOARD_NAME })]

export function Whiteboard01({
  onBack,
}: {
  /** Leaves the canvas for where the person came from. */
  onBack?: () => void
}) {
  return (
    <Toaster>
      <AppShell storageKey="whiteboard-01">
        <Whiteboard onBack={onBack} />
      </AppShell>
    </Toaster>
  )
}

function Whiteboard({ onBack }: { onBack?: () => void }) {
  const isPhone = useAppShell().size === "phone"
  const canvas = useCanvasController({
    defaultNodes: BOARD_NODES,
    defaultEdges: BOARD_EDGES,
    kits: KITS,
  })
  return (
    <AppShellMain>
      <WhiteboardHeader canvas={canvas} name={BOARD_NAME} onBack={onBack} />
      <View className="min-h-0 flex-1">
        <Canvas
          controller={canvas}
          guides
          selectionBar
          label={BOARD_NAME}
          className="flex-1"
        >
          <CanvasToolbar />
          {/* A phone zooms with two fingers and keeps undo in reach. */}
          <CanvasControls
            position={isPhone ? "top-center" : "bottom-start"}
            hasHistory={isPhone}
          />
          <CanvasMinimap />
          <WhiteboardDetails />
        </Canvas>
      </View>
    </AppShellMain>
  )
}

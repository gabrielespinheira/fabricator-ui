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

import type { BlockScreenProps } from "../block-screens"
import { BoardDetails } from "./components/board-details"
import { BoardHeader } from "./components/board-header"

const KITS = [createWhiteboardKit({ title: BOARD_NAME })]

export function Whiteboard01Screen({ onExit }: BlockScreenProps) {
  return (
    <Toaster>
      <AppShell storageKey="whiteboard-01">
        <Whiteboard onExit={onExit} />
      </AppShell>
    </Toaster>
  )
}

function Whiteboard({ onExit }: BlockScreenProps) {
  const isPhone = useAppShell().size === "phone"
  const canvas = useCanvasController({
    defaultNodes: BOARD_NODES,
    defaultEdges: BOARD_EDGES,
    kits: KITS,
  })
  return (
    <AppShellMain>
      <BoardHeader canvas={canvas} name={BOARD_NAME} onBack={onExit} />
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
          <BoardDetails />
        </Canvas>
      </View>
    </AppShellMain>
  )
}

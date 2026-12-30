"use client"

import { WhiteboardDetails } from "@/registry/bases/__base__/blocks/whiteboard-01/components/whiteboard-details"
import { WhiteboardHeader } from "@/registry/bases/__base__/blocks/whiteboard-01/components/whiteboard-header"
import {
  BOARD_EDGES,
  BOARD_NAME,
  BOARD_NODES,
} from "@/registry/bases/__base__/blocks/whiteboard-01/lib/whiteboard-data"
import { useIsMobile } from "@/registry/bases/__base__/hooks/use-mobile"
import { AppShell, AppShellMain } from "@/registry/bases/__base__/ui/app-shell"
import {
  Canvas,
  CanvasControls,
  CanvasMinimap,
  CanvasToolbar,
  useCanvasController,
} from "@/registry/bases/__base__/ui/canvas"
import { createWhiteboardKit } from "@/registry/bases/__base__/ui/canvas-whiteboard"

// For a team thinking something through together: one board edge to edge, with
// nothing beside it. What's picked is changed from the bar over it and from
// the rows in the corner, which are a sheet on phones. The page holds the canvas's controller,
// so the header works on the same board. Pictures stay in the document until
// you give the kit an `onUpload`. Toasts say what an opened file left out:
// mount your Toaster once in the app's layout.

const KITS = [createWhiteboardKit({ title: BOARD_NAME })]

export default function WhiteboardPage() {
  return (
    <AppShell storageKey="whiteboard-01">
      <Whiteboard />
    </AppShell>
  )
}

function Whiteboard() {
  const isMobile = useIsMobile()
  const canvas = useCanvasController({
    defaultNodes: BOARD_NODES,
    defaultEdges: BOARD_EDGES,
    kits: KITS,
  })
  return (
    <AppShellMain>
      <WhiteboardHeader
        canvas={canvas}
        name={BOARD_NAME}
        // Go to your list of boards here.
        onBack={() => {}}
      />
      <div className="relative min-h-0 flex-1">
        <Canvas
          controller={canvas}
          guides
          selectionBar
          label={BOARD_NAME}
          className="absolute inset-0"
        >
          <CanvasToolbar />
          {/* A phone zooms with two fingers and keeps undo in reach. */}
          <CanvasControls
            position={isMobile ? "top-center" : "bottom-start"}
            hasHistory={isMobile}
          />
          <CanvasMinimap />
          <WhiteboardDetails />
        </Canvas>
      </div>
    </AppShellMain>
  )
}
